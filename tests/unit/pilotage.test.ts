import { describe, expect, it } from 'vitest';
import { signauxDeSuivi, statutInitial, syntheseHebdo, type SeancePilotage } from '@/lib/domain/pilotage';
import { assainirHtml, rendreMarkdown } from '@/lib/domain/markdown';
import { acwrDe, monotonieDe } from '@/lib/domain/fenetres';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import type { Stockage } from '@/lib/serveur/depots';
import {
  donneesVides,
  type AffectationStockee,
  type AlerteSuiviStockee,
  type SortieStockee,
  type UsagerStocke,
} from '@/lib/serveur/modele';
import { actualiserCompte, alertesDesAthletes, deciderAlerte } from '@/lib/serveur/pilotage';
import { COURUE, SAISIE_MAIN } from '../partages/stockages';

const JOUR = '2026-12-18';

function seance(partiel: Partial<SeancePilotage> & Pick<SeancePilotage, 'date'>): SeancePilotage {
  return { rpe: 5, dureeS: 1800, ressenti: '', notes: '', doublonDe: null, ...partiel };
}

describe('synthèse hebdo', () => {
  it('reste insuffisante sous deux efforts notés, sans charge inventée', () => {
    const une = syntheseHebdo([seance({ date: JOUR, rpe: 6 })], JOUR);
    expect(une.suffisant).toBe(false);
    expect(une.charge).toBeNull();
    expect(une.seancesRpe).toBe(1);
  });

  it('additionne seulement les séances avec un effort', () => {
    const deux = syntheseHebdo(
      [seance({ date: JOUR, rpe: 6, dureeS: 1800 }), seance({ date: '2026-12-17', rpe: 4, dureeS: 1800 })],
      JOUR,
    );
    expect(deux.suffisant).toBe(true);
    expect(deux.charge).toBe(6 * 30 + 4 * 30);
  });
});

describe('signaux de suivi', () => {
  it('signale trois jours de suite à effort 7, le silence d’un programme publié, et une douleur', () => {
    const signaux = signauxDeSuivi(
      [
        seance({ date: '2026-12-16', rpe: 7 }),
        seance({ date: '2026-12-17', rpe: 8 }),
        seance({ date: JOUR, rpe: 7, ressenti: 'Douleur au mollet' }),
      ],
      JOUR,
      true,
    );
    expect(signaux.map((s) => s.code)).toEqual(expect.arrayContaining(['rpe-consecutif', 'mots-cles']));
    expect(signaux.find((s) => s.code === 'mots-cles')?.immediat).toBe(true);
    // À valider par le coach seulement si un coach suit la personne, même pour une alerte urgente (migration 0019).
    expect(statutInitial(true)).toBe('a_valider_coach');
    expect(statutInitial(false)).toBe('detectee');
  });

  it('signale l’absence de séance quand un programme est publié', () => {
    const signaux = signauxDeSuivi([], JOUR, true);
    expect(signaux.map((s) => s.code)).toContain('silence');
  });

  it('signale une charge au-dessus de 1,30 fois la semaine précédente', () => {
    const signaux = signauxDeSuivi(
      [
        seance({ date: '2026-12-10', rpe: 4, dureeS: 1800 }),
        seance({ date: '2026-12-09', rpe: 4, dureeS: 1800 }),
        seance({ date: '2026-12-17', rpe: 8, dureeS: 3600 }),
        seance({ date: JOUR, rpe: 8, dureeS: 3600 }),
      ],
      JOUR,
      false,
    );
    expect(signaux.map((s) => s.code)).toContain('charge-hausse');
  });
});

function stockageMemoire(): { stockage: Stockage; donnees: ReturnType<typeof donneesVides> } {
  const donnees = donneesVides();
  return {
    donnees,
    stockage: {
      type: 'json',
      lire: (action) => action(depotsSurDonnees(donnees)),
      transaction: (action) => action(depotsSurDonnees(donnees)),
      fermer: async () => {},
    },
  };
}

function compte(id: string): UsagerStocke {
  return {
    id,
    pseudo: id,
    pseudoNormalise: id,
    courriel: `${id}@example.test`,
    motDePasse: 'x',
    profilPublic: false,
    biographie: '',
    creeLe: '2026-12-01T00:00:00.000Z',
    politiqueVersion: '1',
    consentementLe: '2026-12-01T00:00:00.000Z',
    courrielVerifieLe: '2026-12-01T00:00:00.000Z',
    langue: 'fr',
    pays: 'CA-QC',
    ageMinimum: 14,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  };
}

function sortie(id: string, date: string, rpe: number): SortieStockee {
  return {
    id,
    auteurId: 'athlete',
    date,
    type: 'route',
    ...SAISIE_MAIN,
    titre: id,
    distanceM: 5000,
    dureeS: 1800,
    deniveleM: null,
    notes: '',
    fcMoyenne: null,
    fcMax: null,
    ressenti: '',
    rpe,
    origine: 'saisie',
    partage: 'prive',
    partageLe: null,
    bravos: [],
    commentaires: [],
    masquee: false,
    creeLe: `${date}T12:00:00.000Z`,
    modifieLe: `${date}T12:00:00.000Z`,
  };
}

function affectation(
  id: string,
  coachId: string,
  athleteId: string,
  statut: AffectationStockee['statut'],
): AffectationStockee {
  const date = '2026-12-01T00:00:00.000Z';
  return {
    id,
    coachId,
    athleteId,
    statut,
    proposeeLe: date,
    proposeeParId: coachId,
    repondueLe: date,
    termineeLe: statut === 'terminee' ? date : null,
  };
}

function alerte(id: string, athleteId: string, statut: AlerteSuiviStockee['statut']): AlerteSuiviStockee {
  return {
    id,
    athleteId,
    code: 'rpe-eleve',
    statut,
    fenetreFin: '2026-12-18',
    detail: '2 séances à effort ressenti 8 ou plus sur 7 jours.',
    detecteeLe: '2026-12-18T15:00:00.000Z',
    decideeLe: null,
    motifDecision: null,
  };
}

describe('écriture du pilotage', () => {
  it('garde une seule alerte ouverte quand la même condition continue le lendemain', async () => {
    const { stockage } = stockageMemoire();
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(compte('athlete'));
      await d.sorties.inserer(sortie('s1', '2026-12-17', 9));
      await d.sorties.inserer(sortie('s2', '2026-12-18', 8));
      await actualiserCompte(d, 'athlete', '2026-12-18', '2026-12-18T15:00:00.000Z');
      await actualiserCompte(d, 'athlete', '2026-12-19', '2026-12-19T15:00:00.000Z');
      const ouvertes = (await d.alertesSuivi.deAthlete('athlete')).filter((alerte) => alerte.code === 'rpe-eleve');
      expect(ouvertes).toHaveLength(1);
      expect(ouvertes[0]?.statut).toBe('detectee');
    });
  });

  it('compte le jour du rappel à Montréal, pas la date UTC', async () => {
    const { stockage } = stockageMemoire();
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(compte('athlete'));
      await d.preferencesRappels.enregistrer({
        usagerId: 'athlete',
        actif: true,
        delaiJours: 1,
        misAJourLe: '2026-12-18T12:00:00.000Z',
      });
      await d.rappelsEnvoyes.inserer({
        id: 'r1',
        usagerId: 'athlete',
        creeLe: '2026-12-19T04:30:00.000Z',
        luLe: null,
        motif: 'Aucune séance notée depuis 1 jours.',
      });
      await actualiserCompte(d, 'athlete', '2026-12-19', '2026-12-19T16:00:00.000Z');
      expect(await d.rappelsEnvoyes.deUsager('athlete')).toHaveLength(2);
    });
  });

  it('enregistre une charge nulle quand la semaine est insuffisante, sans écrire 0', async () => {
    const { stockage } = stockageMemoire();
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(compte('athlete'));
      await d.sorties.inserer(sortie('s1', '2026-12-18', 6));
      await actualiserCompte(d, 'athlete', '2026-12-18', '2026-12-18T15:00:00.000Z');
      expect(await d.synthesesHebdo.de('athlete', '2026-12-18')).toMatchObject({
        seancesRpe: 1,
        charge: null,
        suffisant: false,
      });
      await d.sorties.inserer(sortie('s2', '2026-12-17', 4));
      await actualiserCompte(d, 'athlete', '2026-12-18', '2026-12-18T16:00:00.000Z');
      expect(await d.synthesesHebdo.de('athlete', '2026-12-18')).toMatchObject({
        seancesRpe: 2,
        charge: 6 * 30 + 4 * 30,
        suffisant: true,
      });
    });
  });

  it('refuse une seconde décision et n’écrit qu’un message', async () => {
    const { stockage } = stockageMemoire();
    const options = { stockage, maintenant: new Date('2026-12-18T15:00:00.000Z') };
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(compte('athlete'));
      await d.usagers.inserer(compte('coach'));
      await d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-12-18T15:00:00.000Z', accordeParId: 'coach' });
      await d.affectations.inserer(affectation('aff-1', 'coach', 'athlete', 'active'));
      await d.alertesSuivi.inserer({ ...alerte('alerte-1', 'athlete', 'a_valider_coach'), affectationId: 'aff-1' });
    });
    await deciderAlerte('coach', 'alerte-1', 'validee_envoyee', '', options);
    await expect(deciderAlerte('coach', 'alerte-1', 'ignoree', 'Hors sujet', options)).rejects.toThrow(/déjà décidée/);
    const messages = await stockage.lire((d) => d.messagesCoach.duFil('athlete', 'coach'));
    expect(messages).toHaveLength(1);
  });

  it('le coach lit les alertes ouvertes de ses suivis actifs, jamais celles d’un suivi terminé ou d’un autre coach', async () => {
    const { stockage } = stockageMemoire();
    await stockage.transaction(async (d) => {
      for (const id of ['coach', 'coach-2', 'athlete', 'athlete-2', 'athlete-3']) await d.usagers.inserer(compte(id));
      await d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-12-18T15:00:00.000Z', accordeParId: 'coach' });
      await d.affectations.inserer(affectation('aff-1', 'coach', 'athlete', 'active'));
      await d.affectations.inserer(affectation('aff-2', 'coach', 'athlete-2', 'terminee'));
      await d.affectations.inserer(affectation('aff-3', 'coach-2', 'athlete-3', 'active'));
      await d.alertesSuivi.inserer({ ...alerte('ignoree', 'athlete', 'ignoree'), affectationId: 'aff-1' });
      await d.alertesSuivi.inserer({ ...alerte('ouverte', 'athlete', 'a_valider_coach'), affectationId: 'aff-1' });
      await d.alertesSuivi.inserer({
        ...alerte('suivi-termine', 'athlete-2', 'a_valider_coach'),
        affectationId: 'aff-2',
      });
      await d.alertesSuivi.inserer({
        ...alerte('autre-coach', 'athlete-3', 'a_valider_coach'),
        affectationId: 'aff-3',
      });
    });
    const alertes = await alertesDesAthletes('coach', { stockage });
    expect([...alertes].map(([suivi, liste]) => [suivi, liste.map((a) => a.id)])).toEqual([['aff-1', ['ouverte']]]);
  });

  it('une décision rend le suivi concerné ; sans motif connu ou par un autre coach, elle est refusée', async () => {
    const { stockage } = stockageMemoire();
    const options = { stockage, maintenant: new Date('2026-12-18T15:00:00.000Z') };
    await stockage.transaction(async (d) => {
      for (const id of ['coach', 'coach-2', 'athlete']) await d.usagers.inserer(compte(id));
      await d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-12-18T15:00:00.000Z', accordeParId: 'coach' });
      await d.affectations.inserer(affectation('aff-1', 'coach', 'athlete', 'active'));
      await d.alertesSuivi.inserer({ ...alerte('alerte-1', 'athlete', 'a_valider_coach'), affectationId: 'aff-1' });
    });
    for (const [coachId, alerteId, decision, note, refus] of [
      ['coach-2', 'alerte-1', 'validee', '', 'Ce suivi ne vous est pas ouvert.'],
      ['coach', 'inconnue', 'validee', '', 'Cette alerte est introuvable.'],
      ['coach', 'alerte-1', 'ignoree', '  ', 'Choisissez un motif pour ignorer cette alerte.'],
      ['coach', 'alerte-1', 'ignoree', 'Autre raison', 'Motif inconnu.'],
    ] as const) {
      await expect(deciderAlerte(coachId, alerteId, decision, note, options), refus).rejects.toThrow(refus);
    }
    expect(await deciderAlerte('coach', 'alerte-1', 'ignoree', 'Hors sujet', options)).toEqual({
      affectationId: 'aff-1',
      athleteId: 'athlete',
    });
    // Ignorer garde le motif et n'écrit rien à l'athlète.
    const decidee = await stockage.lire((d) => d.alertesSuivi.de('alerte-1'));
    expect(decidee).toMatchObject({ statut: 'ignoree', motifDecision: 'Hors sujet' });
    expect(await stockage.lire((d) => d.messagesCoach.duFil('athlete', 'coach'))).toEqual([]);
  });
});

describe('markdown assaini', () => {
  it('garde la mise en forme et retire un script', () => {
    const html = rendreMarkdown('**fort**\n\n<script>alert(1)</script>');
    expect(html).toContain('<strong>fort</strong>');
    expect(html).not.toContain('<script');
    expect(html).not.toContain('alert(1)');
  });

  it('n’ouvre pas une adresse javascript', () => {
    const html = rendreMarkdown('[x](javascript:alert(1))');
    expect(html).not.toContain('javascript');
    expect(html).not.toContain('<a');
    expect(html).not.toContain('</a');
  });

  it('échappe une balise incomplète et retire un gestionnaire d’événement', () => {
    expect(assainirHtml('<p onclick=alert(1')).toBe('&lt;p onclick=alert(1');
    expect(assainirHtml('<details open ontoggle=alert(1)')).toBe('&lt;details open ontoggle=alert(1)');
    expect(assainirHtml('<p onclick="alert(1)">Séance</p>')).toBe('<p>Séance</p>');
    expect(assainirHtml('<!-- <img src=x onerror=alert(1)> -->')).toBe('');
    expect(rendreMarkdown('**fort**')).toContain('<strong>fort</strong>');
  });

  it('garde une comparaison et n’encode un lien qu’une fois', () => {
    expect(assainirHtml('< 5 km et <strong>fort</strong>')).toBe('&lt; 5 km et <strong>fort</strong>');
    expect(assainirHtml('<a href="/mon-espace?a=1&amp;b=2">x</a>')).toBe('<a href="/mon-espace?a=1&amp;b=2">x</a>');
    expect(assainirHtml('<a href="&#106;avascript:alert(1)">x</a>')).not.toContain('<a');
    expect(assainirHtml('<a href="&#47;&#47;evil.test">x</a>')).not.toContain('<a');
    expect(assainirHtml('<a href="javascript&colon;alert(1)">x</a>')).not.toContain('<a');
  });
});

describe('lectures de charge', () => {
  it('refuse la monotonie sous 3 jours et le rapport avant 28 jours', () => {
    const seances = [{ ...COURUE, date: JOUR, distanceM: 5000, dureeS: 1800, rpe: 5 }];
    expect(monotonieDe(seances, JOUR).ok).toBe(false);
    expect(acwrDe(seances, JOUR).ok).toBe(false);
    expect(acwrDe(seances, JOUR).message).toMatch(/28 jours/);
  });

  it('ne calcule pas la monotonie si une séance n’a pas d’effort ressenti', () => {
    const seances = [
      { ...COURUE, date: '2026-12-16', distanceM: 5000, dureeS: 1800, rpe: 5 },
      { ...COURUE, date: '2026-12-17', distanceM: 5000, dureeS: 1800, rpe: 6 },
      { ...COURUE, date: '2026-12-18', distanceM: 5000, dureeS: 1800, rpe: 4 },
      { ...COURUE, date: JOUR, distanceM: 5000, dureeS: 1800, rpe: null },
    ];
    const lecture = monotonieDe(seances, JOUR);
    expect(lecture.ok).toBe(false);
    expect(lecture.code).toBe('donnees-incompletes');
    expect(lecture.monotonie).toBeNull();
  });
});
