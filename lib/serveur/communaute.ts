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
import {
  validerDecision,
  validerMesuresProfil,
  type MesuresProfil,
  type RegleCommunaute,
} from '@/lib/domain/moderation';
import { indicateurs, type SportSortie } from '@/lib/domain/sorties';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { noterEvenement } from './audit';
import { masquerSortie } from './contributions';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { LangueCourriel, SignalementStocke, SortieStockee, TypeCible, UsagerStocke } from './modele';
import { pseudoNeutreLibre } from './moderation';
import { exigerAdresseConfirmee, mettreEnFile } from './securite-compte';
import {
  contenuSocial,
  contenuSocialVisible,
  definirSocialMasque,
  estTypeSocial,
  nomsVus,
  type ContenuSocial,
  type NomVu,
  type TypeSocial,
} from './social';

export interface Auteur extends NomVu {
  id: string;
}

export interface CarteSortie {
  id: string;
  titre: string;
  /** Identifiants du type et de l'activité : la page les nomme dans sa langue (libelleNature, lib/domain/sorties.ts). */
  type: string;
  sport: SportSortie;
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
  /** Suspendu par la reprise d'une sauvegarde : seul son auteur le voit, et l'équipe sous un signalement ouvert. */
  suspendu: boolean;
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
  /** Langue des courriels de l'auteur : l'équipe lui explique une décision dans une langue qu'il comprend. */
  langueAuteur: LangueCourriel;
  masquee: boolean;
}

export interface SignalementEquipe {
  id: string;
  motif: string;
  precision: string;
  creeLe: string;
  statut: 'ouvert' | 'traite' | 'classe';
  /** Fermeture par l'équipe ; null tant que le signalement est ouvert. */
  fermeLe: string | null;
  cible: CibleEquipe;
}

export type DecisionSignalement = 'masquer' | 'retablir' | 'classer';

const COMPTE_SUPPRIME = 'Compte supprimé';

/** Une décision sur une sortie ou un commentaire ne prend aucune mesure sur un profil. */
const SANS_MESURE_DE_PROFIL = {
  pseudoRemplace: false,
  ancienPseudo: '',
  pseudoAttribue: '',
  presentationRetiree: false,
  anciennePresentation: '',
} as const;

/** Blocages qui comptent pour ce que voit cette personne : ceux où elle est auteur ou cible. */
async function blocagesVus(d: Depots, vue: Vue): Promise<Blocage[]> {
  if (vue.usagerId === null) return [];
  const blocages = await d.blocages.impliquant(vue.usagerId);
  return blocages.map((b) => ({ auteurId: b.auteurId, cibleId: b.cibleId }));
}

/** `signalees` : sorties qui, elles-mêmes ou par un de leurs commentaires, ont un signalement ouvert. */
function visibiliteDe(s: SortieStockee, signalees: Set<string>): SortieVisibilite {
  return { auteurId: s.auteurId, partage: s.partage, masquee: s.masquee, signalee: signalees.has(s.id) };
}

/** Auteurs cités sur une page, par identifiant ; un compte absent garde une mention à sa place. */
async function auteursDe(
  d: Depots,
  vue: Vue,
  ids: Iterable<string>,
  blocages: Blocage[],
): Promise<(id: string) => Auteur> {
  const noms = await nomsVus(d, vue, ids, blocages);
  return (id) => ({ id, ...(noms.get(id) ?? { pseudo: COMPTE_SUPPRIME, profilOuvert: false }) });
}

function carteDe(s: SortieStockee, vue: Vue, blocages: Blocage[], auteurDe: (id: string) => Auteur): CarteSortie {
  const ind = indicateurs(s.distanceM, s.dureeS);
  return {
    id: s.id,
    titre: s.titre,
    type: s.type,
    sport: s.sport,
    date: s.date,
    distanceM: s.distanceM,
    dureeS: s.dureeS,
    allure: ind.allure,
    auteur: auteurDe(s.auteurId),
    nbBravos: s.bravos.length,
    nbCommentaires: s.commentaires.filter((c) => commentaireVisible(c, vue, blocages)).length,
    aBravo: vue.usagerId !== null && s.bravos.includes(vue.usagerId),
    partageLe: s.partageLe,
  };
}

function plusRecentes(sorties: SortieStockee[]): SortieStockee[] {
  return [...sorties].sort((a, b) => (b.partageLe ?? b.creeLe).localeCompare(a.partageLe ?? a.creeLe));
}

export async function filCommunautaire(vue: Vue, page: number, options?: OptionsStockage): Promise<Page<CarteSortie>> {
  return stockageDe(options).lire(async (d) => {
    const blocages = await blocagesVus(d, vue);
    const candidates = await d.sorties.partagees();
    const signalees = await d.signalements.sortiesSignalees(candidates.map((s) => s.id));
    const visibles = plusRecentes(candidates.filter((s) => estDansLeFil(visibiliteDe(s, signalees), vue, blocages)));
    const decoupe = paginer(visibles, page);
    const auteurIds = decoupe.elements.map((s) => s.auteurId);
    const auteurDe = await auteursDe(d, vue, auteurIds, blocages);
    return { ...decoupe, elements: decoupe.elements.map((s) => carteDe(s, vue, blocages, auteurDe)) };
  });
}

export async function sortieCommunautaire(
  vue: Vue,
  sortieId: string,
  options?: OptionsStockage,
): Promise<DetailSortie | null> {
  return stockageDe(options).lire(async (d) => {
    const s = await d.sorties.parId(sortieId);
    if (!s) return null;
    const blocages = await blocagesVus(d, vue);
    const visibilite = visibiliteDe(s, await d.signalements.sortiesSignalees([s.id]));
    if (!sortieVisible(visibilite, vue, blocages)) return null;
    const auteurDe = await auteursDe(d, vue, [s.auteurId, ...s.commentaires.map((c) => c.auteurId)], blocages);
    const signales = vue.estAdmin
      ? await d.signalements.commentairesSignales(s.commentaires.map((c) => c.id))
      : new Set<string>();
    const commentaires: CommentaireAffiche[] = s.commentaires
      .filter((c) => commentaireVisible({ ...c, signale: signales.has(c.id) }, vue, blocages))
      .map((c) => ({
        id: c.id,
        texte: c.texte,
        creeLe: c.creeLe,
        auteur: auteurDe(c.auteurId),
        masque: c.masque,
        suspendu: c.suspenduLe !== null,
        estMoi: vue.usagerId === c.auteurId,
        peutSupprimer: peutSupprimerCommentaire(vue, c),
      }));
    return {
      ...carteDe(s, vue, blocages, auteurDe),
      notes: s.notes,
      deniveleM: s.deniveleM,
      masquee: s.masquee,
      estAuteur: vue.usagerId === s.auteurId,
      peutBravo: peutBravo(vue, visibilite, blocages),
      peutCommenter: peutCommenter(vue, visibilite, blocages),
      commentaires,
    };
  });
}

/** Salue une sortie, ou retire le salut si la personne l'a déjà fait. Renvoie l'état après l'action. */
export async function basculerBravo(vue: Vue, sortieId: string, options?: OptionsStockage): Promise<boolean> {
  return stockageDe(options).transaction(async (d) => {
    const s = await d.sorties.parId(sortieId, { verrouiller: true });
    const id = vue.usagerId;
    const refus = new ErreurMetier('Vous ne pouvez pas saluer cette sortie.');
    if (!s || id === null) throw refus;
    const visibilite = visibiliteDe(s, await d.signalements.sortiesSignalees([s.id]));
    if (!peutBravo(vue, visibilite, await blocagesVus(d, vue))) throw refus;
    if (s.bravos.includes(id)) {
      await d.sorties.retirerBravo(s.id, id);
      return false;
    }
    await d.sorties.ajouterBravo(s.id, id);
    return true;
  });
}

export async function commenter(vue: Vue, sortieId: string, brut: string, options?: OptionsStockage): Promise<void> {
  const validation = validerCommentaire(brut);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Commentaire invalide.');
  const texte = validation.valeur;
  const creeLe = (options?.maintenant ?? new Date()).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const s = await d.sorties.parId(sortieId, { verrouiller: true });
    const id = vue.usagerId;
    const refus = ErreurMetier.traduite('community.comment.notAllowed');
    if (!s || id === null) throw refus;
    const visibilite = visibiliteDe(s, await d.signalements.sortiesSignalees([s.id]));
    if (!peutCommenter(vue, visibilite, await blocagesVus(d, vue))) throw refus;
    await exigerAdresseConfirmee(d, id);
    await d.sorties.ajouterCommentaire(s.id, {
      id: randomUUID(),
      auteurId: id,
      texte,
      creeLe,
      masque: false,
      suspenduLe: null,
    });
  });
}

export async function supprimerCommentaire(
  vue: Vue,
  sortieId: string,
  commentaireId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const s = await d.sorties.parId(sortieId, { verrouiller: true });
    const c = s?.commentaires.find((x) => x.id === commentaireId);
    if (!s || !c || !peutSupprimerCommentaire(vue, c)) {
      throw new ErreurMetier('Vous ne pouvez pas supprimer ce commentaire.');
    }
    await d.sorties.supprimerCommentaire(s.id, commentaireId);
    await d.signalements.marquerCiblesSupprimees({ commentaires: [commentaireId] });
  });
}

/** Auteur du contenu signalé, après vérification que la personne peut le voir. */
async function auteurDeLaCible(d: Depots, vue: Vue, cible: CibleDemandee, blocages: Blocage[]): Promise<string> {
  const introuvable = ErreurMetier.traduite('community.report.notFound');
  if (estTypeSocial(cible.type)) {
    const contenu = vue.usagerId === null ? null : await contenuSocialVisible(d, vue.usagerId, cible.type, cible.id);
    if (!contenu) throw introuvable;
    return contenu.createurId;
  }
  if (cible.type === 'membre') {
    const u = await d.usagers.parId(cible.id);
    if (!u || !profilVisible({ id: u.id, profilPublic: u.profilPublic }, vue, blocages)) throw introuvable;
    return u.id;
  }
  const sortieId = cible.type === 'sortie' ? cible.id : cible.sortieId;
  const s = sortieId === null ? null : await d.sorties.parId(sortieId);
  if (!s || !sortieVisible(visibiliteDe(s, await d.signalements.sortiesSignalees([s.id])), vue, blocages)) {
    throw introuvable;
  }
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
  options?: OptionsStockage,
): Promise<'envoye' | 'deja'> {
  const validation = validerSignalement(motif, precision);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Signalement incomplet.');
  const { motif: motifValide, precision: detail } = validation.valeur;
  const idUsager = vue.usagerId;
  if (idUsager === null) throw ErreurMetier.traduite('community.report.signIn');
  const creeLe = (options?.maintenant ?? new Date()).toISOString();
  return stockageDe(options).transaction(async (d) => {
    const auteurId = await auteurDeLaCible(d, vue, cible, await blocagesVus(d, vue));
    if (!peutSignaler(vue, auteurId)) throw ErreurMetier.traduite('community.report.ownContent');
    const ajoute = await d.signalements.insererSiNouveau({
      id: randomUUID(),
      signaleParId: idUsager,
      cibleType: cible.type,
      cibleId: cible.id,
      sortieId: estTypeSocial(cible.type) || cible.type === 'membre' ? null : cible.sortieId,
      motif: motifValide,
      precision: detail,
      creeLe,
      statut: 'ouvert',
      cibleSupprimee: false,
      fermeLe: null,
    });
    return ajoute ? 'envoye' : 'deja';
  });
}

export async function profilPublic(vue: Vue, pseudo: string, options?: OptionsStockage): Promise<ProfilPublic | null> {
  return stockageDe(options).lire(async (d) => {
    const u = await d.usagers.parPseudoNormalise(normaliserPseudo(pseudo));
    if (!u) return null;
    const blocages = await blocagesVus(d, vue);
    if (!profilVisible({ id: u.id, profilPublic: u.profilPublic }, vue, blocages)) return null;
    const sortiesAuteur = await d.sorties.deAuteur(u.id);
    const signalees = await d.signalements.sortiesSignalees(sortiesAuteur.map((s) => s.id));
    const sorties = plusRecentes(sortiesAuteur.filter((s) => estDansLeFil(visibiliteDe(s, signalees), vue, blocages)));
    const auteur: Auteur = { id: u.id, pseudo: u.pseudo, profilOuvert: true };
    return {
      id: u.id,
      pseudo: u.pseudo,
      biographie: u.biographie,
      creeLe: u.creeLe,
      estMoi: vue.usagerId === u.id,
      sorties: sorties.map((s) => carteDe(s, vue, blocages, () => auteur)),
    };
  });
}

interface ContexteEquipe {
  sorties: Map<string, SortieStockee>;
  /** Comptes cités : membres signalés, auteurs des sorties et des commentaires. */
  comptes: Map<string, UsagerStocke>;
  signalees: Set<string>;
  /** Clubs, challenges et événements signalés, masqués ou non, par « type:id ». */
  sociaux: Map<string, ContenuSocial>;
}

const LIBELLES_SOCIAL: Record<TypeSocial, string> = {
  club: 'Club',
  challenge: 'Challenge',
  evenement: 'Événement',
  publication: 'Nouvelle publiée dans',
};

/** Auteur d'un contenu signalé, vu par l'équipe : son pseudo et la langue de ses courriels. */
function auteurEquipe(contexte: ContexteEquipe, id: string): Pick<CibleEquipe, 'auteur' | 'langueAuteur'> {
  const u = contexte.comptes.get(id);
  return { auteur: u?.pseudo ?? COMPTE_SUPPRIME, langueAuteur: u?.langue ?? 'fr' };
}

function cibleEquipe(contexte: ContexteEquipe, vue: Vue, g: SignalementStocke): CibleEquipe {
  const indisponible: CibleEquipe = {
    type: g.cibleType,
    disponible: false,
    titre: 'Contenu retiré',
    detail: '',
    auteur: '',
    langueAuteur: 'fr',
    masquee: false,
  };
  if (g.cibleSupprimee) return indisponible;
  if (estTypeSocial(g.cibleType)) {
    const contenu = contexte.sociaux.get(`${g.cibleType}:${g.cibleId}`);
    if (!contenu) return indisponible;
    return {
      type: g.cibleType,
      disponible: true,
      titre: `${LIBELLES_SOCIAL[contenu.type]} «\u00a0${contenu.titre}\u00a0»`,
      detail: contenu.description,
      ...auteurEquipe(contexte, contenu.createurId),
      masquee: contenu.masque,
    };
  }
  if (g.cibleType === 'membre') {
    const u = contexte.comptes.get(g.cibleId);
    if (!u) return indisponible;
    return {
      type: 'membre',
      disponible: true,
      titre: `Profil de ${u.pseudo}`,
      // Comme pour une sortie : un profil privé ne se relit plus une fois le signalement fermé.
      detail: u.profilPublic || g.statut === 'ouvert' ? u.biographie : 'Profil privé : présentation non accessible.',
      ...auteurEquipe(contexte, u.id),
      masquee: false,
    };
  }
  const sortieId = g.cibleType === 'sortie' ? g.cibleId : g.sortieId;
  const s = sortieId === null ? undefined : contexte.sorties.get(sortieId);
  if (!s || !sortieVisible(visibiliteDe(s, contexte.signalees), vue, [])) {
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
      ...auteurEquipe(contexte, s.auteurId),
      masquee: s.masquee,
    };
  }
  const c = s.commentaires.find((x) => x.id === g.cibleId);
  if (!c) return indisponible;
  if (!commentaireVisible({ ...c, signale: g.statut === 'ouvert' }, vue, [])) {
    return {
      ...indisponible,
      titre: 'Contenu non accessible',
      detail: 'Commentaire suspendu à la reprise d’une sauvegarde : son auteur ne l’a pas remis.',
    };
  }
  return {
    type: 'commentaire',
    disponible: true,
    titre: `${c.suspenduLe === null ? 'Commentaire' : 'Commentaire suspendu'} sur «\u00a0${s.titre}\u00a0»`,
    detail: c.texte,
    ...auteurEquipe(contexte, c.auteurId),
    masquee: c.masque,
  };
}

/** Signalements pour l'équipe : les ouverts d'abord, puis les plus récents. */
export async function signalementsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<SignalementEquipe[]> {
  if (!vue.estAdmin) throw new ErreurMetier(`Accès réservé à l’équipe ${MARQUE}.`);
  return stockageDe(options).lire(async (d) => {
    const signalements = await d.signalements.tous();
    const sortieIds = signalements.flatMap((g) => {
      const id = g.cibleType === 'sortie' ? g.cibleId : g.cibleType === 'commentaire' ? g.sortieId : null;
      return id === null ? [] : [id];
    });
    const sorties = new Map((await d.sorties.parIds(sortieIds)).map((s) => [s.id, s]));
    const sociaux = new Map<string, ContenuSocial>();
    for (const g of signalements) {
      if (!estTypeSocial(g.cibleType) || sociaux.has(`${g.cibleType}:${g.cibleId}`)) continue;
      const contenu = await contenuSocial(d, g.cibleType, g.cibleId);
      if (contenu) sociaux.set(`${g.cibleType}:${g.cibleId}`, contenu);
    }
    const cites = new Set([
      ...signalements.filter((g) => g.cibleType === 'membre').map((g) => g.cibleId),
      ...[...sorties.values()].flatMap((s) => [s.auteurId, ...s.commentaires.map((c) => c.auteurId)]),
      ...[...sociaux.values()].map((contenu) => contenu.createurId),
    ]);
    const contexte: ContexteEquipe = {
      sorties,
      comptes: new Map((await d.usagers.parIds([...cites])).map((u) => [u.id, u])),
      signalees: await d.signalements.sortiesSignalees([...sorties.keys()]),
      sociaux,
    };
    return signalements
      .sort((a, b) => {
        const ordre = (a.statut === 'ouvert' ? 0 : 1) - (b.statut === 'ouvert' ? 0 : 1);
        return ordre || b.creeLe.localeCompare(a.creeLe);
      })
      .map((g) => ({
        id: g.id,
        motif: libelleMotif(g.motif, 'fr'),
        precision: g.precision,
        creeLe: g.creeLe,
        statut: g.statut,
        fermeLe: g.fermeLe,
        cible: cibleEquipe(contexte, vue, g),
      }));
  });
}

/**
 * Raisons d'un retrait, exigées pour masquer : règle enfreinte et explication pour l'auteur (lib/domain/moderation.ts).
 * Pour un profil, les mesures à prendre : remplacer le pseudo, retirer la présentation, ou les deux.
 */
export interface MotifsRetrait {
  regle?: string;
  explication?: string;
  mesures?: MesuresProfil;
}

/**
 * Décision de l'équipe sur un signalement ouvert.
 * - « masquer » retire le contenu du fil sans le supprimer. La règle enfreinte et une explication sont exigées : elles
 *   forment l'exposé des motifs que l'auteur lit dans Mon espace › Modération, où il peut contester. Un avis sans
 *   détail lui est envoyé par courriel. Tous les signalements encore ouverts sur ce contenu sont fermés comme traités.
 *   Sur un profil, « masquer » prend les mesures choisies (modererProfil) avec les mêmes exigences.
 * - « retablir » remet un contenu masqué et lève la décision qui le masquait ; le signalement est classé. Il ne
 *   s'applique pas à un profil : la personne conteste la mesure dans Mon espace.
 * - « classer » ferme le signalement sans changer le contenu.
 */
export async function traiterSignalement(
  vue: Vue,
  signalementId: string,
  decision: DecisionSignalement,
  motifs: MotifsRetrait = {},
  options?: OptionsStockage,
): Promise<void> {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier(`Accès réservé à l’équipe ${MARQUE}.`);
  const acteurId = vue.usagerId;
  const raisons = decision === 'masquer' ? validerDecision(motifs.regle ?? '', motifs.explication ?? '') : null;
  if (raisons && !raisons.ok) throw new ErreurMetier(raisons.erreurs[0]?.message ?? 'Décision incomplète.');
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const g = await d.signalements.parId(signalementId, { verrouiller: true });
    if (!g) throw new ErreurMetier('Ce signalement est introuvable.');
    if (g.statut !== 'ouvert')
      throw new ErreurMetier('Ce signalement est déjà traité : rouvrez la page pour voir son état.');
    const trace = { cibleType: g.cibleType, cibleId: g.cibleId, signalementId: g.id, acteurId } as const;
    if (decision === 'classer') {
      await d.signalements.fermer(g.id, 'classe', instant);
      await noterEvenement(d, { ...trace, action: 'signalement.classer', acteurRole: 'administrateur' }, maintenant);
      return;
    }
    if (g.cibleType === 'membre') {
      if (!raisons?.ok) {
        throw new ErreurMetier('Une mesure sur un profil se lève par la contestation de la personne, dans Mon espace.');
      }
      await modererProfil(d, g, raisons.valeur, motifs.mesures ?? { pseudo: false, presentation: false }, maintenant);
      await noterEvenement(d, { ...trace, action: 'profil.moderer', acteurRole: 'administrateur' }, maintenant);
      return;
    }
    if (estTypeSocial(g.cibleType)) {
      await deciderSurSocial(d, g, g.cibleType, raisons?.ok ? raisons.valeur : null, maintenant);
      await noterEvenement(
        d,
        { ...trace, action: raisons?.ok ? 'contenu.masquer' : 'contenu.retablir', acteurRole: 'administrateur' },
        maintenant,
      );
      return;
    }
    const cibleType = g.cibleType;
    const disparu = new ErreurMetier('Ce contenu n’existe plus.');
    if (cibleType === 'sortie') {
      // Une sortie masquée ou rétablie change les challenges de son auteur : le compte se verrouille avant sa sortie.
      const visee = await d.sorties.parId(g.cibleId);
      if (visee) await d.usagers.verrouiller(visee.auteurId, { sansCle: true });
    }
    const s = await d.sorties.parId(cibleType === 'sortie' ? g.cibleId : (g.sortieId ?? ''), { verrouiller: true });
    if (!s) throw disparu;
    const commentaire = cibleType === 'commentaire' ? s.commentaires.find((x) => x.id === g.cibleId) : undefined;
    if (cibleType === 'commentaire' && !commentaire) throw disparu;
    const auteurId = commentaire?.auteurId ?? s.auteurId;
    const dejaMasque = commentaire ? commentaire.masque : s.masquee;
    const definirMasque = (masque: boolean) =>
      commentaire
        ? d.sorties.definirCommentaireMasque(s.id, commentaire.id, masque)
        : masquerSortie(d, s, masque, maintenant);

    if (raisons?.ok) {
      if (dejaMasque) throw new ErreurMetier('Ce contenu est déjà masqué : rouvrez la page pour voir son état.');
      await definirMasque(true);
      await d.decisions.inserer({
        id: randomUUID(),
        signalementId: g.id,
        cibleType,
        cibleId: g.cibleId,
        sortieId: s.id,
        auteurId,
        regle: raisons.valeur.regle,
        explication: raisons.valeur.explication,
        decideLe: instant,
        etat: 'en-vigueur',
        leveeLe: null,
        contestation: 'aucune',
        contestationTexte: '',
        contesteLe: null,
        reponse: '',
        reponduLe: null,
        ...SANS_MESURE_DE_PROFIL,
      });
      await d.signalements.fermerOuvertsSur(cibleType, g.cibleId, 'traite', instant);
      await mettreEnFile(d, auteurId, 'moderation', maintenant);
      await noterEvenement(d, { ...trace, action: 'contenu.masquer', acteurRole: 'administrateur' }, maintenant);
      return;
    }

    await definirMasque(false);
    const enVigueur = await d.decisions.enVigueurSur(cibleType, g.cibleId);
    if (enVigueur) {
      await d.decisions.modifier(enVigueur.id, { etat: 'levee', leveeLe: instant });
      await mettreEnFile(d, enVigueur.auteurId, 'moderation', maintenant);
    }
    await d.signalements.fermer(g.id, 'classe', instant);
    await noterEvenement(d, { ...trace, action: 'contenu.retablir', acteurRole: 'administrateur' }, maintenant);
  });
}

/**
 * Décision sur un club, un challenge ou un événement (migration 0019), comme sur une sortie : masquer exige la règle et
 * l'explication, crée la décision que le créateur lit et peut contester, ferme les signalements ouverts sur ce contenu
 * et lui envoie un avis sans détail ; rétablir lève la décision en vigueur et classe le signalement.
 */
async function deciderSurSocial(
  d: Depots,
  g: SignalementStocke,
  type: TypeSocial,
  raisons: { regle: RegleCommunaute; explication: string } | null,
  maintenant: Date,
): Promise<void> {
  const instant = maintenant.toISOString();
  const contenu = await contenuSocial(d, type, g.cibleId);
  if (!contenu) throw new ErreurMetier('Ce contenu n’existe plus.');
  if (raisons) {
    if (contenu.masque) throw new ErreurMetier('Ce contenu est déjà masqué : rouvrez la page pour voir son état.');
    await definirSocialMasque(d, type, contenu.id, true);
    await d.decisions.inserer({
      id: randomUUID(),
      signalementId: g.id,
      cibleType: type,
      cibleId: contenu.id,
      sortieId: null,
      auteurId: contenu.createurId,
      regle: raisons.regle,
      explication: raisons.explication,
      decideLe: instant,
      etat: 'en-vigueur',
      leveeLe: null,
      contestation: 'aucune',
      contestationTexte: '',
      contesteLe: null,
      reponse: '',
      reponduLe: null,
      ...SANS_MESURE_DE_PROFIL,
    });
    await d.signalements.fermerOuvertsSur(type, contenu.id, 'traite', instant);
    await mettreEnFile(d, contenu.createurId, 'moderation', maintenant);
    return;
  }
  await definirSocialMasque(d, type, contenu.id, false);
  const enVigueur = await d.decisions.enVigueurSur(type, contenu.id);
  if (enVigueur) {
    await d.decisions.modifier(enVigueur.id, { etat: 'levee', leveeLe: instant });
    await mettreEnFile(d, enVigueur.auteurId, 'moderation', maintenant);
  }
  await d.signalements.fermer(g.id, 'classe', instant);
}

/**
 * Mesures sur un profil signalé (migration 0007). Le pseudo est remplacé par un pseudo neutre libre (le pseudo retiré
 * reste indisponible pour tous tant que la décision est en vigueur) ; la présentation est retirée du profil. La personne
 * peut aussitôt choisir un autre pseudo ou écrire une autre présentation. La décision garde ce qui a été retiré pour la
 * contestation, cite la règle et l'explication, et ferme les signalements ouverts sur ce profil ; un avis sans détail
 * part par courriel.
 */
async function modererProfil(
  d: Depots,
  g: SignalementStocke,
  raisons: { regle: RegleCommunaute; explication: string },
  mesuresDemandees: MesuresProfil,
  maintenant: Date,
): Promise<void> {
  const instant = maintenant.toISOString();
  const u = await d.usagers.parId(g.cibleId, { verrouiller: true });
  if (!u) throw new ErreurMetier('Ce compte n’existe plus.');
  const mesures = validerMesuresProfil(mesuresDemandees, u.biographie);
  if (!mesures.ok) throw new ErreurMetier(mesures.erreurs[0]?.message ?? 'Choisissez une mesure.');
  const { pseudo: remplacer, presentation: retirer } = mesures.valeur;
  const pseudoAttribue = remplacer ? await pseudoNeutreLibre(d) : '';
  try {
    await d.usagers.modifierProfil(u.id, {
      pseudo: remplacer ? pseudoAttribue : u.pseudo,
      pseudoNormalise: remplacer ? normaliserPseudo(pseudoAttribue) : u.pseudoNormalise,
      biographie: retirer ? '' : u.biographie,
      profilPublic: u.profilPublic,
    });
  } catch (erreur) {
    // Pseudo neutre pris entre la vérification et l'écriture : rien n'est enregistré.
    if (erreur instanceof ErreurConflit) throw new ErreurMetier('Le pseudo neutre tiré vient d’être pris : réessayez.');
    throw erreur;
  }
  await d.decisions.inserer({
    id: randomUUID(),
    signalementId: g.id,
    cibleType: 'membre',
    cibleId: u.id,
    sortieId: null,
    auteurId: u.id,
    regle: raisons.regle,
    explication: raisons.explication,
    decideLe: instant,
    etat: 'en-vigueur',
    leveeLe: null,
    contestation: 'aucune',
    contestationTexte: '',
    contesteLe: null,
    reponse: '',
    reponduLe: null,
    pseudoRemplace: remplacer,
    ancienPseudo: remplacer ? u.pseudo : '',
    pseudoAttribue,
    presentationRetiree: retirer,
    anciennePresentation: retirer ? u.biographie : '',
  });
  await d.signalements.fermerOuvertsSur('membre', u.id, 'traite', instant);
  await mettreEnFile(d, u.id, 'moderation', maintenant);
}
