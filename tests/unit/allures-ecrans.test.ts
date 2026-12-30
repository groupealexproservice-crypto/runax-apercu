import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { formaterKm } from '@/lib/domain/formats';
import type { AlluresDuPlan, EcartEnAttente, EcartPasse } from '@/lib/domain/plans-enregistres';
import type { ReferenceDuCompte, VersionReference } from '@/lib/domain/references-allure';
import type { Locale } from '@/lib/i18n/locales';
import { textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * L'écart d'allure d'un coach, tel que l'athlète et le coach le lisent dans chaque langue : la raison, les allures avant et
 * après, ce qui empêche d'accepter, l'historique et le retour. Puis l'allure de référence : d'où elle vient, ce que le journal
 * propose, ce qui attend le coach et ce qu'il lit. Les gestes et le stockage sont vérifiés ailleurs
 * (tests/partages/ajustements-allure.ts, references-allure.ts).
 */
vi.mock('@/lib/actions/plans', () => {
  const geste = async () => ({});
  return {
    adopterMaReference: geste,
    ajouterSeance: geste,
    comparerSeance: geste,
    deciderProposition: geste,
    effacerMesReferences: geste,
    proposerEcartCoach: geste,
    repondreReference: geste,
    revenirAuxAllures: geste,
  };
});
const { FournisseurLangue } = await import('@/components/i18n/Langue');
const { DecisionAllure } = await import('@/components/entrainement/SeancesStructurees');
const { HistoriqueAllures } = await import('@/components/entrainement/HistoriqueAllures');
const { ReferenceAllure } = await import('@/components/entrainement/ReferenceAllure');
const { DemandeReference } = await import('@/components/coaching/DemandeReference');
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

const version = (champs: Partial<VersionReference> = {}): VersionReference => ({
  ...{ id: 'reference-1', version: 1, statut: 'en-vigueur', origine: 'journal', sortieId: 'sortie-1' },
  ...{ distanceM: 5000, dureeS: 1200, date: '2027-01-03' },
  // Le soir du 4 à Montréal, déjà le 5 en temps universel.
  ...{ demandeeLe: '2027-01-05T02:00:00.000Z', decideeLe: '2027-01-05T02:00:00.000Z' },
  ...champs,
});
const dix = { sortieId: 'sortie-2', titre: 'TITRE-TEST', distanceM: 10_000, dureeS: 2460, date: '2027-01-12' };
const reference = (champs: Partial<ReferenceDuCompte> = {}): ReferenceDuCompte => ({
  ...{ vu: '1.1.0', enVigueur: version(), attente: null, choix: [dix], plusRapide: null, coach: false },
  historique: [version()],
  ...champs,
});

describe('l’allure de référence, telle qu’elle se lit', () => {
  const page = (langue: Locale, champs: Partial<ReferenceDuCompte> = {}) =>
    rendre(langue, createElement(ReferenceAllure, { planId: 'plan-test', reference: reference(champs) }));
  const cinq = { fr: formaterKm(5000, 'fr'), en: formaterKm(5000, 'en') };
  const dixKm = { fr: formaterKm(10_000, 'fr'), en: formaterKm(10_000, 'en') };

  it.each([
    [
      'fr',
      `Référence en vigueur : ${cinq.fr} km en 20:00, sortie du 3 janvier 2027. Choisie le 4 janvier 2027. Ouvrir cette sortie`,
      `Votre journal contient une performance plus rapide : ${dixKm.fr} km en 41:00, le 12 janvier 2027. Rien ne change tant que vous ne l’adoptez pas.`,
      `12 janvier 2027 · TITRE-TEST · ${dixKm.fr} km en 41:00`,
      'Une référence plus rapide attend l’accord de votre coach.',
      `Demandée à votre coach le 4 janvier 2027 : ${dixKm.fr} km en 41:00, sortie du 12 janvier 2027.`,
      'Votre demande n’a pas eu de réponse avant la fin du suivi.',
    ],
    [
      'en',
      `Current reference: ${cinq.en} km in 20:00, run on January 3, 2027. Chosen on January 4, 2027. Open this session`,
      `Your log has a faster performance: ${dixKm.en} km in 41:00, on January 12, 2027. Nothing changes until you adopt it.`,
      `January 12, 2027 · TITRE-TEST · ${dixKm.en} km in 41:00`,
      'A faster reference waits for your coach’s approval.',
      `Requested from your coach on January 4, 2027: ${dixKm.en} km in 41:00, run on January 12, 2027.`,
      'Your request had no answer before the coaching ended.',
    ],
  ] as const)(
    'd’où vient celle en vigueur, ce que le journal propose et ce qui attend le coach (%s)',
    (langue, enVigueur, plusRapide, option, accord, demandee, sansReponse) => {
      const html = page(langue, { plusRapide: dix });
      for (const attendu of [enVigueur, plusRapide, option]) expect(lu(html)).toContain(attendu);
      expect(html).toContain('/mon-espace/journal/sortie-1');
      expect(html).toContain('name="vu" value="1.1.0"');
      expect(html).toContain('value="sortie:sortie-2"');
      // Sans suivi, personne d'autre ne décide ; avec un coach, la page dit d'avance ce qu'il lira.
      expect(lu(html)).not.toContain(accord);
      expect(lu(page(langue, { coach: true }))).toContain(accord);
      const attente = { ...version({ ...dix, id: 'reference-2', statut: 'a-valider' }), suiviTermine: false };
      const enAttente = lu(page(langue, { attente, plusRapide: dix }));
      expect(enAttente).toContain(demandee);
      expect(enAttente).not.toContain(plusRapide);
      expect(enAttente).not.toContain(sansReponse);
      expect(lu(page(langue, { attente: { ...attente, suiviTermine: true } }))).toContain(sansReponse);
      if (langue === 'en') verifierAnglais(html);
    },
  );

  it.each([
    [
      'fr',
      'Aucune référence choisie : aucune allure n’est calculée.',
      'Aucune sortie d’au moins 1 km dans votre journal.',
    ],
    ['en', 'No reference chosen: no pace is calculated.', 'No run of at least 1 km in your log.'],
  ] as const)('sans référence choisie, rien n’est calculé et la page le dit (%s)', (langue, aChoisir, journalVide) => {
    const rien = { enVigueur: null, historique: [] };
    expect(lu(page(langue, rien))).toContain(aChoisir);
    const vide = page(langue, { ...rien, choix: [] });
    expect(lu(vide)).toContain(journalVide);
    expect(vide).not.toContain('<form');
  });

  it.each([
    [
      'fr',
      `Version 1, remplacée : ${dixKm.fr} km en 41:00, sortie du 12 janvier 2027.`,
      'Reprendre la version 1',
      'Cette sortie n’est plus dans votre journal.',
      'Effacer définitivement',
    ],
    [
      'en',
      `Version 1, replaced: ${dixKm.en} km in 41:00, run on January 12, 2027.`,
      'Go back to version 1',
      'This session is no longer in your log.',
      'Erase permanently',
    ],
  ] as const)(
    'l’historique ramène à une version d’avant et s’efface (%s)',
    (langue, ligne, reprendre, effacee, effacer) => {
      const enVigueur = version({ id: 'reference-2', version: 2, sortieId: null });
      const passee = version({ ...dix, id: 'reference-1', statut: 'remplacee' });
      const html = page(langue, { vu: '2.2.0', enVigueur, historique: [enVigueur, passee] });
      for (const attendu of [ligne, reprendre, effacee, effacer]) expect(lu(html)).toContain(attendu);
      expect(html).toContain('value="version:reference-1"');
      // Celle en vigueur ne se reprend pas.
      expect(html).not.toContain('value="version:reference-2"');
    },
  );

  it.each([
    [
      'fr',
      `L’athlète demande une référence plus rapide : ${dixKm.fr} km en 41:00, sortie du 12 janvier 2027.`,
      `Référence en vigueur : ${cinq.fr} km en 20:00, sortie du 3 janvier 2027.`,
      'Accepter cette référence',
      'Garder la référence en vigueur',
    ],
    [
      'en',
      `The athlete asks for a faster reference: ${dixKm.en} km in 41:00, run on January 12, 2027.`,
      `Current reference: ${cinq.en} km in 20:00, run on January 3, 2027.`,
      'Accept this reference',
      'Keep the current reference',
    ],
  ] as const)('le coach lit la performance demandée et celle en vigueur, puis répond (%s)', (langue, ...attendus) => {
    const demande = { id: 'reference-2', demandee: version(dix), enVigueur: version() };
    const html = rendre(langue, createElement(DemandeReference, { affectationId: 'suivi-test', demande }));
    for (const attendu of attendus) expect(lu(html)).toContain(attendu);
    expect(html).toContain('name="referenceId" value="reference-2"');
    // Le titre d'une sortie n'est jamais montré au coach ici.
    expect(html).not.toContain('TITRE-TEST');
    expect(rendre(langue, createElement(DemandeReference, { affectationId: 'suivi-test', demande: null }))).toBe('');
    if (langue === 'en') verifierAnglais(html);
  });
});
