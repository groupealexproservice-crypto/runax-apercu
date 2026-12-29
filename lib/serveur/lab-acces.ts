/**
 * Accès d'un coach au Performance Lab d'une personne (docs/performance-lab.md) : ce qu'elle ouvre, ce qu'elle ferme, ce
 * que le coach lit, et l'avis qu'il donne.
 *
 * - Suivre quelqu'un n'ouvre rien : la personne choisit les rubriques, le but et la durée. Chaque lecture vérifie le
 *   rôle, le suivi, la rubrique et la date.
 * - Le coach ne lit jamais la fréquence cardiaque d'une sortie : l'accord « sante » la réserve à la personne.
 * - Un accès changé en ferme un et en ouvre un autre : l'historique dit qui voyait quoi, et jusqu'à quand.
 */
import { randomUUID } from 'node:crypto';
import {
  accesOuvert,
  finDAcces,
  RUBRIQUES_LAB,
  RUBRIQUES_SANTE,
  rubriquesOuvertes,
  type AccesDemande,
  type AccesLab,
  type RubriqueLab,
} from '@/lib/domain/acces-lab';
import type { Mesure } from '@/lib/domain/mesures';
import type { AvisDonne, AvisRevue, ObjetRevue } from '@/lib/domain/revues';
import { dateDuJour } from '@/lib/domain/validation';
import { chiffrer, dechiffrer } from './coffre';
import { coachDe } from './coaching';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import {
  accordDuLab,
  comparaisonsLues,
  composerProfil,
  introuvable,
  mesuresLues,
  rapportsLus,
  sortiesDuLab,
  verrouillerCompte,
  type ComparaisonGardee,
  type ProfilPerformance,
  type RapportLu,
  type SortieDuLab,
} from './lab';
import { testsLus, type TestLu } from './lab-tests';
import type { AccesLabStocke, RevueStockee } from './modele-decrit';
import { pseudosDe } from './pseudos';

const COMPTE_SUPPRIME = 'compte supprimé';

export interface AccesLu extends AccesLab {
  id: string;
  coach: string;
}

export interface SituationAcces {
  /** Coach qui suit la personne en ce moment. */
  coach: string | null;
  accord: boolean;
  ouvert: AccesLu | null;
  /** Accès fermés ou échus, le dernier d'abord. */
  passes: AccesLu[];
}

/** Ce que la personne a ouvert, et à qui. */
export async function accesDe(athleteId: string, options?: OptionsStockage): Promise<SituationAcces> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const coachId = await coachDe(d, athleteId);
    const lignes = await d.accesLab.liste({ athleteId }, { recentes: true });
    const pseudoDe = await pseudosDe(d, [...lignes.map((l) => l.beneficiaireId), ...(coachId ? [coachId] : [])], COMPTE_SUPPRIME);
    const lus = lignes.map(({ athleteId: _, beneficiaireId, role: __, ...acces }) => ({
      ...acces,
      coach: pseudoDe(beneficiaireId),
    }));
    return {
      coach: coachId === null ? null : pseudoDe(coachId),
      accord: await accordDuLab(d, athleteId),
      ouvert: lus.find((acces) => accesOuvert(acces, aujourdhui)) ?? null,
      passes: lus.filter((acces) => !accesOuvert(acces, aujourdhui)),
    };
  });
}

/** Ouvre des rubriques au coach de la personne, ou change ce qui l'était. */
export async function ouvrirAcces(
  athleteId: string,
  { rubriques, but, mois }: AccesDemande,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  const jusquau = finDAcces(dateDuJour(maintenant), mois);
  await stockageDe(options).transaction(async (d) => {
    await verrouillerCompte(d, athleteId);
    const beneficiaireId = await coachDe(d, athleteId);
    if (beneficiaireId === null) throw ErreurMetier.traduite('lab.save.accessCoach');
    if (rubriques.some((r) => RUBRIQUES_SANTE.includes(r)) && !(await accordDuLab(d, athleteId))) {
      throw ErreurMetier.traduite('lab.save.accessConsent');
    }
    const choix = Object.fromEntries(RUBRIQUES_LAB.map((r) => [r, rubriques.includes(r)])) as Record<RubriqueLab, boolean>;
    const enCours = await d.accesLab.trouver({ athleteId, beneficiaireId, fermeLe: null }, { verrouiller: true });
    if (enCours) {
      const pareil = RUBRIQUES_LAB.every((r) => enCours[r] === choix[r]);
      if (pareil && enCours.but === but && enCours.jusquau === jusquau) return;
      await d.accesLab.modifier({ id: enCours.id }, { fermeLe: instant });
    }
    await d.accesLab.inserer({
      id: randomUUID(),
      athleteId,
      beneficiaireId,
      role: 'coach',
      ...choix,
      but,
      jusquau,
      ouvertLe: instant,
      derniereLecture: null,
      fermeLe: null,
    });
  });
}

export async function fermerAcces(athleteId: string, id: string, options?: OptionsStockage): Promise<void> {
  const fermeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if ((await d.accesLab.modifier({ id, athleteId, fermeLe: null }, { fermeLe })) === 0) throw introuvable();
  });
}

// ————————————————————————————————————————————— Avis d'un coach

export interface RevueLue {
  id: string;
  objet: ObjetRevue;
  objetId: string;
  auteurId: string;
  auteur: string;
  avis: AvisRevue;
  commentaire: string;
  creeLe: string;
  modifieLe: string;
}

const CHAMP_OBJET = { test: 'testId', comparaison: 'comparaisonId', rapport: 'rapportId' } as const;
const RUBRIQUE_OBJET = { test: 'tests', comparaison: 'comparaisons', rapport: 'rapports' } as const;
const contexteRevue = (id: string) => `revues:${id}`;

function versRevue(ligne: RevueStockee, pseudoDe: (id: string) => string): RevueLue {
  const objet = (Object.keys(CHAMP_OBJET) as ObjetRevue[]).find((o) => ligne[CHAMP_OBJET[o]] !== null) ?? 'test';
  const { id, auteurId, avis, creeLe, modifieLe } = ligne;
  return {
    id,
    objet,
    objetId: ligne[CHAMP_OBJET[objet]] ?? '',
    auteurId,
    auteur: pseudoDe(auteurId),
    avis,
    commentaire: dechiffrer(ligne.commentaire, contexteRevue(id)),
    creeLe,
    modifieLe,
  };
}

async function revuesLues(d: Depots, athleteId: string): Promise<RevueLue[]> {
  const lignes = await d.revues.liste({ athleteId }, { recentes: true });
  const pseudoDe = await pseudosDe(d, lignes.map((ligne) => ligne.auteurId), COMPTE_SUPPRIME);
  return lignes.map((ligne) => versRevue(ligne, pseudoDe));
}

/** Avis reçus par la personne : ils lui restent quand l'accès se ferme. */
export async function revuesDe(athleteId: string, options?: OptionsStockage): Promise<RevueLue[]> {
  return stockageDe(options).lire((d) => revuesLues(d, athleteId));
}

interface SuiviDuCoach {
  affectationId: string;
  athleteId: string;
  acces: AccesLabStocke | null;
}

/** Le suivi actif de ce coach, et l'accès que la personne lui a ouvert ; null s'il ne la suit pas. */
async function suiviDuCoach(
  d: Depots,
  coachId: string,
  affectationId: string,
  aujourdhui: string,
): Promise<SuiviDuCoach | null> {
  if ((await d.coachs.parUsager(coachId)) === null) return null;
  const affectation = await d.affectations.parId(affectationId);
  if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') return null;
  const { athleteId } = affectation;
  const ligne = await d.accesLab.trouver({ athleteId, beneficiaireId: coachId, fermeLe: null });
  return { affectationId, athleteId, acces: ligne && accesOuvert(ligne, aujourdhui) ? ligne : null };
}

/** Donne ou change l'avis du coach sur un test, une comparaison ou un rapport que la personne lui a ouvert. */
export async function donnerAvis(
  coachId: string,
  affectationId: string,
  objet: ObjetRevue,
  objetId: string,
  { avis, commentaire }: AvisDonne,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const suivi = await suiviDuCoach(d, coachId, affectationId, dateDuJour(maintenant));
    if (!suivi) throw ErreurMetier.traduite('coaching.program.notActive');
    if (!suivi.acces?.[RUBRIQUE_OBJET[objet]]) throw ErreurMetier.traduite('lab.save.accessNotOpen');
    const { athleteId: usagerId } = suivi;
    const existe = {
      test: () => d.testsSportifs.compter({ id: objetId, usagerId, statut: 'fait' }),
      comparaison: () => d.comparaisons.compter({ id: objetId, usagerId }),
      rapport: () => d.rapports.compter({ id: objetId, usagerId }),
    };
    if ((await existe[objet]()) === 0) throw introuvable();

    const deja = await d.revues.trouver({ [CHAMP_OBJET[objet]]: objetId, auteurId: coachId }, { verrouiller: true });
    if (deja) {
      const jeton = chiffrer(commentaire, contexteRevue(deja.id));
      await d.revues.modifier({ id: deja.id }, { avis, commentaire: jeton, modifieLe: instant });
      return;
    }
    const id = randomUUID();
    await d.revues.inserer({
      id,
      athleteId: usagerId,
      auteurId: coachId,
      testId: null,
      comparaisonId: null,
      rapportId: null,
      [CHAMP_OBJET[objet]]: objetId,
      avis,
      commentaire: chiffrer(commentaire, contexteRevue(id)),
      creeLe: instant,
      modifieLe: instant,
    });
  });
}

export async function retirerAvis(coachId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if ((await d.revues.supprimer({ id, auteurId: coachId })) === 0) throw introuvable();
  });
}

// ————————————————————————————————————————————— Ce que lit le coach

export interface LabPourCoach {
  affectationId: string;
  athleteId: string;
  pseudo: string;
  /** Rubriques ouvertes en ce moment, et leur fin ; null si la personne n'a rien ouvert. */
  acces: (Pick<AccesLab, 'but' | 'jusquau'> & { rubriques: RubriqueLab[] }) | null;
  /** Chaque rubrique est null tant que la personne ne l'a pas ouverte. */
  profil: Omit<ProfilPerformance, 'accord'> | null;
  mesures: Mesure[] | null;
  tests: TestLu[] | null;
  comparaisons: ComparaisonGardee[] | null;
  rapports: RapportLu[] | null;
  /** Avis déjà donnés par ce coach. */
  revues: RevueLue[];
}

/** Le Lab d'une personne suivie, réduit à ce qu'elle a ouvert. La date de cette lecture est gardée pour elle. */
export async function labPourCoach(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<LabPourCoach | null> {
  const maintenant = maintenantDe(options);
  const aujourdhui = dateDuJour(maintenant);
  return stockageDe(options).transaction(async (d) => {
    const suivi = await suiviDuCoach(d, coachId, affectationId, aujourdhui);
    if (!suivi) return null;
    const { athleteId, acces } = suivi;
    const pseudo = (await pseudosDe(d, [athleteId], COMPTE_SUPPRIME))(athleteId);
    const vide = { affectationId, athleteId, pseudo, acces: null, profil: null, mesures: null, tests: null };
    if (!acces) return { ...vide, comparaisons: null, rapports: null, revues: [] };

    await d.accesLab.modifier({ id: acces.id }, { derniereLecture: maintenant.toISOString() });
    const sorties = acces.profil || acces.comparaisons ? await sortiesPourCoach(d, athleteId) : [];
    const mesures = acces.mesures ? await mesuresLues(d, athleteId) : null;
    return {
      affectationId,
      athleteId,
      pseudo,
      acces: { but: acces.but, jusquau: acces.jusquau, rubriques: rubriquesOuvertes(acces) },
      profil: acces.profil ? composerProfil(sorties, mesures ?? [], aujourdhui) : null,
      mesures,
      tests: acces.tests ? await testsLus(d, athleteId) : null,
      comparaisons: acces.comparaisons ? await comparaisonsLues(d, athleteId, sorties) : null,
      rapports: acces.rapports ? await rapportsLus(d, athleteId) : null,
      revues: (await revuesLues(d, athleteId)).filter(({ auteurId }) => auteurId === coachId),
    };
  });
}

/** Les sorties, sans fréquence cardiaque, ni ressenti, ni notes : ce que le coach voit déjà d'un journal. */
async function sortiesPourCoach(d: Depots, athleteId: string): Promise<SortieDuLab[]> {
  const { sorties } = await sortiesDuLab(d, athleteId, { pourCoach: true });
  return sorties.map((sortie) => ({ ...sortie, ressenti: '', notes: '' }));
}
