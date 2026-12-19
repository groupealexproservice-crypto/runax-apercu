import { describe, expect, it } from 'vitest';
import { signauxDeSuivi, statutInitial, syntheseHebdo, type SeancePilotage } from '@/lib/domain/pilotage';
import { assainirHtml, rendreMarkdown } from '@/lib/domain/markdown';
import { acwrDe, monotonieDe } from '@/lib/domain/fenetres';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import type { Stockage } from '@/lib/serveur/depots';
import { donneesVides, type SortieStockee, type UsagerStocke } from '@/lib/serveur/modele';
import { actualiserCompte, deciderAlerte } from '@/lib/serveur/pilotage';

const JOUR = '2026-12-18';

function seance(partiel: Partial<SeancePilotage> & Pick<SeancePilotage, 'date'>): SeancePilotage {
  return { rpe: 5, dureeS: 1800, ressenti: '', notes: '', ...partiel };
}

describe('synthèse hebdo', () => {
  it('reste insuffisante sous deux efforts notés, sans charge inventée', () => {
    const une = syntheseHebdo([seance({ date: JOUR, rpe: 6 })], JOUR);
    expect(une.suffisant).toBe(false);
    expect(une.charge).toBe(0);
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
    expect(statutInitial(true, false)).toBe('a_valider_coach');
    expect(statutInitial(false, false)).toBe('detectee');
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

  it('refuse une seconde décision et n’écrit qu’un message', async () => {
    const { stockage } = stockageMemoire();
    const options = { stockage, maintenant: new Date('2026-12-18T15:00:00.000Z') };
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(compte('athlete'));
      await d.usagers.inserer(compte('coach'));
      await d.affectations.inserer({
        id: 'aff-1',
        coachId: 'coach',
        athleteId: 'athlete',
        statut: 'active',
        proposeeLe: '2026-12-01T00:00:00.000Z',
        proposeeParId: 'coach',
        repondueLe: '2026-12-01T00:00:00.000Z',
        termineeLe: null,
      });
      await d.alertesSuivi.inserer({
        id: 'alerte-1',
        athleteId: 'athlete',
        code: 'rpe-eleve',
        statut: 'a_valider_coach',
        fenetreFin: '2026-12-18',
        detail: '2 séances à effort ressenti 8 ou plus sur 7 jours.',
        detecteeLe: '2026-12-18T15:00:00.000Z',
        decideeLe: null,
        motifDecision: null,
      });
    });
    await deciderAlerte('coach', 'alerte-1', 'validee_envoyee', '', options);
    await expect(deciderAlerte('coach', 'alerte-1', 'ignoree', 'Hors sujet', options)).rejects.toThrow(/déjà décidée/);
    const messages = await stockage.lire((d) => d.messagesCoach.duFil('athlete', 'coach'));
    expect(messages).toHaveLength(1);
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
    const seances = [{ date: JOUR, distanceM: 5000, dureeS: 1800, rpe: 5 }];
    expect(monotonieDe(seances, JOUR).ok).toBe(false);
    expect(acwrDe(seances, JOUR).ok).toBe(false);
    expect(acwrDe(seances, JOUR).message).toMatch(/28 jours/);
  });
});
