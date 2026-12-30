/**
 * Rôle coach sans paiement : rôle accordé par l'équipe, affectations et programmes.
 *
 * Chaque écriture revérifie le rôle et le lien dans la transaction. Un coach ne lit que le pseudo de
 * ses athlètes et les programmes qu'il a rédigés ; une athlète ne lit que les programmes publiés par son coach
 * pendant une affectation active. Aucune sortie, donnée de santé ni position n'entre dans ce module.
 *
 * Les refus que l'athlète et le coach peuvent recevoir sont traduits (messages/*.json, « coaching ») : « Mon coaching »
 * et l'espace coach les affichent dans la langue de la page. Ceux de l'équipe, dont les pages sont en français, restent
 * en français.
 */

import {
  debutNouveauSuivi,
  duSuivi,
  instantApres,
  instantDuSuivi,
  jourDebutDuSuivi,
  partagesDuSuivi,
} from './acces-coach';
import { estCategoriePartage, type CategoriePartage } from '@/lib/domain/partages-suivi';
import { randomUUID } from 'node:crypto';
import {
  affectationOuverte,
  estStatutProgramme,
  programmeVisible,
  validerContenuProgramme,
  validerTitreProgramme,
  type StatutAffectation,
  type StatutProgramme,
} from '@/lib/domain/coaching';
import { normaliserPseudo } from '@/lib/domain/comptes';
import type { Vue } from '@/lib/domain/communaute';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { accorderDans } from './consentements';
import { ErreurConflit, maintenantDe, pseudosDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { AffectationStockee, ProgrammeStocke, UsagerStocke } from './modele';
import { noterRevocation } from './revocations/noter';

export interface ChampsProgramme {
  titre: string;
  contenu: string;
}

/**
 * Verrou optimiste : toute écriture sur un programme existant indique la version sur laquelle elle s'appuie, c'est-à-dire
 * sa date de modification, lue avec la page. Si le programme a changé entre-temps (autre onglet, autre appareil),
 * l'écriture est refusée au lieu d'écraser la version la plus récente.
 */
export interface VersionLue {
  versionLue: string;
}

/** Une proposition ou un suivi actif, vu par l'athlète : le pseudo de son coach, rien d'autre. */
export interface CoachingAthlete {
  id: string;
  coachPseudo: string;
  statut: StatutAffectation;
  proposeeLe: string;
}

/** Suivi actif, avec ce que l'athlète montre d'avant son début. */
export interface SuiviAthlete extends CoachingAthlete {
  partages: CategoriePartage[];
}

export interface ProgrammeAthlete {
  id: string;
  titre: string;
  contenu: string;
  coachPseudo: string;
  publieLe: string;
}

/** Un athlète rattaché au coach : son pseudo et le nombre de programmes publiés. */
export interface AthleteDeCoach {
  affectationId: string;
  athleteId: string;
  athletePseudo: string;
  statut: StatutAffectation;
  proposeeLe: string;
  /** Jour où le suivi a commencé ; null avant l'accord. */
  debut: string | null;
  nbProgrammesPublies: number;
}

export interface ProgrammeCoach {
  id: string;
  titre: string;
  contenu: string;
  statut: StatutProgramme;
  modifieLe: string;
  publieLe: string | null;
}

export interface EspaceCoach {
  affectationId: string;
  athleteId: string;
  athletePseudo: string;
  /** Jour où le suivi a commencé. */
  debut: string;
  /** Programmes de ce suivi seulement. */
  programmes: ProgrammeCoach[];
  /** Nombre de programmes d'un suivi précédent : gardés dans l'export du coach, ni modifiables ni publiables. */
  programmesPrecedents: number;
  /** Ce que l'athlète montre d'avant ce suivi. */
  partages: CategoriePartage[];
}

export interface CoachEquipe {
  usagerId: string;
  pseudo: string;
  accordeLe: string;
  nbAthletesActifs: number;
}

export interface AffectationEquipe {
  id: string;
  statut: StatutAffectation;
  coachPseudo: string;
  athletePseudo: string;
  proposeeLe: string;
  repondueLe: string | null;
  termineeLe: string | null;
}

const MESSAGE_SANS_PSEUDO = 'Aucun compte ne porte ce pseudo.';
const MESSAGE_AFFECTATION = 'Cette affectation est introuvable ou déjà terminée.';
const MESSAGE_DEJA_SUIVIE = 'Cette personne a déjà un coach ou une proposition en attente.';
const COMPTE_SUPPRIME = 'compte supprimé';

async function estCoachDans(d: Depots, usagerId: string): Promise<boolean> {
  return (await d.coachs.parUsager(usagerId)) !== null;
}

async function exigerCoach(d: Depots, usagerId: string): Promise<void> {
  if (!(await estCoachDans(d, usagerId))) throw ErreurMetier.traduite('coaching.notCoach');
}

function trouverParPseudo(d: Depots, pseudo: string): Promise<UsagerStocke | null> {
  return d.usagers.parPseudoNormalise(normaliserPseudo(pseudo));
}

/** L'affectation active entre ce coach et cette athlète, s'il y en a une. */
async function affectationActive(
  d: Depots,
  coachId: string,
  athleteId: string,
): Promise<AffectationStockee | undefined> {
  return (await d.affectations.deAthlete(athleteId)).find((a) => a.coachId === coachId && a.statut === 'active');
}

/** Termine une affectation et archive les programmes publiés pour cette athlète : elle ne les voit plus. */
async function terminerAffectation(d: Depots, affectation: AffectationStockee, maintenant: Date): Promise<void> {
  const instant = maintenant.toISOString();
  noterRevocation(d, { type: 'suivi', compteId: affectation.athleteId, objetId: affectation.id });
  await d.affectations.modifier(affectation.id, { statut: 'terminee', termineeLe: instant });
  await d.programmes.archiverPubliesDePaire(affectation.coachId, affectation.athleteId, instant);
  await d.partagesSuivi.modifier({ affectationId: affectation.id, retireLe: null }, { retireLe: instant });
  await d.labRapportsPartages.modifier({ affectationId: affectation.id, retireLe: null }, { retireLe: instant });
}

/**
 * Réapplique la fin d'un suivi après une restauration. Un suivi absent (accepté après la sauvegarde) ou déjà terminé ne
 * change pas. Faux si le suivi est celui d'une autre personne : la demande est incohérente.
 */
export async function terminerSuiviDans(d: Depots, athleteId: string, affectationId: string, maintenant: Date) {
  const affectation = await d.affectations.parId(affectationId, { verrouiller: true });
  if (affectation === null) return true;
  if (affectation.athleteId !== athleteId) return false;
  if (affectationOuverte(affectation.statut)) await terminerAffectation(d, affectation, maintenant);
  return true;
}

/** Retrouve un programme du coach et verrouille son lien actif AVANT le programme (même ordre que la fin de suivi). */
async function programmeDuCoachActif(d: Depots, coachId: string, programmeId: string): Promise<ProgrammeStocke> {
  await exigerCoach(d, coachId);
  const initial = await d.programmes.parId(programmeId);
  if (!initial || initial.coachId !== coachId) throw ErreurMetier.traduite('coaching.program.notFound');
  const affectation = await affectationActive(d, coachId, initial.athleteId);
  if (!affectation) throw ErreurMetier.traduite('coaching.program.ended');

  // La terminaison verrouille/met à jour d'abord l'affectation, puis archive les programmes publiés.
  // Reprendre la même ligne sous verrou : une lecture antérieure ne prouve pas que le lien est toujours actif.
  const courante = await d.affectations.parId(affectation.id, { verrouiller: true });
  if (
    !courante ||
    courante.coachId !== coachId ||
    courante.athleteId !== initial.athleteId ||
    courante.statut !== 'active'
  )
    throw ErreurMetier.traduite('coaching.program.ended');
  await exigerCoach(d, coachId);

  const programme = await d.programmes.parId(programmeId, { verrouiller: true });
  if (!programme || programme.coachId !== coachId || programme.athleteId !== courante.athleteId) {
    throw ErreurMetier.traduite('coaching.program.notFound');
  }
  // Un programme d'un suivi précédent ne revient pas avec un nouvel accord de la même personne.
  if (!duSuivi(courante, programme)) throw ErreurMetier.traduite('coaching.program.ended');
  return programme;
}

/** Refuse une écriture qui part d'une version périmée du programme. Appelée après le verrouillage du programme. */
function exigerVersion(programme: ProgrammeStocke, versionLue: string): void {
  if (programme.modifieLe !== versionLue) throw ErreurMetier.traduite('coaching.program.changedMeanwhile');
}

/**
 * Valide le titre et le texte avant toute écriture : une saisie invalide ne touche pas aux données. L'action l'a déjà
 * fait dans la langue de la page, champ par champ ; ce contrôle-ci protège tout autre appel.
 */
function champsValides(champs: ChampsProgramme): { titre: string; contenu: string } {
  const titre = validerTitreProgramme(champs.titre);
  const contenu = validerContenuProgramme(champs.contenu);
  if (!titre.ok) throw new ErreurMetier(titre.erreurs[0]?.message ?? 'Titre invalide.');
  if (!contenu.ok) throw new ErreurMetier(contenu.erreurs[0]?.message ?? 'Texte invalide.');
  return { titre: titre.valeur, contenu: contenu.valeur };
}

/** Vrai si le compte a le rôle coach accordé par l'équipe. */
export async function estCoach(usagerId: string, options?: OptionsStockage): Promise<boolean> {
  return stockageDe(options).lire((d) => estCoachDans(d, usagerId));
}

/** L'équipe accorde le rôle coach à un compte existant, par son pseudo. Renvoie le pseudo accordé. */
export async function accorderRoleCoach(vue: Vue, pseudo: string, options?: OptionsStockage): Promise<string> {
  const acteur = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const cible = await trouverParPseudo(d, pseudo);
    if (!cible) throw new ErreurMetier(MESSAGE_SANS_PSEUDO);
    const accorde = await d.coachs.inserer({
      usagerId: cible.id,
      accordeLe: maintenant.toISOString(),
      accordeParId: acteur,
    });
    if (!accorde) throw new ErreurMetier('Ce compte a déjà le rôle coach.');
    await noterEvenement(
      d,
      {
        action: 'coach.accorder',
        acteurId: acteur,
        acteurRole: 'administrateur',
        cibleType: 'compte',
        cibleId: cible.id,
      },
      maintenant,
    );
    return cible.pseudo;
  });
}

/** L'équipe retire le rôle coach. Ses affectations prennent fin et ses programmes publiés sont archivés. */
export async function retirerRoleCoach(vue: Vue, coachId: string, options?: OptionsStockage): Promise<void> {
  const acteur = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    if (!(await estCoachDans(d, coachId))) throw ErreurMetier.traduite('coaching.notCoach');
    await d.coachs.supprimer(coachId);
    for (const affectation of await d.affectations.deCoach(coachId)) {
      if (affectationOuverte(affectation.statut)) await terminerAffectation(d, affectation, maintenant);
    }
    await noterEvenement(
      d,
      {
        action: 'coach.retirer',
        acteurId: acteur,
        acteurRole: 'administrateur',
        cibleType: 'compte',
        cibleId: coachId,
      },
      maintenant,
    );
  });
}

/**
 * L'équipe propose une affectation : l'athlète doit l'accepter avant que le coach la voie. La ligne du compte de
 * l'athlète est verrouillée : deux propositions simultanées ne peuvent pas créer deux affectations ouvertes.
 */
export async function proposerAffectation(
  vue: Vue,
  entree: { coachPseudo: string; athletePseudo: string },
  options?: OptionsStockage,
): Promise<void> {
  const acteur = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const coach = await trouverParPseudo(d, entree.coachPseudo);
    const athlete = await trouverParPseudo(d, entree.athletePseudo);
    if (!coach || !athlete) throw new ErreurMetier(MESSAGE_SANS_PSEUDO);
    await exigerCoach(d, coach.id);
    if (coach.id === athlete.id) throw new ErreurMetier('Le coach et l’athlète doivent être deux comptes différents.');
    await d.usagers.verrouiller(athlete.id);
    if ((await d.affectations.deAthlete(athlete.id)).some((a) => affectationOuverte(a.statut))) {
      throw new ErreurMetier(MESSAGE_DEJA_SUIVIE);
    }
    const affectation: AffectationStockee = {
      id: randomUUID(),
      coachId: coach.id,
      athleteId: athlete.id,
      statut: 'proposee',
      proposeeLe: maintenant.toISOString(),
      proposeeParId: acteur,
      repondueLe: null,
      termineeLe: null,
    };
    try {
      await d.affectations.inserer(affectation);
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw new ErreurMetier(MESSAGE_DEJA_SUIVIE);
      throw erreur;
    }
    await noterEvenement(
      d,
      {
        action: 'affectation.proposer',
        acteurId: acteur,
        acteurRole: 'administrateur',
        cibleType: 'affectation',
        cibleId: affectation.id,
      },
      maintenant,
    );
  });
}

/** L'équipe met fin à une affectation proposée ou active. */
export async function terminerAffectationParEquipe(
  vue: Vue,
  affectationId: string,
  options?: OptionsStockage,
): Promise<void> {
  const acteur = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const affectation = await d.affectations.parId(affectationId, { verrouiller: true });
    if (!affectation || !affectationOuverte(affectation.statut)) throw new ErreurMetier(MESSAGE_AFFECTATION);
    await terminerAffectation(d, affectation, maintenant);
    await noterEvenement(
      d,
      {
        action: 'affectation.terminer',
        acteurId: acteur,
        acteurRole: 'administrateur',
        cibleType: 'affectation',
        cibleId: affectation.id,
      },
      maintenant,
    );
  });
}

/**
 * L'athlète accepte ou refuse une proposition qui la concerne ; rien n'est partagé avant son accord. Accepter exige
 * d'avoir lu l'avertissement de responsabilité : la case cochée est enregistrée dans le registre des consentements
 * (« avertissement-coaching »), dans la même transaction, avec la langue du texte lu, celle de la page (français par
 * défaut). Refuser ne demande rien.
 */
export async function repondreAProposition(
  athleteId: string,
  affectationId: string,
  accepte: boolean,
  options?: OptionsStockage & { avertissementLu?: boolean; langue?: Locale },
): Promise<void> {
  if (accepte && options?.avertissementLu !== true) throw ErreurMetier.traduite('coaching.disclaimer');
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const affectation = await d.affectations.parId(affectationId, { verrouiller: true });
    if (!affectation || affectation.athleteId !== athleteId || affectation.statut !== 'proposee') {
      throw ErreurMetier.traduite('coaching.proposalNotFound');
    }
    if (!(await estCoachDans(d, affectation.coachId))) throw ErreurMetier.traduite('coaching.notCoach');
    if (accepte) {
      await d.usagers.verrouiller(athleteId);
      await accorderDans(d, athleteId, 'avertissement-coaching', maintenant, options?.langue ?? defaultLocale);
      // Les séances cochées l'étaient pour le coach précédent : le nouveau suivi part sans partage, à recocher.
      await d.labSelection.supprimer({ usagerId: athleteId });
    }
    await d.affectations.modifier(affectation.id, {
      statut: accepte ? 'active' : 'refusee',
      repondueLe: accepte
        ? await debutNouveauSuivi(d, affectation.coachId, athleteId, maintenant)
        : maintenant.toISOString(),
    });
  });
}

/** L'athlète met fin à son suivi. Les programmes publiés par ce coach sont archivés : elle ne les voit plus. */
export async function terminerMonCoaching(
  athleteId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const affectation = await d.affectations.parId(affectationId, { verrouiller: true });
    if (!affectation || affectation.athleteId !== athleteId || affectation.statut !== 'active') {
      throw ErreurMetier.traduite('coaching.followUpNotFound');
    }
    await terminerAffectation(d, affectation, maintenant);
  });
}

/**
 * L'athlète choisit ce que son coach lit d'avant leur suivi. La liste remplace la précédente : une catégorie absente est
 * retirée aussitôt. Chaque choix garde sa ligne et ses dates.
 */
export async function definirPartagesSuivi(
  athleteId: string,
  affectationId: string,
  categories: readonly string[],
  options?: OptionsStockage,
): Promise<void> {
  if (!categories.every(estCategoriePartage)) throw ErreurMetier.traduite('coaching.shareUnknown');
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    // Même verrou que la fin du suivi : un choix ne s'écrit pas après elle.
    const affectation = await d.affectations.parId(affectationId, { verrouiller: true });
    if (!affectation || affectation.athleteId !== athleteId || affectation.statut !== 'active') {
      throw ErreurMetier.traduite('coaching.followUpNotFound');
    }
    const actuels = await partagesDuSuivi(d, affectation);
    for (const categorie of actuels.filter((c) => !categories.includes(c))) {
      for (const { id } of await d.partagesSuivi.liste({ affectationId, categorie, retireLe: null })) {
        noterRevocation(d, { type: 'partage', compteId: athleteId, objetId: id });
      }
      await d.partagesSuivi.modifier({ affectationId, categorie, retireLe: null }, { retireLe: instant });
    }
    for (const categorie of new Set(categories.filter((c) => !actuels.includes(c)))) {
      await d.partagesSuivi.inserer({
        id: randomUUID(),
        usagerId: athleteId,
        affectationId,
        categorie,
        accordeLe: instant,
        retireLe: null,
      });
    }
  });
}

/** Ce que l'athlète voit de son coaching : propositions en attente et suivis actifs. */
export async function coachingDeAthlete(
  athleteId: string,
  options?: OptionsStockage,
): Promise<{ propositions: CoachingAthlete[]; actifs: SuiviAthlete[] }> {
  return stockageDe(options).lire(async (d) => {
    const ouvertesStockees = (await d.affectations.deAthlete(athleteId)).filter((a) => affectationOuverte(a.statut));
    const pseudoDe = await pseudosDe(
      d,
      ouvertesStockees.map((a) => a.coachId),
      COMPTE_SUPPRIME,
    );
    const ouvertes = ouvertesStockees
      .map((a) => ({ id: a.id, coachPseudo: pseudoDe(a.coachId), statut: a.statut, proposeeLe: a.proposeeLe }))
      .sort((x, y) => y.proposeeLe.localeCompare(x.proposeeLe));
    const actifs: SuiviAthlete[] = [];
    for (const stockee of ouvertesStockees) {
      const suivi = ouvertes.find((a) => a.id === stockee.id && a.statut === 'active');
      if (suivi) actifs.push({ ...suivi, partages: await partagesDuSuivi(d, stockee) });
    }
    return {
      propositions: ouvertes.filter((a) => a.statut === 'proposee'),
      actifs,
    };
  });
}

/** Les programmes publiés pour cette athlète pendant une affectation active, du plus récent au plus ancien. */
export async function programmesPubliesPour(athleteId: string, options?: OptionsStockage): Promise<ProgrammeAthlete[]> {
  return stockageDe(options).lire(async (d) => {
    const actives = (await d.affectations.deAthlete(athleteId)).filter((a) => a.statut === 'active');
    const visibles = (await d.programmes.pourAthlete(athleteId)).filter((p) =>
      programmeVisible(p, actives.find((a) => a.coachId === p.coachId) ?? null),
    );
    const pseudoDe = await pseudosDe(
      d,
      visibles.map((p) => p.coachId),
      COMPTE_SUPPRIME,
    );
    return visibles
      .map((p) => ({
        id: p.id,
        titre: p.titre,
        contenu: p.contenu,
        coachPseudo: pseudoDe(p.coachId),
        publieLe: p.publieLe ?? p.modifieLe,
      }))
      .sort((x, y) => y.publieLe.localeCompare(x.publieLe));
  });
}

/** Les athlètes rattachés à ce coach. Vide si le rôle n'est pas (ou plus) accordé. */
export async function athletesDeCoach(coachId: string, options?: OptionsStockage): Promise<AthleteDeCoach[]> {
  return stockageDe(options).lire(async (d) => {
    if (!(await estCoachDans(d, coachId))) return [];
    const ouvertes = (await d.affectations.deCoach(coachId)).filter((a) => affectationOuverte(a.statut));
    const programmes = await d.programmes.deCoach(coachId);
    const pseudoDe = await pseudosDe(
      d,
      ouvertes.map((a) => a.athleteId),
      COMPTE_SUPPRIME,
    );
    return ouvertes
      .map((a) => ({
        affectationId: a.id,
        athleteId: a.athleteId,
        athletePseudo: pseudoDe(a.athleteId),
        statut: a.statut,
        proposeeLe: a.proposeeLe,
        debut: a.statut === 'active' ? jourDebutDuSuivi(a) : null,
        nbProgrammesPublies: programmes.filter((p) => p.athleteId === a.athleteId && p.statut === 'publie').length,
      }))
      .sort((x, y) => x.athletePseudo.localeCompare(y.athletePseudo, 'fr'));
  });
}

/** Un athlète rattaché et ses programmes, seulement pour une affectation active de ce coach. Sinon null. */
export async function espaceCoachPour(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<EspaceCoach | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await estCoachDans(d, coachId))) return null;
    const affectation = await d.affectations.parId(affectationId);
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') return null;
    const dePaire = await d.programmes.dePaire(coachId, affectation.athleteId);
    const courants = dePaire.filter((p) => duSuivi(affectation, p));
    const programmes = courants
      .map((p) => ({
        id: p.id,
        titre: p.titre,
        contenu: p.contenu,
        statut: p.statut,
        modifieLe: p.modifieLe,
        publieLe: p.publieLe,
      }))
      .sort((x, y) => y.modifieLe.localeCompare(x.modifieLe));
    const pseudoDe = await pseudosDe(d, [affectation.athleteId], COMPTE_SUPPRIME);
    return {
      affectationId,
      athleteId: affectation.athleteId,
      athletePseudo: pseudoDe(affectation.athleteId),
      debut: jourDebutDuSuivi(affectation),
      programmes,
      programmesPrecedents: dePaire.length - courants.length,
      partages: await partagesDuSuivi(d, affectation),
    };
  });
}

/** Le coach crée un programme en brouillon pour une affectation active. Renvoie son identifiant. */
export async function enregistrerProgramme(
  coachId: string,
  affectationId: string,
  champs: ChampsProgramme,
  options?: OptionsStockage,
): Promise<string> {
  const valeurs = champsValides(champs);
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    await exigerCoach(d, coachId);
    const affectation = await d.affectations.parId(affectationId, { verrouiller: true });
    if (!affectation || affectation.coachId !== coachId || affectation.statut !== 'active') {
      throw ErreurMetier.traduite('coaching.program.notActive');
    }
    const instant = instantDuSuivi(affectation, maintenant);
    const programme: ProgrammeStocke = {
      id: randomUUID(),
      coachId,
      athleteId: affectation.athleteId,
      titre: valeurs.titre,
      contenu: valeurs.contenu,
      statut: 'brouillon',
      creeLe: instant,
      modifieLe: instant,
      publieLe: null,
      affectationId: affectation.id,
    };
    await d.programmes.inserer(programme);
    return programme.id;
  });
}

/**
 * Le coach modifie le titre et le texte de son programme, à partir de la version qu'il a lue. Le statut ne change pas.
 * Renvoie la nouvelle version.
 */
export async function modifierProgramme(
  coachId: string,
  programmeId: string,
  champs: ChampsProgramme & VersionLue,
  options?: OptionsStockage,
): Promise<string> {
  const valeurs = champsValides(champs);
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const programme = await programmeDuCoachActif(d, coachId, programmeId);
    exigerVersion(programme, champs.versionLue);
    // Chaque écriture change la version, même deux dans la même milliseconde.
    const instant = instantApres([programme.modifieLe], maintenant);
    await d.programmes.modifier(programme.id, { titre: valeurs.titre, contenu: valeurs.contenu, modifieLe: instant });
    return instant;
  });
}

/**
 * Le coach change le statut de son programme, à partir de la version qu'il a lue : il publie ce qu'il a vu.
 * Publier est son geste : rien ne se publie seul. Renvoie la nouvelle version.
 */
export async function changerStatutProgramme(
  coachId: string,
  programmeId: string,
  changement: { statut: StatutProgramme } & VersionLue,
  options?: OptionsStockage,
): Promise<string> {
  const { statut } = changement;
  if (!estStatutProgramme(statut)) throw ErreurMetier.traduite('coaching.program.unknownStatus');
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const programme = await programmeDuCoachActif(d, coachId, programmeId);
    exigerVersion(programme, changement.versionLue);
    // Chaque écriture change la version, même deux dans la même milliseconde.
    const instant = instantApres([programme.modifieLe], maintenant);
    await d.programmes.modifier(programme.id, {
      statut,
      modifieLe: instant,
      ...(statut === 'publie' ? { publieLe: instant } : {}),
    });
    return instant;
  });
}

/** Les coachs accordés, pour l'équipe. */
export async function coachsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<CoachEquipe[]> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const coachs = await d.coachs.tous();
    const affectations = await d.affectations.toutes();
    const pseudoDe = await pseudosDe(
      d,
      coachs.map((c) => c.usagerId),
      COMPTE_SUPPRIME,
    );
    return coachs
      .map((c) => ({
        usagerId: c.usagerId,
        pseudo: pseudoDe(c.usagerId),
        accordeLe: c.accordeLe,
        nbAthletesActifs: affectations.filter((a) => a.coachId === c.usagerId && a.statut === 'active').length,
      }))
      .sort((x, y) => x.pseudo.localeCompare(y.pseudo, 'fr'));
  });
}

/** Toutes les affectations, pour l'équipe : propositions, suivis actifs et suivis terminés. */
export async function affectationsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<AffectationEquipe[]> {
  exigerEquipe(vue);
  return stockageDe(options).lire(async (d) => {
    const affectations = await d.affectations.toutes();
    const pseudoDe = await pseudosDe(
      d,
      affectations.flatMap((a) => [a.coachId, a.athleteId]),
      COMPTE_SUPPRIME,
    );
    return affectations
      .map((a) => ({
        id: a.id,
        statut: a.statut,
        coachPseudo: pseudoDe(a.coachId),
        athletePseudo: pseudoDe(a.athleteId),
        proposeeLe: a.proposeeLe,
        repondueLe: a.repondueLe,
        termineeLe: a.termineeLe,
      }))
      .sort((x, y) => y.proposeeLe.localeCompare(x.proposeeLe));
  });
}

/**
 * Retire le rôle, les affectations et les programmes liés à un compte. Appelée dans la transaction de suppression. Les
 * rapports que ses athlètes lui montraient sont repris : leurs lignes restent, elles ne doivent pas se dire ouvertes.
 */
export async function retirerCoachingDe(d: Depots, usagerId: string, maintenant: Date): Promise<void> {
  const suivis = (await d.affectations.impliquant(usagerId)).map(({ id }) => id);
  if (suivis.length > 0) {
    await d.labRapportsPartages.modifier(
      { affectationId: suivis, retireLe: null },
      { retireLe: maintenant.toISOString() },
    );
  }
  await d.coachs.supprimer(usagerId);
  await d.affectations.supprimerImpliquant(usagerId);
  await d.programmes.supprimerImpliquant(usagerId);
  // Ce qu'il a écrit part avec lui ; l'athlète garde ses allures et le retour.
  await d.ajustementsAllure.modifier({ coachId: usagerId }, { coachId: null, raison: null });
}

/** Ce que le compte a dans le coaching, pour son export : rôle, affectations, programmes rédigés et reçus. */
export async function coachingPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const coach = await d.coachs.parUsager(usagerId);
  const affectations = await d.affectations.impliquant(usagerId);
  const programmes = await d.programmes.impliquant(usagerId);
  const pseudoDe = await pseudosDe(
    d,
    [...affectations.flatMap((a) => [a.coachId, a.athleteId]), ...programmes.flatMap((p) => [p.coachId, p.athleteId])],
    COMPTE_SUPPRIME,
  );
  return {
    roleCoach: coach ? { accordeLe: coach.accordeLe } : null,
    affectations: affectations.map((a) => ({
      role: a.coachId === usagerId ? 'coach' : 'athlete',
      autrePersonne: pseudoDe(a.coachId === usagerId ? a.athleteId : a.coachId),
      statut: a.statut,
      proposeeLe: a.proposeeLe,
      repondueLe: a.repondueLe,
      termineeLe: a.termineeLe,
    })),
    programmesRediges: programmes
      .filter((p) => p.coachId === usagerId)
      .map((p) => ({
        athlete: pseudoDe(p.athleteId),
        titre: p.titre,
        contenu: p.contenu,
        statut: p.statut,
        creeLe: p.creeLe,
        modifieLe: p.modifieLe,
        publieLe: p.publieLe,
      })),
    // Un brouillon n'a jamais été visible de l'athlète : il n'est pas exporté comme reçu.
    programmesRecus: programmes
      .filter((p) => p.athleteId === usagerId && p.statut !== 'brouillon')
      .map((p) => ({
        coach: pseudoDe(p.coachId),
        titre: p.titre,
        contenu: p.contenu,
        statut: p.statut,
        publieLe: p.publieLe,
      })),
  };
}
