/**
 * Avis de Mon espace (lib/domain/avis.ts) : écrits dans la transaction du geste qui les motive, lus et réglés par la
 * personne. Un avis ne garde aucun texte : la page le compose avec ce dont il parle, et le tait si cela s'est fermé.
 */
import { randomUUID } from 'node:crypto';
import {
  avisVoulu,
  cleAvis,
  courrielVoulu,
  PRESSANTS,
  REGLAGES_PAR_DEFAUT,
  type ReglagesAvis,
  type TypeAvis,
} from '@/lib/domain/avis';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import type { ClubStocke, EvenementSportifStocke } from './modele';
import { mettreEnFile } from './securite-compte';
import { idsBloques } from './social';

/** Avis montrés dans Mon espace, les plus récents. */
const AVIS_AFFICHES = 50;

/**
 * Prévient ces personnes, chacune selon ses réglages. Un avis non lu qui dit déjà la même chose remonte en tête au lieu
 * de se répéter. Un courriel sans détail part en plus à qui l'a demandé, un par heure au plus (LIMITE_PAR_HEURE).
 */
export async function prevenir(
  d: Depots,
  sujet: { type: TypeAvis; clubId: string; evenementId: string | null },
  usagerIds: readonly string[],
  maintenant: Date,
): Promise<void> {
  const { type, clubId, evenementId } = sujet;
  const cle = cleAvis(type, sujet);
  const creeLe = maintenant.toISOString();
  const silencieux = new Set((await d.social.membres(clubId)).filter((m) => !m.avis).map((m) => m.usagerId));
  const reglages = new Map((await d.preferencesAvis.liste({ usagerId: [...usagerIds] })).map((r) => [r.usagerId, r]));
  const reglagesDe = (id: string): ReglagesAvis => reglages.get(id) ?? REGLAGES_PAR_DEFAUT;
  const prevenus = usagerIds.filter((id) => avisVoulu(type, reglagesDe(id), !silencieux.has(id)));
  if (prevenus.length === 0) return;
  await d.avis.modifier({ usagerId: prevenus, cle, luLe: null }, { creeLe });
  const dejaLa = new Set((await d.avis.liste({ usagerId: prevenus, cle, luLe: null })).map((x) => x.usagerId));
  for (const usagerId of prevenus) {
    if (!dejaLa.has(usagerId)) {
      const avis = { id: randomUUID(), usagerId, type, clubId, evenementId, cle, creeLe, luLe: null };
      await d.avis.insererSiNouveau(avis);
    }
    if (courrielVoulu(type, reglagesDe(usagerId))) await mettreEnFile(d, usagerId, 'avis-club', maintenant);
  }
}

/**
 * Un courriel de club attend parfois son envoi : il n'a plus d'objet si la personne n'en veut plus, ou si ce qu'il annonce
 * est déjà lu ou parti avec le club quitté (lib/serveur/file-courriels.ts).
 */
export async function courrielDeClubAttendu(d: Depots, usagerId: string): Promise<boolean> {
  const reglages = await d.preferencesAvis.trouver({ usagerId });
  if (!reglages?.courriel) return false;
  return (await d.avis.compter({ usagerId, type: [...PRESSANTS], luLe: null })) > 0;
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
  /** `slug` null : la personne n'est plus membre, la page n'est pas proposée. */
  club: { nom: string; slug: string | null };
  sortie: Pick<EvenementSportifStocke, 'id' | 'titre' | 'debutLe' | 'heure'> | null;
}

/** Avis de cette personne, les plus récents d'abord. Un club ou une sortie masqués, ou un club quitté, n'y sont plus. */
export async function avisDe(usagerId: string, options?: OptionsStockage): Promise<AvisAffiche[]> {
  return stockageDe(options).lire(async (d) => {
    const miens = new Set((await d.social.clubsDuMembre(usagerId)).map((m) => m.clubId));
    const clubs = new Map<string, ClubStocke | null>();
    const sorties = new Map<string, EvenementSportifStocke | null>();
    const affiches: AvisAffiche[] = [];
    const liste = await d.avis.liste({ usagerId });
    liste.sort((a, b) => b.creeLe.localeCompare(a.creeLe));
    for (const { id, type, clubId, evenementId, creeLe, luLe } of liste.slice(0, AVIS_AFFICHES)) {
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
      affiches.push({
        id,
        type,
        creeLe,
        lu: luLe !== null,
        club: { nom: club.nom, slug: membre ? club.slug : null },
        sortie: sortie && { id: sortie.id, titre: sortie.titre, debutLe: sortie.debutLe, heure: sortie.heure },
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
  const { nouvellesSorties, changements, rappels, publications, courriel } = choisis;
  return { nouvellesSorties, changements, rappels, publications, courriel };
}

export async function enregistrerReglages(
  usagerId: string,
  reglages: ReglagesAvis,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction((d) => d.preferencesAvis.enregistrer({ usagerId, ...reglages, modifieLe }));
}
