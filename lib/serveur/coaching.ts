/**
 * Rôle coach sans paiement : rôle accordé par l'équipe, affectations et programmes.
 *
 * Chaque écriture revérifie le rôle et le lien dans la transaction du magasin. Un coach ne lit que le pseudo de
 * ses athlètes et les programmes qu'il a rédigés ; une athlète ne lit que les programmes publiés par son coach
 * pendant une affectation active. Aucune sortie, donnée de santé ni position n'entre dans ce module.
 */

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
import { noterEvenement } from './audit';
import { ErreurMetier } from './erreurs';
import { magasin as magasinDeInstance } from './magasin';
import type { AffectationStockee, CoachStocke, Donnees, ProgrammeStocke, UsagerStocke } from './modele';
import type { Magasin } from './stockage';

interface Options {
  magasin?: Magasin;
  maintenant?: Date;
}

export interface ChampsProgramme {
  titre: string;
  contenu: string;
}

/** Une proposition ou un suivi actif, vu par l'athlète : le pseudo de son coach, rien d'autre. */
export interface CoachingAthlete {
  id: string;
  coachPseudo: string;
  statut: StatutAffectation;
  proposeeLe: string;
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
  athletePseudo: string;
  statut: StatutAffectation;
  proposeeLe: string;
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
  athletePseudo: string;
  programmes: ProgrammeCoach[];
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

const MESSAGE_EQUIPE = 'Accès réservé à l’équipe RUNAX.';
const MESSAGE_SANS_PSEUDO = 'Aucun compte ne porte ce pseudo.';
const MESSAGE_PAS_COACH = 'Ce compte n’a pas le rôle coach.';
const MESSAGE_SUIVI_NON_ACTIF = 'Ce suivi n’est pas actif.';
const MESSAGE_SUIVI_TERMINE = 'Ce suivi n’est plus actif : ce programme ne peut plus être modifié ni publié.';
const MESSAGE_PROGRAMME = 'Ce programme est introuvable.';
const MESSAGE_PROPOSITION = 'Cette proposition est introuvable ou n’est plus en attente.';
const MESSAGE_SUIVI_FIN = 'Ce suivi est introuvable ou déjà terminé.';
const MESSAGE_AFFECTATION = 'Cette affectation est introuvable ou déjà terminée.';

function magasinDe(options?: Options): Magasin {
  return options?.magasin ?? magasinDeInstance;
}

/** Seule l'équipe RUNAX peut accorder le rôle, proposer une affectation ou la terminer. */
function exigerEquipe(vue: Vue): string {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier(MESSAGE_EQUIPE);
  return vue.usagerId;
}

function estCoachDans(donnees: Donnees, usagerId: string): boolean {
  return (donnees.coachs ?? []).some((c) => c.usagerId === usagerId);
}

function exigerCoach(donnees: Donnees, usagerId: string): void {
  if (!estCoachDans(donnees, usagerId)) throw new ErreurMetier(MESSAGE_PAS_COACH);
}

function pseudoDe(donnees: Donnees, usagerId: string): string {
  return donnees.usagers.find((u) => u.id === usagerId)?.pseudo ?? 'compte supprimé';
}

function trouverParPseudo(donnees: Donnees, pseudo: string): UsagerStocke | undefined {
  const normalise = normaliserPseudo(pseudo);
  return donnees.usagers.find((u) => u.pseudoNormalise === normalise);
}

/** L'affectation active entre ce coach et cette athlète, s'il y en a une. */
function affectationActive(donnees: Donnees, coachId: string, athleteId: string): AffectationStockee | undefined {
  return (donnees.affectations ?? []).find(
    (a) => a.coachId === coachId && a.athleteId === athleteId && a.statut === 'active',
  );
}

/** Termine une affectation et archive les programmes publiés pour cette athlète : elle ne les voit plus. */
function terminerAffectation(donnees: Donnees, affectation: AffectationStockee, maintenant: Date): void {
  const instant = maintenant.toISOString();
  affectation.statut = 'terminee';
  affectation.termineeLe = instant;
  for (const programme of donnees.programmes ?? []) {
    const memePaire = programme.coachId === affectation.coachId && programme.athleteId === affectation.athleteId;
    if (memePaire && programme.statut === 'publie') {
      programme.statut = 'archive';
      programme.modifieLe = instant;
    }
  }
}

/** Retrouve un programme du coach dont l'affectation est encore active. Appelée dans la transaction. */
function programmeDuCoachActif(donnees: Donnees, coachId: string, programmeId: string): ProgrammeStocke {
  exigerCoach(donnees, coachId);
  const programme = (donnees.programmes ?? []).find((p) => p.id === programmeId && p.coachId === coachId);
  if (!programme) throw new ErreurMetier(MESSAGE_PROGRAMME);
  if (!affectationActive(donnees, coachId, programme.athleteId)) throw new ErreurMetier(MESSAGE_SUIVI_TERMINE);
  return programme;
}

/** Valide le titre et le texte avant toute écriture : une saisie invalide ne touche pas au fichier. */
function champsValides(champs: ChampsProgramme): { titre: string; contenu: string } {
  const titre = validerTitreProgramme(champs.titre);
  const contenu = validerContenuProgramme(champs.contenu);
  if (!titre.ok) throw new ErreurMetier(titre.erreurs[0]?.message ?? 'Titre invalide.');
  if (!contenu.ok) throw new ErreurMetier(contenu.erreurs[0]?.message ?? 'Texte invalide.');
  return { titre: titre.valeur, contenu: contenu.valeur };
}

/** Vrai si le compte a le rôle coach accordé par l'équipe. */
export async function estCoach(usagerId: string, options?: Options): Promise<boolean> {
  const donnees = await magasinDe(options).lire();
  return estCoachDans(donnees, usagerId);
}

/** L'équipe accorde le rôle coach à un compte existant, par son pseudo. Renvoie le pseudo accordé. */
export async function accorderRoleCoach(vue: Vue, pseudo: string, options?: Options): Promise<string> {
  const acteur = exigerEquipe(vue);
  const maintenant = options?.maintenant ?? new Date();
  return magasinDe(options).transaction((d) => {
    const cible = trouverParPseudo(d, pseudo);
    if (!cible) throw new ErreurMetier(MESSAGE_SANS_PSEUDO);
    if (estCoachDans(d, cible.id)) throw new ErreurMetier('Ce compte a déjà le rôle coach.');
    const coach: CoachStocke = { usagerId: cible.id, accordeLe: maintenant.toISOString(), accordeParId: acteur };
    d.coachs ??= [];
    d.coachs.push(coach);
    noterEvenement(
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
export async function retirerRoleCoach(vue: Vue, coachId: string, options?: Options): Promise<void> {
  const acteur = exigerEquipe(vue);
  const maintenant = options?.maintenant ?? new Date();
  await magasinDe(options).transaction((d) => {
    if (!estCoachDans(d, coachId)) throw new ErreurMetier(MESSAGE_PAS_COACH);
    d.coachs = (d.coachs ?? []).filter((c) => c.usagerId !== coachId);
    for (const affectation of d.affectations ?? []) {
      if (affectation.coachId === coachId && affectationOuverte(affectation.statut)) {
        terminerAffectation(d, affectation, maintenant);
      }
    }
    noterEvenement(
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

/** L'équipe propose une affectation : l'athlète doit l'accepter avant que le coach la voie. */
export async function proposerAffectation(
  vue: Vue,
  entree: { coachPseudo: string; athletePseudo: string },
  options?: Options,
): Promise<void> {
  const acteur = exigerEquipe(vue);
  const maintenant = options?.maintenant ?? new Date();
  await magasinDe(options).transaction((d) => {
    const coach = trouverParPseudo(d, entree.coachPseudo);
    const athlete = trouverParPseudo(d, entree.athletePseudo);
    if (!coach || !athlete) throw new ErreurMetier(MESSAGE_SANS_PSEUDO);
    exigerCoach(d, coach.id);
    if (coach.id === athlete.id) throw new ErreurMetier('Le coach et l’athlète doivent être deux comptes différents.');
    if ((d.affectations ?? []).some((a) => a.athleteId === athlete.id && affectationOuverte(a.statut))) {
      throw new ErreurMetier('Cette personne a déjà un coach ou une proposition en attente.');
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
    d.affectations ??= [];
    d.affectations.push(affectation);
    noterEvenement(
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
export async function terminerAffectationParEquipe(vue: Vue, affectationId: string, options?: Options): Promise<void> {
  const acteur = exigerEquipe(vue);
  const maintenant = options?.maintenant ?? new Date();
  await magasinDe(options).transaction((d) => {
    const affectation = (d.affectations ?? []).find((a) => a.id === affectationId);
    if (!affectation || !affectationOuverte(affectation.statut)) throw new ErreurMetier(MESSAGE_AFFECTATION);
    terminerAffectation(d, affectation, maintenant);
    noterEvenement(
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

/** L'athlète accepte ou refuse une proposition qui la concerne. Rien n'est partagé avant son accord. */
export async function repondreAProposition(
  athleteId: string,
  affectationId: string,
  accepte: boolean,
  options?: Options,
): Promise<void> {
  const maintenant = options?.maintenant ?? new Date();
  await magasinDe(options).transaction((d) => {
    const affectation = (d.affectations ?? []).find((a) => a.id === affectationId && a.athleteId === athleteId);
    if (!affectation || affectation.statut !== 'proposee') throw new ErreurMetier(MESSAGE_PROPOSITION);
    if (!estCoachDans(d, affectation.coachId)) throw new ErreurMetier(MESSAGE_PAS_COACH);
    affectation.statut = accepte ? 'active' : 'refusee';
    affectation.repondueLe = maintenant.toISOString();
  });
}

/** L'athlète met fin à son suivi. Les programmes publiés par ce coach sont archivés : elle ne les voit plus. */
export async function terminerMonCoaching(athleteId: string, affectationId: string, options?: Options): Promise<void> {
  const maintenant = options?.maintenant ?? new Date();
  await magasinDe(options).transaction((d) => {
    const affectation = (d.affectations ?? []).find((a) => a.id === affectationId && a.athleteId === athleteId);
    if (!affectation || affectation.statut !== 'active') throw new ErreurMetier(MESSAGE_SUIVI_FIN);
    terminerAffectation(d, affectation, maintenant);
  });
}

/** Ce que l'athlète voit de son coaching : propositions en attente et suivis actifs. */
export async function coachingDeAthlete(
  athleteId: string,
  options?: Options,
): Promise<{ propositions: CoachingAthlete[]; actifs: CoachingAthlete[] }> {
  const donnees = await magasinDe(options).lire();
  const ouvertes = (donnees.affectations ?? [])
    .filter((a) => a.athleteId === athleteId && affectationOuverte(a.statut))
    .map((a) => ({
      id: a.id,
      coachPseudo: pseudoDe(donnees, a.coachId),
      statut: a.statut,
      proposeeLe: a.proposeeLe,
    }))
    .sort((x, y) => y.proposeeLe.localeCompare(x.proposeeLe));
  return {
    propositions: ouvertes.filter((a) => a.statut === 'proposee'),
    actifs: ouvertes.filter((a) => a.statut === 'active'),
  };
}

/** Les programmes publiés pour cette athlète pendant une affectation active, du plus récent au plus ancien. */
export async function programmesPubliesPour(athleteId: string, options?: Options): Promise<ProgrammeAthlete[]> {
  const donnees = await magasinDe(options).lire();
  return (donnees.programmes ?? [])
    .filter((p) => p.athleteId === athleteId)
    .filter((p) => programmeVisible(p, affectationActive(donnees, p.coachId, athleteId) ?? null))
    .map((p) => ({
      id: p.id,
      titre: p.titre,
      contenu: p.contenu,
      coachPseudo: pseudoDe(donnees, p.coachId),
      publieLe: p.publieLe ?? p.modifieLe,
    }))
    .sort((x, y) => y.publieLe.localeCompare(x.publieLe));
}

/** Les athlètes rattachés à ce coach. Vide si le rôle n'est pas (ou plus) accordé. */
export async function athletesDeCoach(coachId: string, options?: Options): Promise<AthleteDeCoach[]> {
  const donnees = await magasinDe(options).lire();
  if (!estCoachDans(donnees, coachId)) return [];
  return (donnees.affectations ?? [])
    .filter((a) => a.coachId === coachId && affectationOuverte(a.statut))
    .map((a) => ({
      affectationId: a.id,
      athletePseudo: pseudoDe(donnees, a.athleteId),
      statut: a.statut,
      proposeeLe: a.proposeeLe,
      nbProgrammesPublies: (donnees.programmes ?? []).filter(
        (p) => p.coachId === coachId && p.athleteId === a.athleteId && p.statut === 'publie',
      ).length,
    }))
    .sort((x, y) => x.athletePseudo.localeCompare(y.athletePseudo, 'fr'));
}

/** Un athlète rattaché et ses programmes, seulement pour une affectation active de ce coach. Sinon null. */
export async function espaceCoachPour(
  coachId: string,
  affectationId: string,
  options?: Options,
): Promise<EspaceCoach | null> {
  const donnees = await magasinDe(options).lire();
  if (!estCoachDans(donnees, coachId)) return null;
  const affectation = (donnees.affectations ?? []).find(
    (a) => a.id === affectationId && a.coachId === coachId && a.statut === 'active',
  );
  if (!affectation) return null;
  const programmes = (donnees.programmes ?? [])
    .filter((p) => p.coachId === coachId && p.athleteId === affectation.athleteId)
    .map((p) => ({
      id: p.id,
      titre: p.titre,
      contenu: p.contenu,
      statut: p.statut,
      modifieLe: p.modifieLe,
      publieLe: p.publieLe,
    }))
    .sort((x, y) => y.modifieLe.localeCompare(x.modifieLe));
  return { affectationId, athletePseudo: pseudoDe(donnees, affectation.athleteId), programmes };
}

/** Le coach crée un programme en brouillon pour une affectation active. Renvoie son identifiant. */
export async function enregistrerProgramme(
  coachId: string,
  affectationId: string,
  champs: ChampsProgramme,
  options?: Options,
): Promise<string> {
  const valeurs = champsValides(champs);
  const instant = (options?.maintenant ?? new Date()).toISOString();
  return magasinDe(options).transaction((d) => {
    exigerCoach(d, coachId);
    const affectation = (d.affectations ?? []).find(
      (a) => a.id === affectationId && a.coachId === coachId && a.statut === 'active',
    );
    if (!affectation) throw new ErreurMetier(MESSAGE_SUIVI_NON_ACTIF);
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
    };
    d.programmes ??= [];
    d.programmes.push(programme);
    return programme.id;
  });
}

/** Le coach modifie le titre et le texte de son programme. Le statut ne change pas. */
export async function modifierProgramme(
  coachId: string,
  programmeId: string,
  champs: ChampsProgramme,
  options?: Options,
): Promise<void> {
  const valeurs = champsValides(champs);
  const instant = (options?.maintenant ?? new Date()).toISOString();
  await magasinDe(options).transaction((d) => {
    const programme = programmeDuCoachActif(d, coachId, programmeId);
    programme.titre = valeurs.titre;
    programme.contenu = valeurs.contenu;
    programme.modifieLe = instant;
  });
}

/** Le coach change le statut de son programme. Publier est son geste : rien ne se publie seul. */
export async function changerStatutProgramme(
  coachId: string,
  programmeId: string,
  statut: StatutProgramme,
  options?: Options,
): Promise<void> {
  if (!estStatutProgramme(statut)) throw new ErreurMetier('Statut de programme inconnu.');
  const instant = (options?.maintenant ?? new Date()).toISOString();
  await magasinDe(options).transaction((d) => {
    const programme = programmeDuCoachActif(d, coachId, programmeId);
    programme.statut = statut;
    programme.modifieLe = instant;
    if (statut === 'publie') programme.publieLe = instant;
  });
}

/** Les coachs accordés, pour l'équipe. */
export async function coachsPourEquipe(vue: Vue, options?: Options): Promise<CoachEquipe[]> {
  exigerEquipe(vue);
  const donnees = await magasinDe(options).lire();
  return (donnees.coachs ?? [])
    .map((c) => ({
      usagerId: c.usagerId,
      pseudo: pseudoDe(donnees, c.usagerId),
      accordeLe: c.accordeLe,
      nbAthletesActifs: (donnees.affectations ?? []).filter((a) => a.coachId === c.usagerId && a.statut === 'active')
        .length,
    }))
    .sort((x, y) => x.pseudo.localeCompare(y.pseudo, 'fr'));
}

/** Toutes les affectations, pour l'équipe : propositions, suivis actifs et suivis terminés. */
export async function affectationsPourEquipe(vue: Vue, options?: Options): Promise<AffectationEquipe[]> {
  exigerEquipe(vue);
  const donnees = await magasinDe(options).lire();
  return (donnees.affectations ?? [])
    .map((a) => ({
      id: a.id,
      statut: a.statut,
      coachPseudo: pseudoDe(donnees, a.coachId),
      athletePseudo: pseudoDe(donnees, a.athleteId),
      proposeeLe: a.proposeeLe,
      repondueLe: a.repondueLe,
      termineeLe: a.termineeLe,
    }))
    .sort((x, y) => y.proposeeLe.localeCompare(x.proposeeLe));
}

/** Retire le rôle, les affectations et les programmes liés à un compte. Appelée dans la transaction de suppression. */
export function retirerCoachingDe(donnees: Donnees, usagerId: string): void {
  donnees.coachs = (donnees.coachs ?? []).filter((c) => c.usagerId !== usagerId);
  donnees.affectations = (donnees.affectations ?? []).filter((a) => a.coachId !== usagerId && a.athleteId !== usagerId);
  donnees.programmes = (donnees.programmes ?? []).filter((p) => p.coachId !== usagerId && p.athleteId !== usagerId);
}

/** Ce que le compte a dans le coaching, pour son export : rôle, affectations, programmes rédigés et reçus. */
export function coachingPourExport(donnees: Donnees, usagerId: string): Record<string, unknown> {
  const coach = (donnees.coachs ?? []).find((c) => c.usagerId === usagerId);
  const affectations = donnees.affectations ?? [];
  const programmes = donnees.programmes ?? [];
  return {
    roleCoach: coach ? { accordeLe: coach.accordeLe } : null,
    affectations: affectations
      .filter((a) => a.coachId === usagerId || a.athleteId === usagerId)
      .map((a) => ({
        role: a.coachId === usagerId ? 'coach' : 'athlete',
        autrePersonne: pseudoDe(donnees, a.coachId === usagerId ? a.athleteId : a.coachId),
        statut: a.statut,
        proposeeLe: a.proposeeLe,
        repondueLe: a.repondueLe,
        termineeLe: a.termineeLe,
      })),
    programmesRediges: programmes
      .filter((p) => p.coachId === usagerId)
      .map((p) => ({
        athlete: pseudoDe(donnees, p.athleteId),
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
        coach: pseudoDe(donnees, p.coachId),
        titre: p.titre,
        contenu: p.contenu,
        statut: p.statut,
        publieLe: p.publieLe,
      })),
  };
}
