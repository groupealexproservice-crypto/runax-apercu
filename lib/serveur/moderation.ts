/**
 * Modération motivée (conformité, C2), côté serveur : l'exposé des motifs que lit l'auteur d'un contenu retiré, sa
 * contestation, la réponse de l'équipe et l'état des signalements pour la personne qui les a envoyés. La décision de
 * retrait elle-même est prise dans traiterSignalement (communaute.ts).
 *
 * Confidentialité :
 * - l'auteur ne voit jamais qui a signalé, ni quelle personne de l'équipe a décidé ;
 * - la personne qui a signalé voit l'état de son signalement, jamais l'exposé des motifs adressé à l'auteur ;
 * - le journal d'audit garde qui a agi et sur quoi, par identifiant, sans aucun texte saisi.
 */

import type { Vue } from '@/lib/domain/communaute';
import { libelleMotif } from '@/lib/domain/communaute';
import {
  descriptionRegle,
  finDelaiContestation,
  libelleRegle,
  peutContester,
  statutPourSignaleur,
  validerContestation,
  validerReponse,
  type EtatDecision,
  type StatutContestation,
  type TypeCibleDecision,
} from '@/lib/domain/moderation';
import { noterEvenement } from './audit';
import { maintenantDe, pseudosDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { DecisionStockee, SortieStockee } from './modele';
import { mettreEnFile } from './securite-compte';

export interface ContenuDecision {
  type: TypeCibleDecision;
  /** Faux si le contenu a été supprimé depuis la décision. */
  disponible: boolean;
  titre: string;
  /** Texte du commentaire, quand la décision vise un commentaire encore présent. */
  extrait: string | null;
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

const TYPES_SIGNALES = { sortie: 'Une sortie', commentaire: 'Un commentaire', membre: 'Un profil' } as const;

function contenuDe(
  decision: DecisionStockee,
  sorties: Map<string, SortieStockee>,
  avecTexte: boolean,
): ContenuDecision {
  const s = sorties.get(decision.sortieId);
  if (decision.cibleType === 'sortie') {
    return s
      ? { type: 'sortie', disponible: true, titre: s.titre, extrait: null }
      : { type: 'sortie', disponible: false, titre: 'Sortie supprimée depuis la décision', extrait: null };
  }
  const c = s?.commentaires.find((x) => x.id === decision.cibleId);
  if (!s || !c) {
    return { type: 'commentaire', disponible: false, titre: 'Commentaire supprimé depuis la décision', extrait: null };
  }
  return {
    type: 'commentaire',
    disponible: true,
    titre: `Commentaire sur « ${s.titre} »`,
    extrait: avecTexte ? c.texte : null,
  };
}

async function sortiesDe(d: Depots, decisions: readonly DecisionStockee[]): Promise<Map<string, SortieStockee>> {
  return new Map((await d.sorties.parIds(decisions.map((x) => x.sortieId))).map((s) => [s.id, s]));
}

/** Décisions qui visent les contenus de cette personne, les plus récentes d'abord. */
export async function decisionsPourAuteur(usagerId: string, options?: OptionsStockage): Promise<DecisionPourAuteur[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const decisions = await d.decisions.deAuteur(usagerId);
    const sorties = await sortiesDe(d, decisions);
    return decisions
      .map((x, rang) => ({ x, rang }))
      .sort((a, b) => b.x.decideLe.localeCompare(a.x.decideLe) || b.rang - a.rang)
      .map(({ x }) => {
        const contenu = contenuDe(x, sorties, true);
        return {
          id: x.id,
          contenu,
          lienSortie: x.cibleType === 'sortie' && contenu.disponible ? `/mon-espace/sorties/${x.cibleId}` : null,
          regle: libelleRegle(x.regle),
          regleDescription: descriptionRegle(x.regle),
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

/** Contenu encore présent : la sortie, ou le commentaire dans sa sortie. */
async function contenuPresent(d: Depots, decision: DecisionStockee): Promise<SortieStockee | null> {
  const s = await d.sorties.parId(decision.sortieId, { verrouiller: true });
  if (!s) return null;
  if (decision.cibleType === 'commentaire' && !s.commentaires.some((c) => c.id === decision.cibleId)) return null;
  return s;
}

/**
 * Contestation par l'auteur : une seule fois par décision, tant qu'elle est en vigueur, dans le délai, et si le contenu
 * existe encore. L'équipe la reçoit dans Administration › Contestations.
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
    if (!decision || decision.auteurId !== usagerId) throw new ErreurMetier('Cette décision est introuvable.');
    if (decision.contestation !== 'aucune') throw new ErreurMetier('Vous avez déjà contesté cette décision.');
    if (decision.etat !== 'en-vigueur')
      throw new ErreurMetier('Cette décision est déjà levée : le contenu est rétabli.');
    if (!peutContester(decision, maintenant)) {
      throw new ErreurMetier('Le délai pour contester cette décision est passé.');
    }
    if (!(await contenuPresent(d, decision))) {
      throw new ErreurMetier('Ce contenu n’existe plus : il n’y a rien à rétablir.');
    }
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

/** Contestations à examiner, les plus anciennes d'abord. Réservé à l'équipe RUNAX. */
export async function contestationsPourEquipe(vue: Vue, options?: OptionsStockage): Promise<ContestationPourEquipe[]> {
  if (!vue.estAdmin) throw new ErreurMetier('Accès réservé à l’équipe RUNAX.');
  return stockageDe(options).lire(async (d) => {
    const decisions = await d.decisions.contestationsOuvertes();
    const sorties = await sortiesDe(d, decisions);
    const pseudoDe = await pseudosDe(
      d,
      decisions.map((x) => x.auteurId),
      'Compte supprimé',
    );
    return decisions.map((x) => ({
      decisionId: x.id,
      contenu: contenuDe(x, sorties, true),
      auteur: pseudoDe(x.auteurId),
      regle: libelleRegle(x.regle),
      explication: x.explication,
      decideLe: x.decideLe,
      contestationTexte: x.contestationTexte,
      contesteLe: x.contesteLe ?? x.decideLe,
    }));
  });
}

/**
 * Réponse de l'équipe à une contestation ouverte. Acceptée : la décision est levée et le contenu rétabli s'il existe
 * encore. Rejetée : la décision est maintenue. L'auteur lit la réponse dans Mon espace et reçoit un avis sans détail.
 */
export async function repondreContestation(
  vue: Vue,
  decisionId: string,
  accepte: boolean,
  reponse: string,
  options?: OptionsStockage,
): Promise<void> {
  if (!vue.estAdmin || vue.usagerId === null) throw new ErreurMetier('Accès réservé à l’équipe RUNAX.');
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
    if (accepte) {
      const s = await contenuPresent(d, decision);
      if (s && decision.cibleType === 'sortie') await d.sorties.definirMasquee(s.id, false);
      if (s && decision.cibleType === 'commentaire')
        await d.sorties.definirCommentaireMasque(s.id, decision.cibleId, false);
    }
    await d.decisions.modifier(decision.id, {
      contestation: accepte ? 'acceptee' : 'rejetee',
      reponse: validation.valeur,
      reponduLe: instant,
      ...(accepte && decision.etat === 'en-vigueur' ? { etat: 'levee' as const, leveeLe: instant } : {}),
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

/** Signalements envoyés par cette personne, les plus récents d'abord, avec leur état. */
export async function signalementsDe(usagerId: string, options?: OptionsStockage): Promise<SignalementPourSignaleur[]> {
  return stockageDe(options).lire(async (d) => {
    const envoyes = (await d.signalements.envoyesPar(usagerId))
      .map((g, rang) => ({ g, rang }))
      .sort((a, b) => b.g.creeLe.localeCompare(a.g.creeLe) || b.rang - a.rang)
      .map(({ g }) => g);
    const vue: SignalementPourSignaleur[] = [];
    for (const g of envoyes) {
      // Un contenu retiré puis rétabli n'a plus de décision en vigueur : la personne qui a signalé l'apprend.
      const retraitLeve =
        g.statut === 'traite' &&
        g.cibleType !== 'membre' &&
        !g.cibleSupprimee &&
        (await d.decisions.enVigueurSur(g.cibleType, g.cibleId)) === null;
      vue.push({
        id: g.id,
        type: TYPES_SIGNALES[g.cibleType],
        motif: libelleMotif(g.motif),
        creeLe: g.creeLe,
        statut: statutPourSignaleur(g.statut, g.cibleSupprimee, retraitLeve),
        fermeLe: g.fermeLe,
      });
    }
    return vue;
  });
}
