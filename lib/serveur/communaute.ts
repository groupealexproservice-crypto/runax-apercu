/**
 * Communauté : fil des sorties partagées, pages de sortie, bravos, commentaires, signalements, profils publics
 * et décisions de l'équipe. Les règles de visibilité viennent de lib/domain/communaute.ts.
 */

import { randomUUID } from 'node:crypto';
import {
  commentaireVisible,
  estDansLeFil,
  libelleMotif,
  paginer,
  peutBravo,
  peutCommenter,
  peutSignaler,
  peutSupprimerCommentaire,
  profilVisible,
  sortieVisible,
  validerCommentaire,
  validerSignalement,
  type Blocage,
  type Page,
  type SortieVisibilite,
  type Vue,
} from '@/lib/domain/communaute';
import { normaliserPseudo } from '@/lib/domain/comptes';
import { indicateurs, libelleType } from '@/lib/domain/sorties';
import { noterEvenement } from './audit';
import { ErreurMetier } from './erreurs';
import { magasin } from './magasin';
import type { Donnees, SignalementStocke, SortieStockee, TypeCible } from './modele';

export interface Auteur {
  id: string;
  pseudo: string;
}

export interface CarteSortie {
  id: string;
  titre: string;
  typeLibelle: string;
  date: string;
  distanceM: number;
  dureeS: number;
  allure: string;
  auteur: Auteur;
  nbBravos: number;
  nbCommentaires: number;
  aBravo: boolean;
  partageLe: string | null;
}

export interface CommentaireAffiche {
  id: string;
  texte: string;
  creeLe: string;
  auteur: Auteur;
  masque: boolean;
  estMoi: boolean;
  peutSupprimer: boolean;
}

export interface DetailSortie extends CarteSortie {
  notes: string;
  deniveleM: number | null;
  masquee: boolean;
  estAuteur: boolean;
  peutBravo: boolean;
  peutCommenter: boolean;
  commentaires: CommentaireAffiche[];
}

export interface ProfilPublic {
  id: string;
  pseudo: string;
  biographie: string;
  creeLe: string;
  estMoi: boolean;
  sorties: CarteSortie[];
}

export interface CibleDemandee {
  type: TypeCible;
  id: string;
  sortieId: string | null;
}

export interface CibleEquipe {
  type: TypeCible;
  disponible: boolean;
  titre: string;
  detail: string;
  auteur: string;
  masquee: boolean;
}

export interface SignalementEquipe {
  id: string;
  motif: string;
  precision: string;
  creeLe: string;
  statut: 'ouvert' | 'traite' | 'classe';
  cible: CibleEquipe;
}

export type DecisionSignalement = 'masquer' | 'retablir' | 'classer';

function blocagesDe(d: Donnees): Blocage[] {
  return d.blocages.map((b) => ({ auteurId: b.auteurId, cibleId: b.cibleId }));
}

function pseudoDe(d: Donnees, id: string): string {
  return d.usagers.find((u) => u.id === id)?.pseudo ?? 'Compte supprimé';
}

/** Vrai si la sortie, ou un de ses commentaires, fait l'objet d'un signalement ouvert. */
function sortieSignalee(d: Donnees, sortieId: string): boolean {
  return d.signalements.some(
    (g) =>
      g.statut === 'ouvert' &&
      ((g.cibleType === 'sortie' && g.cibleId === sortieId) ||
        (g.cibleType === 'commentaire' && g.sortieId === sortieId)),
  );
}

function visibiliteDe(d: Donnees, s: SortieStockee): SortieVisibilite {
  return { auteurId: s.auteurId, partage: s.partage, masquee: s.masquee, signalee: sortieSignalee(d, s.id) };
}

function carteDe(d: Donnees, s: SortieStockee, vue: Vue, blocages: Blocage[]): CarteSortie {
  const ind = indicateurs(s.distanceM, s.dureeS);
  return {
    id: s.id,
    titre: s.titre,
    typeLibelle: libelleType(s.type),
    date: s.date,
    distanceM: s.distanceM,
    dureeS: s.dureeS,
    allure: ind.allure,
    auteur: { id: s.auteurId, pseudo: pseudoDe(d, s.auteurId) },
    nbBravos: s.bravos.length,
    nbCommentaires: s.commentaires.filter((c) => commentaireVisible(c, vue, blocages)).length,
    aBravo: vue.usagerId !== null && s.bravos.includes(vue.usagerId),
    partageLe: s.partageLe,
  };
}

function plusRecentes(sorties: SortieStockee[]): SortieStockee[] {
  return [...sorties].sort((a, b) => (b.partageLe ?? b.creeLe).localeCompare(a.partageLe ?? a.creeLe));
}

export async function filCommunautaire(vue: Vue, page: number): Promise<Page<CarteSortie>> {
  const d = await magasin.lire();
  const blocages = blocagesDe(d);
  const visibles = plusRecentes(d.sorties.filter((s) => estDansLeFil(visibiliteDe(d, s), vue, blocages)));
  const decoupe = paginer(visibles, page);
  return { ...decoupe, elements: decoupe.elements.map((s) => carteDe(d, s, vue, blocages)) };
}

export async function sortieCommunautaire(vue: Vue, sortieId: string): Promise<DetailSortie | null> {
  const d = await magasin.lire();
  const s = d.sorties.find((x) => x.id === sortieId);
  if (!s) return null;
  const blocages = blocagesDe(d);
  const visibilite = visibiliteDe(d, s);
  if (!sortieVisible(visibilite, vue, blocages)) return null;
  const commentaires: CommentaireAffiche[] = s.commentaires
    .filter((c) => commentaireVisible(c, vue, blocages))
    .map((c) => ({
      id: c.id,
      texte: c.texte,
      creeLe: c.creeLe,
      auteur: { id: c.auteurId, pseudo: pseudoDe(d, c.auteurId) },
      masque: c.masque,
      estMoi: vue.usagerId === c.auteurId,
      peutSupprimer: peutSupprimerCommentaire(vue, c),
    }));
  return {
    ...carteDe(d, s, vue, blocages),
    notes: s.notes,
    deniveleM: s.deniveleM,
    masquee: s.masquee,
    estAuteur: vue.usagerId === s.auteurId,
    peutBravo: peutBravo(vue, visibilite, blocages),
    peutCommenter: peutCommenter(vue, visibilite, blocages),
    commentaires,
  };
}

/** Salue une sortie, ou retire le salut si la personne l'a déjà fait. Renvoie l'état après l'action. */
export async function basculerBravo(vue: Vue, sortieId: string): Promise<boolean> {
  return magasin.transaction<boolean>((d) => {
    const s = d.sorties.find((x) => x.id === sortieId);
    const id = vue.usagerId;
    if (!s || id === null || !peutBravo(vue, visibiliteDe(d, s), blocagesDe(d))) {
      throw new ErreurMetier('Vous ne pouvez pas saluer cette sortie.');
    }
    if (s.bravos.includes(id)) {
      s.bravos = s.bravos.filter((x) => x !== id);
      return false;
    }
    s.bravos.push(id);
    return true;
  });
}

export async function commenter(vue: Vue, sortieId: string, brut: string): Promise<void> {
  const validation = validerCommentaire(brut);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Commentaire invalide.');
  const texte = validation.valeur;
  await magasin.transaction((d) => {
    const s = d.sorties.find((x) => x.id === sortieId);
    const id = vue.usagerId;
    if (!s || id === null || !peutCommenter(vue, visibiliteDe(d, s), blocagesDe(d))) {
      throw new ErreurMetier('Vous ne pouvez pas commenter cette sortie.');
    }
    s.commentaires.push({ id: randomUUID(), auteurId: id, texte, creeLe: new Date().toISOString(), masque: false });
  });
}

export async function supprimerCommentaire(vue: Vue, sortieId: string, commentaireId: string): Promise<void> {
  await magasin.transaction((d) => {
    const s = d.sorties.find((x) => x.id === sortieId);
    const c = s?.commentaires.find((x) => x.id === commentaireId);
    if (!s || !c || !peutSupprimerCommentaire(vue, c)) {
      throw new ErreurMetier('Vous ne pouvez pas supprimer ce commentaire.');
    }
    s.commentaires = s.commentaires.filter((x) => x.id !== commentaireId);
    for (const g of d.signalements) {
      if (g.cibleType === 'commentaire' && g.cibleId === commentaireId) g.cibleSupprimee = true;
    }
  });
}

/** Auteur du contenu signalé, après vérification que la personne peut le voir. */
function auteurDeLaCible(d: Donnees, vue: Vue, cible: CibleDemandee, blocages: Blocage[]): string {
  const introuvable = new ErreurMetier('Ce contenu est introuvable.');
  if (cible.type === 'membre') {
    const u = d.usagers.find((x) => x.id === cible.id);
    if (!u || !profilVisible({ id: u.id, profilPublic: u.profilPublic }, vue, blocages)) throw introuvable;
    return u.id;
  }
  const sortieId = cible.type === 'sortie' ? cible.id : cible.sortieId;
  const s = d.sorties.find((x) => x.id === sortieId);
  if (!s || !sortieVisible(visibiliteDe(d, s), vue, blocages)) throw introuvable;
  if (cible.type === 'sortie') return s.auteurId;
  const c = s.commentaires.find((x) => x.id === cible.id);
  if (!c || !commentaireVisible(c, vue, blocages)) throw introuvable;
  return c.auteurId;
}

export async function signaler(
  vue: Vue,
  cible: CibleDemandee,
  motif: string,
  precision: string,
): Promise<'envoye' | 'deja'> {
  const validation = validerSignalement(motif, precision);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Signalement incomplet.');
  const { motif: motifValide, precision: detail } = validation.valeur;
  const idUsager = vue.usagerId;
  if (idUsager === null) throw new ErreurMetier('Connectez-vous pour signaler un contenu.');
  return magasin.transaction<'envoye' | 'deja'>((d) => {
    const auteurId = auteurDeLaCible(d, vue, cible, blocagesDe(d));
    if (!peutSignaler(vue, auteurId)) throw new ErreurMetier('Vous ne pouvez pas signaler votre propre contenu.');
    const existant = d.signalements.some(
      (g) =>
        g.signaleParId === idUsager && g.cibleType === cible.type && g.cibleId === cible.id && g.statut === 'ouvert',
    );
    if (existant) return 'deja';
    d.signalements.push({
      id: randomUUID(),
      signaleParId: idUsager,
      cibleType: cible.type,
      cibleId: cible.id,
      sortieId: cible.sortieId,
      motif: motifValide,
      precision: detail,
      creeLe: new Date().toISOString(),
      statut: 'ouvert',
      cibleSupprimee: false,
    });
    return 'envoye';
  });
}

export async function profilPublic(vue: Vue, pseudo: string): Promise<ProfilPublic | null> {
  const d = await magasin.lire();
  const normalise = normaliserPseudo(pseudo);
  const u = d.usagers.find((x) => x.pseudoNormalise === normalise);
  if (!u) return null;
  const blocages = blocagesDe(d);
  if (!profilVisible({ id: u.id, profilPublic: u.profilPublic }, vue, blocages)) return null;
  const sorties = plusRecentes(
    d.sorties.filter((s) => s.auteurId === u.id && estDansLeFil(visibiliteDe(d, s), vue, blocages)),
  );
  return {
    id: u.id,
    pseudo: u.pseudo,
    biographie: u.biographie,
    creeLe: u.creeLe,
    estMoi: vue.usagerId === u.id,
    sorties: sorties.map((s) => carteDe(d, s, vue, blocages)),
  };
}

function cibleEquipe(d: Donnees, vue: Vue, g: SignalementStocke): CibleEquipe {
  const indisponible: CibleEquipe = {
    type: g.cibleType,
    disponible: false,
    titre: 'Contenu retiré',
    detail: '',
    auteur: '',
    masquee: false,
  };
  if (g.cibleSupprimee) return indisponible;
  if (g.cibleType === 'membre') {
    const u = d.usagers.find((x) => x.id === g.cibleId);
    if (!u) return indisponible;
    return {
      type: 'membre',
      disponible: true,
      titre: `Profil de ${u.pseudo}`,
      detail: u.biographie,
      auteur: u.pseudo,
      masquee: false,
    };
  }
  const sortieId = g.cibleType === 'sortie' ? g.cibleId : g.sortieId;
  const s = d.sorties.find((x) => x.id === sortieId);
  if (!s || !sortieVisible(visibiliteDe(d, s), vue, [])) {
    return {
      ...indisponible,
      titre: 'Contenu non accessible',
      detail: 'La sortie n’est plus partagée avec les membres.',
    };
  }
  if (g.cibleType === 'sortie') {
    return {
      type: 'sortie',
      disponible: true,
      titre: s.titre,
      detail: s.notes,
      auteur: pseudoDe(d, s.auteurId),
      masquee: s.masquee,
    };
  }
  const c = s.commentaires.find((x) => x.id === g.cibleId);
  if (!c) return indisponible;
  return {
    type: 'commentaire',
    disponible: true,
    titre: `Commentaire sur « ${s.titre} »`,
    detail: c.texte,
    auteur: pseudoDe(d, c.auteurId),
    masquee: c.masque,
  };
}

/** Signalements pour l'équipe RUNAX : les ouverts d'abord, puis les plus récents. */
export async function signalementsPourEquipe(vue: Vue): Promise<SignalementEquipe[]> {
  if (!vue.estAdmin) throw new ErreurMetier('Accès réservé à l’équipe RUNAX.');
  const d = await magasin.lire();
  return [...d.signalements]
    .sort((a, b) => {
      const ordre = (a.statut === 'ouvert' ? 0 : 1) - (b.statut === 'ouvert' ? 0 : 1);
      return ordre || b.creeLe.localeCompare(a.creeLe);
    })
    .map((g) => ({
      id: g.id,
      motif: libelleMotif(g.motif),
      precision: g.precision,
      creeLe: g.creeLe,
      statut: g.statut,
      cible: cibleEquipe(d, vue, g),
    }));
}

/**
 * Décision de l'équipe. « masquer » retire le contenu du fil sans le supprimer ; « retablir » le remet ;
 * « classer » ferme le signalement sans changer le contenu.
 */
export async function traiterSignalement(
  vue: Vue,
  signalementId: string,
  decision: DecisionSignalement,
): Promise<void> {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier('Accès réservé à l’équipe RUNAX.');
  const acteurId = vue.usagerId;
  await magasin.transaction((d) => {
    const g = d.signalements.find((x) => x.id === signalementId);
    if (!g) throw new ErreurMetier('Ce signalement est introuvable.');
    const cible = { cibleType: g.cibleType, cibleId: g.cibleId, signalementId: g.id };
    if (decision === 'classer') {
      g.statut = 'classe';
      noterEvenement(d, { ...cible, action: 'signalement.classer', acteurId, acteurRole: 'administrateur' });
      return;
    }
    if (g.cibleType === 'membre') {
      throw new ErreurMetier('Un profil se traite seulement en classant le signalement.');
    }
    const masquee = decision === 'masquer';
    if (g.cibleType === 'sortie') {
      const s = d.sorties.find((x) => x.id === g.cibleId);
      if (!s) throw new ErreurMetier('Ce contenu n’existe plus.');
      s.masquee = masquee;
    } else {
      const c = d.sorties.find((x) => x.id === g.sortieId)?.commentaires.find((x) => x.id === g.cibleId);
      if (!c) throw new ErreurMetier('Ce contenu n’existe plus.');
      c.masque = masquee;
    }
    g.statut = masquee ? 'traite' : 'classe';
    noterEvenement(d, {
      ...cible,
      action: masquee ? 'contenu.masquer' : 'contenu.retablir',
      acteurId,
      acteurRole: 'administrateur',
    });
  });
}
