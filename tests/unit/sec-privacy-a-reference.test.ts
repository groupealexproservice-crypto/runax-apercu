import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { creerCompte, exporterDonnees } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { lireIntelligenceDe, memoireCoachDe, poserQuestionCoach } from '@/lib/serveur/intelligence';
import { creerSortie } from '@/lib/serveur/journal';
import { creerMagasin } from '@/lib/serveur/stockage';
import { QUEBEC } from '../partages/stockages';
import { THEMES_A, repondreReferenceA, stockageReferenceA, type ThemeA } from '../partages/sec-privacy-a-reference';

vi.mock('server-only', () => ({}));

const DATE = new Date('2026-12-26T15:00:00.000Z');
const APRES = new Date('2026-12-26T16:00:00.000Z');
const REACCORD = new Date('2026-12-26T17:00:00.000Z');
const NOTE = 'FIXTURE_BILAN_A_TEST_SEULEMENT';
const TEXTE = 'Quel est mon volume cette semaine ? Fatigue déclarée : 4. FIXTURE_MEMOIRE_SENSIBLE';
const QUESTIONS = [
  'Comment est ma récupération ?',
  'Quel est mon risque ?',
  'Quel est mon plan ?',
  'Quel est mon volume ?',
] as const;

describe('SEC-PRIVACY-A-REFERENCE : constats du candidat parent P0A', () => {
  let dossier = '';
  let stockage: Stockage;
  let a: string;
  let b: string;
  const options = (maintenant = DATE) => ({ stockage, maintenant });

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-privacy-a-'));
    stockage = creerStockageJson(creerMagasin(dossier));
    for (const pseudo of ['fixture-priv-a', 'fixture-priv-b']) {
      const cree = await creerCompte(
        { pseudo, courriel: `${pseudo}@example.test`, motDePasse: 'une phrase de passe de test', ...QUEBEC },
        options(),
      );
      if (pseudo.endsWith('a')) a = cree.usagerId;
      else b = cree.usagerId;
      for (const date of ['2026-12-22', '2026-12-24']) {
        await creerSortie(
          cree.usagerId,
          {
            date,
            titre: 'Sortie fictive',
            distanceM: 10_000,
            dureeS: 3000,
            type: 'facile',
            sport: 'course',
            terrain: null,
            rpe: 4,
            deniveleM: null,
            notes: '',
            ressenti: '',
          },
          'saisie',
          options(),
        );
      }
    }
  });

  afterEach(async () => {
    await stockage.fermer();
    await rm(dossier, { recursive: true, force: true });
  });

  async function bilan(id: string, fatigue: number, note: string | null, maintenant = DATE) {
    await accorderConsentement(id, 'recuperation', 'fr', options(maintenant));
    await enregistrerBilanDuJour(id, { fatigue, sommeilMin: 420, qualiteSommeil: 3, note }, options(maintenant));
  }

  it('preuve de dépendance réelle : même journal, bilan et accord changent récupération/risque/plan, pas volume', async () => {
    const initial = await lireIntelligenceDe(a, options());
    expect(initial.recuperation.valeur).toBeNull();
    expect(initial.metres7).toBe((await lireIntelligenceDe(b, options())).metres7);
    const avant = [];
    for (const question of QUESTIONS) avant.push(await poserQuestionCoach(a, question, 'fr', options()));
    await bilan(a, 4, NOTE);
    await bilan(b, 2, null);

    const apres = await lireIntelligenceDe(a, options());
    expect(apres.recuperation.valeur).not.toBeNull();
    expect(apres.signaux.map((s) => s.code)).toContain('fatigue-declaree');
    expect(apres.adaptation.code).toBe('recuperer');
    expect(apres.metres7).toBe(initial.metres7);
    const reponses = [];
    for (const question of QUESTIONS) reponses.push(await poserQuestionCoach(a, question, 'fr', options()));
    expect(reponses[0]?.texte).toMatch(/Indice de récupération estimé/);
    for (let i = 0; i < 3; i++) expect(reponses[i]?.texte).not.toBe(avant[i]?.texte);
    expect(reponses[3]).toEqual(avant[3]);
    expect(JSON.stringify(reponses)).not.toContain(NOTE);
    expect((await lireIntelligenceDe(b, options())).signaux.map((s) => s.code)).not.toContain('fatigue-declaree');

    expect(await bilansDe(a, options())).toEqual([
      { date: '2026-12-26', fatigue: 4, sommeilMin: 420, qualiteSommeil: 3, note: NOTE },
    ]);
    expect(await bilansPourCoach(a, options())).toEqual([
      { date: '2026-12-26', fatigue: null, sommeilMin: 420, qualiteSommeil: null, note: null },
    ]);
  });

  it('preuve mémoire/export : un texte libre santé classé volume et les réponses dérivées persistent pour le propriétaire', async () => {
    await bilan(a, 4, NOTE);
    const derivee = await poserQuestionCoach(a, QUESTIONS[0], 'fr', options());
    const mixte = await poserQuestionCoach(a, TEXTE, 'fr', options());
    expect(mixte.intention).toBe('volume');
    const avant = await memoireCoachDe(a, options());
    expect(avant).toHaveLength(2);
    expect(await memoireCoachDe(b, options())).toEqual([]);
    await retirerConsentement(a, 'recuperation', options(APRES));
    expect(await bilansDe(a, options(APRES))).toEqual([]);
    expect(await bilansPourCoach(a, options(APRES))).toEqual([]);
    const apres = await memoireCoachDe(a, options(APRES));
    expect(apres.map((ligne) => ligne.intention)).toEqual(['volume']);
    expect(apres[0]?.question).toBe(TEXTE);
    expect(JSON.stringify(apres)).not.toContain(derivee.texte);
    const exporte = await exporterDonnees(a, options(APRES));
    expect(JSON.stringify(exporte.coachIa)).toContain(TEXTE);
    expect(JSON.stringify(exporte.coachIa)).toContain(derivee.texte);
    await bilan(a, 2, null, REACCORD);
    expect((await memoireCoachDe(a, options(REACCORD))).map((ligne) => ligne.intention)).toEqual(['volume']);
    expect(await memoireCoachDe(b, options(REACCORD))).toEqual([]);
  });

  it('référence A : réponses et sources invariantes sur toutes les périodes et variations de bilan, FR et EN', async () => {
    const maintenant = new Date('2026-12-26T18:00:00.000Z');
    const lire = async (id: string) => {
      const temoins = [];
      for (const langue of ['fr', 'en'] as const) {
        for (const theme of Object.keys(THEMES_A) as ThemeA[]) {
          const resultat = await repondreReferenceA(stockage, id, maintenant, langue, theme, true);
          expect(resultat.reponse.intention).toBe(theme);
          expect(resultat.reponse.diagnostic).toBe(false);
          expect(resultat.memoire).toEqual([]);
          expect(resultat.lectures).toContain('projection consentement vide (aucune lecture source)');
          expect(resultat.lectures).not.toContain('bilansRecuperation.deAthlete');
          expect(resultat.lectures).not.toContain('coachEchanges.liste');
          if (theme === 'recuperation') {
            expect(resultat.reponse.sources).toEqual([]);
            expect(resultat.reponse.texte).not.toContain('100');
          }
          temoins.push(resultat);
        }
      }
      return temoins;
    };
    const sans = await lire(a);
    expect(await lire(b)).toEqual(sans);
    // Bilan historique présent sans accord valide : le droit réel n'est pas modifié.
    await stockage.transaction(async (d) => {
      await d.consentements.inserer({
        id: '00000000-0000-4000-8000-000000000002',
        usagerId: a,
        type: 'recuperation',
        version: '2020-01-01',
        langue: 'fr',
        accordeLe: DATE.toISOString(),
        retireLe: null,
      });
      await d.bilansRecuperation.enregistrer({
        athleteId: a,
        dateBilan: '2026-12-26',
        saisiLe: DATE.toISOString(),
        fatigue: 4,
        sommeilMin: 420,
        qualiteSommeil: 3,
        note: NOTE,
      });
    });
    expect(await lire(a)).toEqual(sans);
    expect(await bilansDe(a, options())).toHaveLength(1);
    expect(await bilansPourCoach(a, options())).toEqual([]);

    await bilan(a, 4, NOTE);
    await bilan(b, 2, null);
    expect((await lireIntelligenceDe(a, options())).adaptation.code).toBe('recuperer');
    expect(await lire(a)).toEqual(sans);
    expect(await lire(b)).toEqual(sans);
    expect(await bilansPourCoach(a, options())).toHaveLength(1);
    await enregistrerBilanDuJour(
      a,
      { fatigue: 1, sommeilMin: 540, qualiteSommeil: 2, note: 'FIXTURE_A_MODIFIEE' },
      options(),
    );
    expect(await lire(a)).toEqual(sans);
    await retirerConsentement(a, 'recuperation', options(APRES));
    expect(await lire(a)).toEqual(sans);
    await bilan(a, 2, null, REACCORD);
    expect(await lire(a)).toEqual(sans);
    expect(await lire(b)).toEqual(sans);
    expect(await stockage.lire((d) => d.coachEchanges.liste({ usagerId: a }))).toEqual([]);
    expect(await stockage.lire((d) => d.coachEchanges.liste({ usagerId: b }))).toEqual([]);
  });

  it('référence A : aucune lecture/persistance d’ancienne mémoire, export et droits propriétaire indépendants inchangés', async () => {
    await bilan(a, 4, NOTE);
    await poserQuestionCoach(a, TEXTE, 'fr', options());
    await poserQuestionCoach(a, QUESTIONS[0], 'fr', options());
    await bilan(b, 2, null);
    await poserQuestionCoach(b, QUESTIONS[3], 'fr', options());
    const avantA = await exporterDonnees(a, options());
    const avantB = await exporterDonnees(b, options());
    const memoireA = await memoireCoachDe(a, options());
    const memoireB = await memoireCoachDe(b, options());
    expect(memoireA).toHaveLength(2);
    expect(memoireB).toHaveLength(1);
    const reference = await repondreReferenceA(stockage, a, DATE, 'fr', 'volume', true);
    expect(reference.memoire).toEqual([]);
    expect(JSON.stringify(reference)).not.toContain(TEXTE);
    expect(JSON.stringify(reference)).not.toContain(NOTE);
    expect(await exporterDonnees(a, options())).toEqual(avantA);
    expect(await exporterDonnees(b, options())).toEqual(avantB);
    expect(await memoireCoachDe(a, options())).toEqual(memoireA);
    expect(await memoireCoachDe(b, options())).toEqual(memoireB);
    expect((await bilansDe(a, options()))[0]?.note).toBe(NOTE);
    expect((await bilansPourCoach(a, options()))[0]?.sommeilMin).toBe(420);
  });

  it('référence fixture fail-closed : pas de texte libre, pas de bilan, mémoire ni écriture autorisés', async () => {
    await expect(repondreReferenceA(stockage, a, DATE, 'fr', 'volume', false)).rejects.toThrow(/fixtures JSON/);
    await expect(repondreReferenceA({ ...stockage, type: 'postgres' }, a, DATE, 'fr', 'volume', true)).rejects.toThrow(
      /fixtures JSON/,
    );
    vi.stubEnv('NODE_ENV', 'production');
    try {
      await expect(repondreReferenceA(stockage, a, DATE, 'fr', 'volume', true)).rejects.toThrow(/fixtures JSON/);
    } finally {
      vi.unstubAllEnvs();
    }
    await expect(repondreReferenceA(stockage, a, DATE, 'fr', TEXTE as ThemeA, true)).rejects.toThrow(/Thème non prévu/);
    const audit: string[] = [];
    const ferme = stockageReferenceA(stockage, audit, true);
    await expect(ferme.lire((d) => d.bilansRecuperation.deAthlete(a))).rejects.toThrow(/Dépôt interdit/);
    await expect(ferme.lire((d) => d.coachEchanges.liste({ usagerId: a }))).rejects.toThrow(/Dépôt interdit/);
    await expect(ferme.lire((d) => d.usagers.parCourriel('fixture-priv-a@example.test'))).rejects.toThrow(
      /Lecture interdite/,
    );
    await expect(ferme.transaction(async () => undefined)).rejects.toThrow(/Écriture interdite/);
    expect(audit).toEqual([]);
  });
});
