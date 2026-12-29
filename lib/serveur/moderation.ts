/**
 * Modération motivée (conformité, C2), côté serveur : l'exposé des motifs que lit l'auteur d'un contenu retiré ou d'un
 * profil modifié par l'équipe, sa contestation, la réponse de l'équipe et l'état des signalements pour la personne qui
 * les a envoyés. La décision elle-même est prise dans traiterSignalement (communaute.ts).
 *
 * Profil signalé (migration 0007) : l'équipe remplace le pseudo par un pseudo neutre ou retire la présentation. Le
 * pseudo retiré reste indisponible pour tous tant que la décision est en vigueur. Contestation acceptée : ce qui a été
 * retiré est rendu, sauf si la personne l'a remplacé entre-temps (son nouveau choix est gardé).
 *
 * Confidentialité :
 * - l'auteur ne voit jamais qui a signalé, ni quelle personne de l'équipe a décidé ;
 * - la personne qui a signalé voit l'état de son signalement, jamais l'exposé des motifs adressé à l'auteur ;
 * - le journal d'audit garde qui a agi et sur quoi, par identifiant, sans aucun texte saisi.
 *
 * Langues : la page Modération de Mon espace est traduite, l'administration est en français. Ce que lit la personne est
 * donc rendu dans la langue de sa page, donnée en argument ; ce que lit l'équipe, en français. L'explication, la
 * contestation et la réponse sont rendues telles qu'écrites : l'équipe voit la langue des courriels de la personne
 * (langueAuteur) pour lui écrire dans une langue qu'elle comprend.
 */

import { randomBytes } from 'node:crypto';
import type { Vue } from '@/lib/domain/communaute';
import { libelleMotif, sortieVisible } from '@/lib/domain/communaute';
import { normaliserPseudo } from '@/lib/domain/comptes';
import {
  descriptionRegle,
  finDelaiContestation,
  libelleRegle,
  peutContester,
  pseudoNeutre,
  statutPourSignaleur,
  validerContestation,
  validerReponse,
  type EtatDecision,
  type StatutContestation,
  type TypeCibleDecision,
} from '@/lib/domain/moderation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesModeration } from '@/lib/i18n/textes/moderation';
import { noterEvenement } from './audit';
import { masquerSortie } from './contributions';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ChampsDecision } from './depots/types';
import type { DecisionStockee, LangueCourriel, SortieStockee } from './modele';
import { mettreEnFile } from './securite-compte';
import { contenuSocial, definirSocialMasque, estTypeSocial, type ContenuSocial } from './social';

export interface ContenuDecision {
  type: TypeCibleDecision;
  /** Faux si le contenu a été supprimé depuis la décision. */
  disponible: boolean;
  titre: string;
  /**
   * Texte du commentaire, quand la décision vise un commentaire encore présent ; pour un profil, la présentation
   * retirée tant qu'elle est gardée (le temps de la contestation).
   */
  extrait: string | null;
  /** Mesures prises, quand la décision vise un profil. */
  profil?: MesuresDecisionProfil;
}

/** Mesures d'une décision sur un profil, telles que la personne concernée et l'équipe les lisent. */
export interface MesuresDecisionProfil {
  pseudoRemplace: boolean;
  /** Pseudo retiré, tant qu'il est gardé (décision en vigueur) ; vide ensuite. */
  ancienPseudo: string;
  pseudoAttribue: string;
  presentationRetiree: boolean;
}

/** Ce que l'auteur lit dans Mon espace › Modération : l'exposé des motifs et la suite de sa contestation. */
export interface DecisionPourAuteur {
  id: string;
  contenu: ContenuDecision;
  /** Lien vers sa sortie, quand la décision vise une sortie encore présente. */
  lienSortie: string | null;
  regle: string;
  regleDescription: string;
  explication: string;
  decideLe: string;
  etat: EtatDecision;
  leveeLe: string | null;
  contestation: StatutContestation;
  contestationTexte: string;
  contesteLe: string | null;
  reponse: string;
  reponduLe: string | null;
  /** Vrai tant que la contestation est possible : décision en vigueur, jamais contestée, dans le délai. */
  contestable: boolean;
  finDelai: string;
}

/** Une contestation à examiner par l'équipe, avec le contenu (même masqué) et la décision contestée. */
export interface ContestationPourEquipe {
  decisionId: string;
  contenu: ContenuDecision;
  auteur: string;
  /** Langue des courriels de l'auteur : l'équipe lui répond dans une langue qu'il comprend. */
  langueAuteur: LangueCourriel;
  regle: string;
  explication: string;
  decideLe: string;
  contestationTexte: string;
  contesteLe: string;
}

/** Ce que voit la personne qui a signalé : la nature du contenu, sa raison, la date et l'état. */
export interface SignalementPourSignaleur {
  id: string;
  type: string;
  motif: string;
  creeLe: string;
  statut: string;
  fermeLe: string | null;
}

/**
 * Contenu visé, décrit dans une langue. `titreProfil` : « Profil de … » pour l'équipe ; sans lui, « Votre profil », pour
 * la personne concernée.
 */
function contenuDe(decision: DecisionStockee, sources: Sources, langue: Locale, titreProfil?: string): ContenuDecision {
  const { sorties, sociaux } = sources;
  const t = textesModeration[langue].contenu;
  if (estTypeSocial(decision.cibleType)) {
    const contenu = sociaux.get(`${decision.cibleType}:${decision.cibleId}`);
    return contenu
      ? {
          type: decision.cibleType,
          disponible: true,
          titre: remplir(t[decision.cibleType], { titre: contenu.titre }),
          extrait: contenu.description || null,
        }
      : { type: decision.cibleType, disponible: false, titre: t.socialSupprime, extrait: null };
  }
  if (decision.cibleType === 'membre') {
    // Le profil existe tant que le compte existe ; la décision part avec le compte.
    return {
      type: 'membre',
      disponible: true,
      titre: titreProfil ?? t.profil,
      extrait: decision.anciennePresentation !== '' ? decision.anciennePresentation : null,
      profil: {
        pseudoRemplace: decision.pseudoRemplace,
        ancienPseudo: decision.ancienPseudo,
        pseudoAttribue: decision.pseudoAttribue,
        presentationRetiree: decision.presentationRetiree,
      },
    };
  }
  const s = decision.sortieId === null ? undefined : sorties.get(decision.sortieId);
  if (decision.cibleType === 'sortie') {
    return s
      ? { type: 'sortie', disponible: true, titre: s.titre, extrait: null }
      : { type: 'sortie', disponible: false, titre: t.sortieSupprimee, extrait: null };
  }
  const c = s?.commentaires.find((x) => x.id === decision.cibleId);
  if (!s || !c) return { type: 'commentaire', disponible: false, titre: t.commentaireSupprime, extrait: null };
  if (sources.suspendus?.has(c.id)) {
    return { type: 'commentaire', disponible: true, titre: t.commentaireSuspendu, extrait: null };
  }
  return {
    type: 'commentaire',
    disponible: true,
    titre: sources.fermees?.has(s.id) ? t.commentaireSurFermee : remplir(t.commentaireSur, { titre: s.titre }),
    extrait: c.texte,
  };
}

/** Sorties et clubs, challenges ou événements visés par ces décisions, pour les décrire. */
interface Sources {
  sorties: Map<string, SortieStockee>;
  sociaux: Map<string, ContenuSocial>;
  /** Sorties que la personne qui lit ne peut plus ouvrir : leur titre ne se donne pas. */
  fermees?: ReadonlySet<string>;
  /** Commentaires suspendus par une reprise, que la personne qui lit n'a pas le droit de lire. */
  suspendus?: ReadonlySet<string>;
}

async function sourcesDe(d: Depots, decisions: readonly DecisionStockee[]): Promise<Sources> {
  const ids = decisions.flatMap((x) => (x.sortieId === null ? [] : [x.sortieId]));
  const sociaux = new Map<string, ContenuSocial>();
  for (const x of decisions) {
    if (!estTypeSocial(x.cibleType)) continue;
    const contenu = await contenuSocial(d, x.cibleType, x.cibleId);
    if (contenu) sociaux.set(`${x.cibleType}:${x.cibleId}`, contenu);
  }
  return { sorties: new Map((await d.sorties.parIds(ids)).map((s) => [s.id, s])), sociaux };
}

/** Vrai si ce pseudo (normalisé) a été retiré par une décision encore en vigueur : personne ne peut le prendre. */
export async function pseudoRetire(d: Depots, pseudoNormalise: string): Promise<boolean> {
  return (await d.decisions.pseudosRetires()).some((p) => normaliserPseudo(p) === pseudoNormalise);
}

/**
 * Pseudo neutre libre (lib/domain/moderation.ts) : ni porté par un compte, ni retiré par une décision. Quelques tirages
 * suffisent (16 millions de combinaisons) ; `tirer` sert aux tests.
 */
export async function pseudoNeutreLibre(d: Depots, tirer: () => Uint8Array = () => randomBytes(3)): Promise<string> {
  const retires = new Set((await d.decisions.pseudosRetires()).map(normaliserPseudo));
  for (let essai = 0; essai < 8; essai++) {
    const pseudo = pseudoNeutre(tirer());
    if (!retires.has(pseudo) && !(await d.usagers.parPseudoNormalise(pseudo))) return pseudo;
  }
  throw new ErreurMetier('Aucun pseudo neutre libre n’a été trouvé : réessayez.');
}

/**
 * Décisions qui visent les contenus de cette personne, les plus récentes d'abord, décrites dans la langue de sa page
 * (sans valeur par défaut : un appel qui l'oublie ne compile pas).
 */
export async function decisionsPourAuteur(
  usagerId: string,
  langue: Locale,
  options?: OptionsStockage,
): Promise<DecisionPourAuteur[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const decisions = await d.decisions.deAuteur(usagerId);
    const blocages = await d.blocages.impliquant(usagerId);
    const { sorties, sociaux } = await sourcesDe(d, decisions);
    const fermees = [...sorties.values()].filter((s) => !sortieVisible(s, { usagerId, estAdmin: false }, blocages));
    const sources = { sorties, sociaux, fermees: new Set(fermees.map((s) => s.id)) };
    return decisions
      .map((x, rang) => ({ x, rang }))
      .sort((a, b) => b.x.decideLe.localeCompare(a.x.decideLe) || b.rang - a.rang)
      .map(({ x }) => {
        const contenu = contenuDe(x, sources, langue);
        return {
          id: x.id,
          contenu,
          lienSortie: x.cibleType === 'sortie' && contenu.disponible ? `/mon-espace/sorties/${x.cibleId}` : null,
          regle: libelleRegle(x.regle, langue),
          regleDescription: descriptionRegle(x.regle, langue),
          explication: x.explication,
          decideLe: x.decideLe,
          etat: x.etat,
          leveeLe: x.leveeLe,
          contestation: x.contestation,
          contestationTexte: x.contestationTexte,
          contesteLe: x.contesteLe,
          reponse: x.reponse,
          reponduLe: x.reponduLe,
          contestable: contenu.disponible && peutContester(x, maintenant),
          finDelai: finDelaiContestation(x.decideLe),
        };
      });
  });
}

/**
 * Mesures en vigueur sur le profil de cette personne, toutes décisions confondues, pour l'avis de Mon espace › Profil.
 * Null si aucune.
 */
export async function mesuresSurMonProfil(
  usagerId: string,
  options?: OptionsStockage,
): Promise<{ pseudoRemplace: boolean; presentationRetiree: boolean } | null> {
  const enVigueur = (await stockageDe(options).lire((d) => d.decisions.deAuteur(usagerId))).filter(
    (x) => x.cibleType === 'membre' && x.etat === 'en-vigueur',
  );
  if (enVigueur.length === 0) return null;
  return {
    pseudoRemplace: enVigueur.some((x) => x.pseudoRemplace),
    presentationRetiree: enVigueur.some((x) => x.presentationRetiree),
  };
}

/** Contenu encore présent : la sortie, ou le commentaire dans sa sortie. Null pour un profil (voir contenuExiste). */
async function contenuPresent(d: Depots, decision: DecisionStockee): Promise<SortieStockee | null> {
  if (decision.sortieId === null) return null;
  const s = await d.sorties.parId(decision.sortieId, { verrouiller: true });
  if (!s) return null;
  if (decision.cibleType === 'commentaire' && !s.commentaires.some((c) => c.id === decision.cibleId)) return null;
  return s;
}

/** Ce que vise la décision existe encore : un profil tant que son compte existe, sinon la sortie ou le commentaire. */
async function contenuExiste(d: Depots, decision: DecisionStockee): Promise<boolean> {
  if (decision.cibleType === 'membre') return (await d.usagers.parId(decision.cibleId)) !== null;
  if (estTypeSocial(decision.cibleType)) return (await contenuSocial(d, decision.cibleType, decision.cibleId)) !== null;
  return (await contenuPresent(d, decision)) !== null;
}

/**
 * Contestation acceptée sur un profil : le pseudo d'origine est rendu si la personne porte encore le pseudo attribué
 * et que personne d'autre ne l'a pris ; la présentation retirée est rendue si la personne n'en a pas écrit d'autre.
 */
async function rendreProfil(d: Depots, decision: DecisionStockee): Promise<void> {
  const u = await d.usagers.parId(decision.auteurId, { verrouiller: true });
  if (!u) return;
  let { pseudo, pseudoNormalise, biographie } = u;
  if (decision.pseudoRemplace && decision.ancienPseudo !== '' && u.pseudo === decision.pseudoAttribue) {
    const ancien = normaliserPseudo(decision.ancienPseudo);
    const occupant = await d.usagers.parPseudoNormalise(ancien);
    if (!occupant || occupant.id === u.id) {
      pseudo = decision.ancienPseudo;
      pseudoNormalise = ancien;
    }
  }
  if (decision.presentationRetiree && decision.anciennePresentation !== '' && u.biographie === '') {
    biographie = decision.anciennePresentation;
  }
  if (pseudo === u.pseudo && biographie === u.biographie) return;
  try {
    await d.usagers.modifierProfil(u.id, { pseudo, pseudoNormalise, biographie, profilPublic: u.profilPublic });
  } catch (erreur) {
    if (erreur instanceof ErreurConflit) throw new ErreurMetier('Le pseudo d’origine vient d’être pris : réessayez.');
    throw erreur;
  }
}

/**
 * Contestation par l'auteur : une seule fois par décision, tant qu'elle est en vigueur, dans le délai, et si le contenu
 * existe encore. L'équipe la reçoit dans Administration › Contestations. L'action vérifie le texte dans la langue de la
 * page avant d'appeler cette fonction ; les refus décidés ici portent leur clé et se traduisent (messages/*.json).
 */
export async function contesterDecision(
  usagerId: string,
  decisionId: string,
  texte: string,
  options?: OptionsStockage,
): Promise<void> {
  const validation = validerContestation(texte);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Contestation incomplète.');
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const decision = await d.decisions.parId(decisionId, { verrouiller: true });
    if (!decision || decision.auteurId !== usagerId) throw ErreurMetier.traduite('moderation.errors.notFound');
    if (decision.contestation !== 'aucune') throw ErreurMetier.traduite('moderation.errors.alreadyAppealed');
    if (decision.etat !== 'en-vigueur') throw ErreurMetier.traduite('moderation.errors.alreadyLifted');
    if (!peutContester(decision, maintenant)) throw ErreurMetier.traduite('moderation.errors.deadlinePassed');
    if (!(await contenuExiste(d, decision))) throw ErreurMetier.traduite('moderation.errors.contentGone');
    await d.decisions.modifier(decision.id, {
      contestation: 'ouverte',
      contestationTexte: validation.valeur,
      contesteLe: maintenant.toISOString(),
    });
    await noterEvenement(
      d,
      {
        action: 'decision.contester',
        acteurId: usagerId,
        acteurRole: 'membre',
        cibleType: 'decision',
        cibleId: decision.id,
        signalementId: decision.signalementId,
      },
      maintenant,
    );
  });
}

/** Contestations à examiner, les plus anciennes d'abord, décrites en français. Réservé à l'équipe. */
export async function contestationsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<ContestationPourEquipe[]> {
  if (!vue.estAdmin) throw new ErreurMetier(`Accès réservé à l’équipe ${MARQUE}.`);
  return stockageDe(options).lire(async (d) => {
    const decisions = await d.decisions.contestationsOuvertes();
    const { sorties, sociaux } = await sourcesDe(d, decisions);
    // Le titre d'une sortie redevenue privée ne se lit que sous un signalement ouvert, même pour relire un commentaire.
    const signalees = await d.signalements.sortiesSignalees([...sorties.keys()]);
    const fermees = [...sorties.values()].filter((s) => s.partage !== 'membres' && !signalees.has(s.id));
    // De même pour un commentaire suspendu : la contestation reste à traiter, sans son texte.
    const tous = [...sorties.values()].flatMap((s) => s.commentaires);
    const signales = await d.signalements.commentairesSignales(tous.map((c) => c.id));
    const suspendus = tous.filter((c) => c.suspenduLe !== null && !signales.has(c.id));
    const sources = {
      sorties,
      sociaux,
      fermees: new Set(fermees.map((s) => s.id)),
      suspendus: new Set(suspendus.map((c) => c.id)),
    };
    const auteurs = new Map((await d.usagers.parIds(decisions.map((x) => x.auteurId))).map((u) => [u.id, u]));
    const pseudoDe = (id: string) => auteurs.get(id)?.pseudo ?? 'Compte supprimé';
    return decisions.map((x) => ({
      decisionId: x.id,
      contenu: contenuDe(x, sources, 'fr', `Profil de ${pseudoDe(x.auteurId)}`),
      auteur: pseudoDe(x.auteurId),
      langueAuteur: auteurs.get(x.auteurId)?.langue ?? 'fr',
      regle: libelleRegle(x.regle, 'fr'),
      explication: x.explication,
      decideLe: x.decideLe,
      contestationTexte: x.contestationTexte,
      contesteLe: x.contesteLe ?? x.decideLe,
    }));
  });
}

/**
 * Réponse de l'équipe à une contestation ouverte. Acceptée : la décision est levée et le contenu rétabli s'il existe
 * encore ; pour un profil, ce qui a été retiré est rendu (rendreProfil). Rejetée : la décision est maintenue. L'auteur
 * lit la réponse dans Mon espace et reçoit un avis sans détail.
 *
 * Profil : après la réponse, la présentation retirée n'est plus gardée ; le pseudo retiré non plus si la décision est
 * levée. Rejetée, la décision le garde pour qu'il ne soit pas repris (lib/domain/conservation.ts).
 */
export async function repondreContestation(
  vue: Vue,
  decisionId: string,
  accepte: boolean,
  reponse: string,
  options?: OptionsStockage,
): Promise<void> {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier(`Accès réservé à l’équipe ${MARQUE}.`);
  const acteurId = vue.usagerId;
  const validation = validerReponse(reponse);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Réponse incomplète.');
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const decision = await d.decisions.parId(decisionId, { verrouiller: true });
    if (!decision) throw new ErreurMetier('Cette décision est introuvable.');
    if (decision.contestation !== 'ouverte') {
      throw new ErreurMetier('Cette contestation a déjà reçu une réponse : rouvrez la page pour voir son état.');
    }
    if (accepte && decision.cibleType === 'membre') {
      await rendreProfil(d, decision);
    } else if (accepte && estTypeSocial(decision.cibleType)) {
      if (await contenuSocial(d, decision.cibleType, decision.cibleId)) {
        await definirSocialMasque(d, decision.cibleType, decision.cibleId, false);
      }
    } else if (accepte) {
      // Une sortie rétablie revient dans les challenges de son auteur : le compte se verrouille avant sa sortie.
      if (decision.cibleType === 'sortie') await d.usagers.verrouiller(decision.auteurId, { sansCle: true });
      const s = await contenuPresent(d, decision);
      if (s && decision.cibleType === 'sortie') await masquerSortie(d, s, false, maintenant);
      if (s && decision.cibleType === 'commentaire')
        await d.sorties.definirCommentaireMasque(s.id, decision.cibleId, false);
    }
    const textesRetires: ChampsDecision =
      decision.cibleType === 'membre' ? { anciennePresentation: '', ...(accepte ? { ancienPseudo: '' } : {}) } : {};
    await d.decisions.modifier(decision.id, {
      contestation: accepte ? 'acceptee' : 'rejetee',
      reponse: validation.valeur,
      reponduLe: instant,
      ...(accepte && decision.etat === 'en-vigueur' ? { etat: 'levee' as const, leveeLe: instant } : {}),
      ...textesRetires,
    });
    await mettreEnFile(d, decision.auteurId, 'moderation', maintenant);
    await noterEvenement(
      d,
      {
        action: accepte ? 'contestation.accepter' : 'contestation.rejeter',
        acteurId,
        acteurRole: 'administrateur',
        cibleType: 'decision',
        cibleId: decision.id,
        signalementId: decision.signalementId,
      },
      maintenant,
    );
  });
}

/**
 * Signalements envoyés par cette personne, les plus récents d'abord, avec leur état, dans la langue de sa page (sans
 * valeur par défaut : un appel qui l'oublie ne compile pas).
 */
export async function signalementsDe(
  usagerId: string,
  langue: Locale,
  options?: OptionsStockage,
): Promise<SignalementPourSignaleur[]> {
  return stockageDe(options).lire(async (d) => {
    const envoyes = (await d.signalements.envoyesPar(usagerId))
      .map((g, rang) => ({ g, rang }))
      .sort((a, b) => b.g.creeLe.localeCompare(a.g.creeLe) || b.rang - a.rang)
      .map(({ g }) => g);
    const vue: SignalementPourSignaleur[] = [];
    for (const g of envoyes) {
      // Un contenu retiré puis rétabli, ou un profil dont plus aucune mesure n'est en vigueur, n'a plus de décision en
      // vigueur : la personne qui a signalé l'apprend, sans savoir quelle mesure avait été prise.
      const retraitLeve =
        g.statut === 'traite' && !g.cibleSupprimee && (await d.decisions.enVigueurSur(g.cibleType, g.cibleId)) === null;
      vue.push({
        id: g.id,
        type: textesModeration[langue].types[g.cibleType],
        motif: libelleMotif(g.motif, langue),
        creeLe: g.creeLe,
        statut: statutPourSignaleur(
          { statut: g.statut, cibleSupprimee: g.cibleSupprimee, retraitLeve, profil: g.cibleType === 'membre' },
          langue,
        ),
        fermeLe: g.fermeLe,
      });
    }
    return vue;
  });
}
