import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import type { AlluresDuPlan, EcartEnAttente, EcartPasse } from '@/lib/domain/plans-enregistres';
import type { Locale } from '@/lib/i18n/locales';
import { textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * L'écart d'allure d'un coach, tel que l'athlète et le coach le lisent dans chaque langue : la raison, les allures avant et
 * après, ce qui empêche d'accepter, l'historique et le retour. Les gestes et le stockage sont vérifiés ailleurs
 * (tests/partages/ajustements-allure.ts).
 */
vi.mock('@/lib/actions/plans', () => {
  const geste = async () => ({});
  return {
    ajouterSeance: geste,
    comparerSeance: geste,
    deciderProposition: geste,
    proposerEcartCoach: geste,
    revenirAuxAllures: geste,
  };
});
const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { DecisionAllure } = await import('@/components/entrainement/SeancesStructurees');
const { HistoriqueAllures } = await import('@/components/entrainement/HistoriqueAllures');
const { PropositionAllure } = await import('@/components/coaching/PropositionAllure');

const rendre = (langue: Locale, contenu: ReactNode) =>
  renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu));
/** Le texte lu, sans balise, une espace insécable comptant pour une espace. */
const lu = (html: string) => textes(html).join(' ').replace(/\s+/g, ' ');

const seances = [{ index: 1, localDay: '2027-01-20', avant: [300, 300], apres: [292.5, 292.5] }];
const attente: EcartEnAttente = {
  ...{ deltaSecKm: -7.5, raison: 'RAISON-TEST', coachPseudo: 'test-coach' },
  ...{ creeLe: '2027-01-12T15:00:00.000Z', seances, empechement: null },
};
const passe: EcartPasse = {
  ...{ id: 'ecart-1', statut: 'acceptee', deltaSecKm: 5, raison: 'RAISON-PASSEE', coachPseudo: null },
  ...{ proposeeLe: '2027-01-04T15:00:00.000Z', decideeLe: '2027-01-06T02:00:00.000Z', versionApres: 4, seances },
  ...{ annuleeLe: null, versionRetour: null, retour: 'possible' },
};
const allures = (champs: Partial<AlluresDuPlan>): AlluresDuPlan => ({
  ...{ planId: 'plan-test', vu: '4.ecart-2', proposition: null, historique: [] },
  ...champs,
});

describe('l’écart d’allure, tel qu’il se lit', () => {
  it.each([
    [
      'fr',
      'Votre coach propose d’accélérer de 7,5 s par kilomètre les séances prévues après aujourd’hui.',
      'Raison donnée par test-coach : RAISON-TEST',
      '20 janvier 2027 : de 5:00 /km à 4:53 /km',
      ['Accepter l’écart', 'Refuser l’écart'],
      'Une alerte de suivi attend la décision de votre coach.',
    ],
    [
      'en',
      'Your coach suggests speeding up by 7.5 s per kilometre in the sessions planned after today.',
      'Reason given by test-coach: RAISON-TEST',
      'January 20, 2027: from 5:00 /km to 4:53 /km',
      ['Accept the change', 'Decline the change'],
      'A coaching alert is waiting for your coach’s decision.',
    ],
  ] as const)(
    'l’athlète lit la raison et les allures avant de décider (%s)',
    (langue, ecart, raison, seance, [accepter, refuser], alerte) => {
      const html = rendre(langue, createElement(DecisionAllure, { allures: allures({ proposition: attente }) }));
      const texte = lu(html);
      for (const attendu of [ecart, raison, seance, accepter, refuser]) expect(texte).toContain(attendu);
      // Ce que la page montrait part avec la décision.
      expect(html).toContain('name="vu" value="4.ecart-2"');
      // Un empêchement se lit à la place du bouton ; refuser reste offert.
      const proposition = { ...attente, empechement: 'alertAthlete' as const };
      const attendre = lu(rendre(langue, createElement(DecisionAllure, { allures: allures({ proposition }) })));
      expect(attendre).toContain(alerte);
      expect(attendre).not.toContain(accepter);
      expect(attendre).toContain(refuser);
      if (langue === 'en') verifierAnglais(html);
    },
  );

  it.each([
    [
      'fr',
      ['Accepté le 5 janvier 2027 · 5 s de plus par kilomètre', 'Raison donnée par votre coach : RAISON-PASSEE'],
      ['Plan en version 4.', 'Retour aux allures d’avant le 8 janvier 2027 : plan en version 5.'],
      'Remettre les allures d’avant',
      'Aucune séance à venir ne porte encore les allures de cet écart.',
    ],
    [
      'en',
      ['Accepted on January 5, 2027 · 5 s more per kilometre', 'Reason given by your coach: RAISON-PASSEE'],
      ['Plan at version 4.', 'Back to the previous paces on January 8, 2027: plan at version 5.'],
      'Restore the previous paces',
      'No upcoming session still has the paces of this change.',
    ],
  ] as const)(
    'l’historique dit ce qui a changé, et le retour reste offert (%s)',
    (langue, ecart, versions, bouton, rien) => {
      const html = rendre(langue, createElement(HistoriqueAllures, { allures: allures({ historique: [passe] }) }));
      for (const attendu of [...ecart, versions[0], bouton]) expect(lu(html)).toContain(attendu);
      expect(html).toContain('name="ajustementId" value="ecart-1"');
      const annule = { ...passe, annuleeLe: '2027-01-08T15:00:00.000Z', versionRetour: 5, retour: null };
      const apres = lu(
        rendre(langue, createElement(HistoriqueAllures, { allures: allures({ historique: [annule] }) })),
      );
      expect(apres).toContain(versions[1]);
      expect(apres).not.toContain(bouton);
      const vide = { ...passe, retour: 'undoNone' as const };
      const sansRetour = lu(
        rendre(langue, createElement(HistoriqueAllures, { allures: allures({ historique: [vide] }) })),
      );
      expect(sansRetour).toContain(rien);
      expect(sansRetour).not.toContain(bouton);
      expect(lu(rendre(langue, createElement(HistoriqueAllures, { allures: allures({}) })))).toBe('');
      if (langue === 'en') verifierAnglais(html);
    },
  );

  it.each([
    [
      'fr',
      ['Raison de l’écart', 'L’athlète la lit avant de décider. Au plus 300 caractères.'],
      'Une nouvelle proposition remplace celle qui attend sur le même plan.',
      'PLAN-A · 5 s de plus par kilomètre · Refusé le 5 janvier 2027. Raison : RAISON-PASSEE',
    ],
    [
      'en',
      ['Reason for the change', 'The athlete reads it before deciding. At most 300 characters.'],
      'A new suggestion replaces the one waiting on the same plan.',
      'PLAN-A · 5 s more per kilometre · Declined on January 5, 2027. Reason: RAISON-PASSEE',
    ],
  ] as const)('le coach écrit sa raison et relit la réponse (%s)', (langue, champ, remplace, reponse) => {
    const { id, deltaSecKm, raison, proposeeLe, decideeLe, annuleeLe } = passe;
    const ecarts = [{ ...{ id, deltaSecKm, raison, proposeeLe, decideeLe, annuleeLe }, statut: 'refusee' as const }];
    const plan = { id: 'plan-a', titre: 'PLAN-A', seances: 2, proposition: true, vu: '4.ecart-2', ecarts };
    const html = rendre(langue, createElement(PropositionAllure, { affectationId: 'affectation-test', plans: [plan] }));
    for (const attendu of [...champ, remplace, reponse]) expect(lu(html)).toContain(attendu);
    expect(html).toContain('name="vu:plan-a" value="4.ecart-2"');
    const sans = { ...plan, proposition: false, ecarts: [] };
    const libre = rendre(
      langue,
      createElement(PropositionAllure, { affectationId: 'affectation-test', plans: [sans] }),
    );
    expect(lu(libre)).not.toContain(remplace);
    if (langue === 'en') verifierAnglais(html);
  });
});
