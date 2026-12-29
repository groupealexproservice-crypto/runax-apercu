/**
 * Avis de Mon espace (lib/domain/avis.ts) : écrits dans la transaction du geste qui les motive, lus et réglés par la
 * personne. Un avis ne garde aucun texte : la page le compose avec ce dont il parle, et le tait si cela s'est fermé.
 */
import { randomUUID } from 'node:crypto';
import {
  avisVoulu,
  cleAvis,
  courrielVoulu,
  REGLAGES_PAR_DEFAUT,
  TYPES_AVIS,
  type ReglagesAvis,
  type SujetAvis,
  type TypeAvis,
} from '@/lib/domain/avis';
import { jourDans } from '@/lib/domain/fuseaux';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import type { ClubStocke, EvenementSportifStocke } from './modele';
import type { AvisStocke, CampagneStockee, PeriodeCampagneStockee } from './modele-decrit';
import { mettreEnFile } from './securite-compte';
import { idsBloques } from './social';

/** Avis montrés dans Mon espace, les plus récents. */
const AVIS_AFFICHES = 50;

const SANS_SUJET = { clubId: null, evenementId: null, campagneId: null, periodeId: null };

/**
 * Prévient ces personnes, chacune selon ses réglages. Un avis non lu qui dit déjà la même chose remonte en tête au lieu
 * de se répéter. Un courriel sans détail part en plus à qui l'a demandé, un par heure au plus (LIMITE_PAR_HEURE).
 */
export async function prevenir(
  d: Depots,
  sujet: SujetAvis,
  usagerIds: readonly string[],
  maintenant: Date,
): Promise<void> {
  const { type } = sujet;
  const cle = cleAvis(sujet);
  const creeLe = maintenant.toISOString();
  // Un club se coupe depuis sa page ; un challenge se quitte.
  const membres = 'clubId' in sujet ? await d.social.membres(sujet.clubId) : [];
  const silencieux = new Set(membres.filter((m) => !m.avis).map((m) => m.usagerId));
  const reglages = new Map((await d.preferencesAvis.liste({ usagerId: [...usagerIds] })).map((r) => [r.usagerId, r]));
  const reglagesDe = (id: string): ReglagesAvis => reglages.get(id) ?? REGLAGES_PAR_DEFAUT;
  const prevenus = usagerIds.filter((id) => avisVoulu(type, reglagesDe(id), !silencieux.has(id)));
  if (prevenus.length === 0) return;
  await d.avis.modifier({ usagerId: prevenus, cle, luLe: null }, { creeLe });
  const dejaLa = new Set((await d.avis.liste({ usagerId: prevenus, cle, luLe: null })).map((x) => x.usagerId));
  for (const usagerId of prevenus) {
    if (!dejaLa.has(usagerId)) {
      const avis = { id: randomUUID(), usagerId, ...SANS_SUJET, ...sujet, cle, creeLe, luLe: null };
      await d.avis.insererSiNouveau(avis);
    }
    if (courrielVoulu(type, reglagesDe(usagerId))) await mettreEnFile(d, usagerId, 'avis-club', maintenant);
  }
}

/**
 * Un courriel attend parfois son envoi : il n'a plus d'objet si la personne ne veut plus de ce qu'il annonce, si elle l'a
 * déjà lu, ou s'il est parti avec le club ou le challenge quitté (lib/serveur/file-courriels.ts).
 */
export async function courrielDAvisAttendu(d: Depots, usagerId: string): Promise<boolean> {
  const reglages = await d.preferencesAvis.trouver({ usagerId });
  if (!reglages) return false;
  const voulus = TYPES_AVIS.filter((type) => courrielVoulu(type, reglages));
  return (await d.avis.compter({ usagerId, type: voulus, luLe: null })) > 0;
}

/** Membres du club, sauf l'auteur du geste et les personnes en blocage avec lui. */
export async function autresMembres(d: Depots, clubId: string, auteurId: string): Promise<string[]> {
  const bloques = await idsBloques(d, auteurId);
  return (await d.social.membres(clubId)).map((m) => m.usagerId).filter((id) => id !== auteurId && !bloques.has(id));
}

export interface AvisAffiche {
  id: string;
  type: TypeAvis;
  creeLe: string;
  lu: boolean;
  /** Avis d'un club. `slug` null : la personne n'est plus membre, la page n'est pas proposée. */
  club: { nom: string; slug: string | null } | null;
  sortie: Pick<EvenementSportifStocke, 'id' | 'titre' | 'debutLe' | 'heure'> | null;
  /** Avis d'un challenge collectif, avec la semaine dont il parle. */
  challenge: ChallengeAffiche | null;
}

interface ChallengeAffiche extends Pick<CampagneStockee, 'slug' | 'titreFr' | 'titreEn'> {
  semaine: Pick<PeriodeCampagneStockee, 'debut' | 'fin'> | null;
}

/**
 * Retrouve le challenge dont parle chacun de ces avis : null si la personne n'y est plus inscrite, ou pour un rappel dont
 * la semaine est finie.
 */
async function challengesDesAvis(
  d: Depots,
  usagerId: string,
  avis: readonly AvisStocke[],
  maintenant: Date,
): Promise<(avis: AvisStocke) => ChallengeAffiche | null> {
  const inscriptions = await d.campagneInscriptions.liste({ usagerId, statut: 'active' });
  const suivis = await d.campagnes.liste({ id: inscriptions.map((inscription) => inscription.campagneId) });
  const challenges = new Map(suivis.map((challenge) => [challenge.id, challenge]));
  const citees = await d.campagnePeriodes.liste({ id: avis.flatMap((x) => x.periodeId ?? []) });
  const semaines = new Map(citees.map((semaine) => [semaine.id, semaine]));
  return ({ type, campagneId, periodeId }) => {
    const challenge = challenges.get(campagneId ?? '');
    if (!challenge) return null;
    const semaine = semaines.get(periodeId ?? '');
    const finie = semaine !== undefined && jourDans(maintenant, challenge.fuseau) > semaine.fin;
    if (type === 'challenge-rappel' && finie) return null;
    const { slug, titreFr, titreEn } = challenge;
    return { slug, titreFr, titreEn, semaine: semaine ? { debut: semaine.debut, fin: semaine.fin } : null };
  };
}

/**
 * Avis de cette personne, les plus récents d'abord. Un club ou une sortie masqués, un club ou un challenge quitté n'y
 * sont plus.
 */
export async function avisDe(usagerId: string, options?: OptionsStockage): Promise<AvisAffiche[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const miens = new Set((await d.social.clubsDuMembre(usagerId)).map((m) => m.clubId));
    const clubs = new Map<string, ClubStocke | null>();
    const sorties = new Map<string, EvenementSportifStocke | null>();
    const affiches: AvisAffiche[] = [];
    // Au même instant, le dernier écrit d'abord : la semaine 2 avant la semaine 1, si elles sont closes ensemble.
    const tous = (await d.avis.liste({ usagerId })).reverse();
    const liste = tous.sort((a, b) => b.creeLe.localeCompare(a.creeLe)).slice(0, AVIS_AFFICHES);
    const challengeDe = await challengesDesAvis(d, usagerId, liste, maintenant);
    // Comme sur la page du club : la sortie d'une personne en blocage ne se lit plus, sauf si on y a répondu.
    const bloques = await idsBloques(d, usagerId);
    const repondues = new Set((await d.social.participationsEvenementsDe(usagerId)).map((p) => p.evenementId));
    for (const ligne of liste) {
      const { id, type, clubId, evenementId, creeLe, luLe } = ligne;
      const commun = { id, type, creeLe, lu: luLe !== null };
      if (clubId === null) {
        const challenge = challengeDe(ligne);
        if (challenge) affiches.push({ ...commun, club: null, sortie: null, challenge });
        continue;
      }
      const membre = miens.has(clubId);
      if (!membre && type !== 'club-retrait') continue;
      if (!clubs.has(clubId)) clubs.set(clubId, await d.social.club(clubId));
      const club = clubs.get(clubId);
      if (!club || club.masque) continue;
      if (evenementId !== null && !sorties.has(evenementId)) {
        sorties.set(evenementId, await d.social.evenement(evenementId));
      }
      const sortie = evenementId === null ? null : (sorties.get(evenementId) ?? null);
      if (evenementId !== null && (!sortie || sortie.masque)) continue;
      if (sortie && bloques.has(sortie.createurId) && !repondues.has(sortie.id)) continue;
      affiches.push({
        ...commun,
        club: { nom: club.nom, slug: membre ? club.slug : null },
        sortie: sortie && { id: sortie.id, titre: sortie.titre, debutLe: sortie.debutLe, heure: sortie.heure },
        challenge: null,
      });
    }
    return affiches;
  });
}

/** Les avis non lus passent à « lus », d'un geste de la personne : ouvrir la page ne change rien. */
export async function marquerAvisLus(usagerId: string, options?: OptionsStockage): Promise<void> {
  const luLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction((d) => d.avis.modifier({ usagerId, luLe: null }, { luLe }));
}

export async function reglagesDe(usagerId: string, options?: OptionsStockage): Promise<ReglagesAvis> {
  const choisis = await stockageDe(options).lire((d) => d.preferencesAvis.trouver({ usagerId }));
  if (!choisis) return REGLAGES_PAR_DEFAUT;
  const { nouvellesSorties, changements, rappels, publications, challenges, rappelsChallenge, courriel } = choisis;
  return { nouvellesSorties, changements, rappels, publications, challenges, rappelsChallenge, courriel };
}

export async function enregistrerReglages(
  usagerId: string,
  reglages: ReglagesAvis,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction((d) => d.preferencesAvis.enregistrer({ usagerId, ...reglages, modifieLe }));
}
