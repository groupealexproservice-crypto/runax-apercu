import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { creerCompte, exporterDonnees } from '@/lib/serveur/comptes';
import type { Stockage, Depots } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { poserQuestionCoach, memoireCoachDe } from '@/lib/serveur/intelligence';
import { creerMagasin } from '@/lib/serveur/stockage';
import { QUEBEC } from '../partages/stockages';
import {
  repondreReferenceB,
  VERSION_FIXTURE_B,
  type AutoriteFixtureB,
  type EvenementB,
} from '../partages/sec-privacy-b-reference';

vi.mock('server-only', () => ({}));

const T0 = new Date('2026-12-26T14:00:00.000Z');
const T1 = new Date('2026-12-26T15:00:00.000Z');
const T2 = new Date('2026-12-26T16:00:00.000Z');
const T3 = new Date('2026-12-26T17:00:00.000Z');
const T4 = new Date('2026-12-26T18:00:00.000Z');
const NOTE = 'FIXTURE_NOTE_BRUTE_CONFIDENTIELLE';
const TEXTE = 'Quel est mon volume ? fatigue déclarée 4. FIXTURE_TEXTE_LIBRE';

describe('SEC-PRIVACY-B-REFERENCE : consentement facultatif hypothétique, services JSON', () => {
  let dossier = '';
  let stockage: Stockage;
  let a: string;
  let b: string;
  let instant: Date;
  let evenement: EvenementB[];
  let complete: boolean;
  const options = (maintenant = T0) => ({ stockage, maintenant });
  const lireAutorite = (): AutoriteFixtureB => ({ complete, evenements: evenement });

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-privacy-b-'));
    stockage = creerStockageJson(creerMagasin(dossier));
    evenement = [];
    complete = true;
    instant = T3;
    for (const pseudo of ['fixture-b-a', 'fixture-b-b']) {
      const compte = await creerCompte(
        { pseudo, courriel: `${pseudo}@example.test`, motDePasse: 'phrase de passe fixture', ...QUEBEC },
        options(),
      );
      if (pseudo.endsWith('a')) a = compte.usagerId;
      else b = compte.usagerId;
    }
  });

  afterEach(async () => {
    await stockage.fermer();
    await rm(dossier, { recursive: true, force: true });
  });

  const ajouter = (sujet: string, id: string, type: EvenementB['type'], date: Date, version = VERSION_FIXTURE_B) => {
    evenement.push({ sujet, id, type, version, instant: date.toISOString() });
  };
  async function recup(sujet: string, maintenant = T0) {
    await accorderConsentement(sujet, 'recuperation', 'fr', options(maintenant));
  }
  async function bilan(sujet: string, maintenant = T2, fatigue = 4, note: string | null = NOTE) {
    await enregistrerBilanDuJour(sujet, { fatigue, sommeilMin: 420, qualiteSommeil: 3, note }, options(maintenant));
  }
  function repondre(
    sujet = a,
    langue: 'fr' | 'en' = 'fr',
    extra: Partial<Parameters<typeof repondreReferenceB>[0]> = {},
  ) {
    return repondreReferenceB({
      source: stockage,
      sujet,
      autorite: lireAutorite,
      maintenant: () => instant,
      langue,
      theme: 'recuperation',
      fixture: true,
      ...extra,
    });
  }
  function abstention(res: Awaited<ReturnType<typeof repondre>>, lectures = 0) {
    expect(res.bilanLu).toBe(lectures);
    expect(res.reponse.etat).toBe('indisponible');
    expect(res.reponse.valeur).toBeNull();
    expect(res.reponse.versionModele).toBeNull();
    expect(res.reponse.diagnostic).toBe(false);
    expect(res.reponse.memoire).toEqual([]);
  }
  async function pret(sujet = a) {
    await recup(sujet);
    ajouter(sujet, 'B1', 'accord', T1);
    await bilan(sujet);
  }

  it('accords santé et récupération réels n’impliquent pas B : même abstention, zéro lecture bilan', async () => {
    const sans = await repondre(a);
    abstention(sans);
    await accorderConsentement(a, 'sante', 'fr', options());
    await recup(a);
    await bilan(a);
    expect(await repondre(a)).toEqual(sans);
    expect(await repondre(b)).toEqual(sans);
    expect(await bilansDe(a, options())).toHaveLength(1);
    expect(await bilansPourCoach(a, options())).toHaveLength(1);
  });

  it('B actuel seul n’autorise pas le bilan legacy sans récupération actuelle', async () => {
    ajouter(a, 'B1', 'accord', T1);
    await stockage.transaction(async (d) => {
      await d.consentements.inserer({
        id: '00000000-0000-4000-8000-000000000003',
        usagerId: a,
        type: 'recuperation',
        version: '2020-01-01',
        langue: 'fr',
        accordeLe: T0.toISOString(),
        retireLe: null,
      });
      await d.bilansRecuperation.enregistrer({
        athleteId: a,
        dateBilan: '2026-12-26',
        saisiLe: T2.toISOString(),
        fatigue: 4,
        sommeilMin: 420,
        qualiteSommeil: 3,
        note: NOTE,
      });
    });
    abstention(await repondre());
    expect(await bilansDe(a, options())).toHaveLength(1);
    expect(await bilansPourCoach(a, options())).toEqual([]);
  });

  it('accord distinct + récupération actuels : seul dérivé minimal restitué, A/B séparés et FR/EN', async () => {
    await pret(a);
    await recup(b);
    await bilan(b, T2, 1, 'FIXTURE_B');
    const fr = await repondre(a, 'fr');
    const en = await repondre(a, 'en');
    expect(fr.bilanLu).toBe(1);
    expect(fr.reponse).toMatchObject({
      etat: 'estimation',
      valeur: 48,
      versionModele: 5,
      nature: 'estimation',
      confiance: 'insuffisante',
      diagnostic: false,
      memoire: [],
    });
    expect(en.reponse.valeur).toBe(fr.reponse.valeur);
    expect(en.reponse.texte).toMatch(/Estimated recovery index/);
    expect(Object.keys(fr.reponse).sort()).toEqual([
      'confiance',
      'diagnostic',
      'etat',
      'memoire',
      'nature',
      'texte',
      'valeur',
      'versionModele',
    ]);
    expect(JSON.stringify(fr)).not.toContain(NOTE);
    expect(JSON.stringify(fr)).not.toContain('fatigue');
    expect(JSON.stringify(fr)).not.toContain('sommeil');
    expect(JSON.stringify(fr)).not.toContain('2026-12-26');
    abstention(await repondre(b));
    ajouter(b, 'B-B', 'accord', T1);
    expect((await repondre(b)).reponse.valeur).not.toBe(fr.reponse.valeur);
    expect(await repondre(a)).toEqual(fr);
  });

  it('ancien, refus, retrait, futur, incomplet et ambigu n’autorisent aucune lecture', async () => {
    await recup(a);
    await bilan(a);
    ajouter(a, 'ancien', 'accord', T0, 'ancienne-version');
    abstention(await repondre());
    ajouter(a, 'refus', 'refus', T1);
    abstention(await repondre());
    ajouter(a, 'B1', 'accord', T2);
    abstention(await repondre(), 1); // bilan au même instant : ordre inconnu
    ajouter(a, 'R1', 'retrait', T3);
    abstention(await repondre());
    ajouter(a, 'futur', 'accord', T4);
    abstention(await repondre());
    evenement = [{ id: 'B1', sujet: a, version: VERSION_FIXTURE_B, type: 'accord', instant: T1.toISOString() }];
    complete = false;
    abstention(await repondre());
    complete = true;
    evenement = [
      ...evenement,
      { id: 'autre', sujet: a, version: VERSION_FIXTURE_B, type: 'refus', instant: T1.toISOString() },
    ];
    abstention(await repondre());
    evenement = [{ id: 'bad', sujet: a, version: VERSION_FIXTURE_B, type: 'accord', instant: 'invalide' }];
    abstention(await repondre());
    abstention(
      await repondre(a, 'fr', {
        autorite: () => {
          throw new Error(NOTE);
        },
      }),
    );
  });

  it('bilan ancien/antérieur, même instant et données partielles : abstention, jamais zéro artificiel', async () => {
    await recup(a);
    await bilan(a, T0);
    ajouter(a, 'B1', 'accord', T1);
    abstention(await repondre(), 1);
    await bilan(a, T1);
    abstention(await repondre(), 1);
    await enregistrerBilanDuJour(a, { fatigue: 4, sommeilMin: null, qualiteSommeil: 3, note: NOTE }, options(T2));
    abstention(await repondre(), 1);
    await bilan(a, T2);
    expect((await repondre()).reponse.etat).toBe('estimation');
    instant = new Date('2026-12-27T18:00:00.000Z');
    abstention(await repondre(), 1);
  });

  it('retrait B puis nouvel accord : pas de résurrection du bilan préexistant, nouveaux enregistrements seulement', async () => {
    await pret();
    const avant = (await repondre()).reponse;
    expect(avant.etat).toBe('estimation');
    ajouter(a, 'R1', 'retrait', T3);
    abstention(await repondre());
    expect(await bilansDe(a, options())).toHaveLength(1);
    expect(await bilansPourCoach(a, options())).toHaveLength(1);
    instant = T4;
    ajouter(a, 'B2', 'accord', T4);
    abstention(await repondre(), 1);
    await bilan(a, T4);
    abstention(await repondre(), 1); // ambigu même timestamp
    instant = new Date('2026-12-26T18:01:00.000Z');
    await bilan(a, instant, 2);
    expect((await repondre()).reponse.etat).toBe('estimation');
  });

  it('retrait récupération puis réaccord alors que B reste accordé : ancien bilan ne revient pas', async () => {
    await pret();
    expect((await repondre()).reponse.etat).toBe('estimation');
    await retirerConsentement(a, 'recuperation', options(T3));
    abstention(await repondre());
    expect(await bilansDe(a, options())).toEqual([]);
    await recup(a, T4);
    instant = T4;
    // Simuler une ligne rémanente récupérée : sa période de saisie est antérieure au réaccord.
    await stockage.transaction((d) =>
      d.bilansRecuperation.enregistrer({
        athleteId: a,
        dateBilan: '2026-12-26',
        saisiLe: T2.toISOString(),
        fatigue: 4,
        sommeilMin: 420,
        qualiteSommeil: 3,
        note: NOTE,
      }),
    );
    abstention(await repondre(), 1);
    instant = new Date('2026-12-26T18:01:00.000Z');
    await bilan(a, instant, 2);
    expect((await repondre()).reponse.etat).toBe('estimation');
  });

  it('coupure entre calcul et restitution : retrait B ou nouveau droit interdit de rendre ancien dérivé', async () => {
    await pret();
    abstention(
      await repondre(a, 'fr', {
        avantRestitution: async () => {
          ajouter(a, 'R1', 'retrait', T3);
        },
      }),
      1,
    );
    instant = T4;
    // Repartir d'une autorité synthétique en état positif pour isoler la seconde course.
    evenement = [{ id: 'B1', sujet: a, version: VERSION_FIXTURE_B, type: 'accord', instant: T1.toISOString() }];
    abstention(
      await repondre(a, 'fr', {
        avantRestitution: async () => {
          ajouter(a, 'R1', 'retrait', T3);
          ajouter(a, 'B2', 'accord', T4);
        },
      }),
      1,
    );
  });

  it('coupure entre calcul et restitution : retrait/réaccord récupération ferme l’ancien résultat', async () => {
    await pret();
    instant = T4;
    abstention(
      await repondre(a, 'fr', {
        avantRestitution: async () => {
          await retirerConsentement(a, 'recuperation', options(T3));
          await recup(a, T4);
        },
      }),
      1,
    );
    expect(await bilansDe(a, options())).toEqual([]);
  });

  it('un retrait B pendant la dernière lecture du droit récupération refuse aussi le dérivé', async () => {
    await pret();
    let lectures = 0;
    const observe: Stockage = {
      ...stockage,
      async lire<T>(action: (d: Depots) => Promise<T>): Promise<T> {
        const resultat = await stockage.lire(action);
        lectures++;
        if (lectures === 2) ajouter(a, 'R2', 'retrait', T3);
        return resultat;
      },
    };
    abstention(await repondre(a, 'fr', { source: observe }), 1);
    expect(lectures).toBe(2);
  });

  it('coupure : perte d’autorité ou erreur de barrière rend indisponible sans secret', async () => {
    await pret();
    abstention(
      await repondre(a, 'fr', {
        avantRestitution: async () => {
          complete = false;
        },
      }),
      1,
    );
    complete = true;
    const resultat = await repondre(a, 'fr', {
      avantRestitution: async () => {
        throw new Error(NOTE);
      },
    });
    abstention(resultat, 1);
    expect(JSON.stringify(resultat)).not.toContain(NOTE);
  });

  it('B n’écrit ni mémoire ni texte libre, ne change ni l’export ni le propriétaire/coach humain', async () => {
    await pret();
    await poserQuestionCoach(a, TEXTE, 'fr', options(T2));
    await poserQuestionCoach(a, 'Comment est ma récupération ?', 'fr', options(T2));
    const exportA = await exporterDonnees(a, options(T3));
    const exportB = await exporterDonnees(b, options(T3));
    const historique = await memoireCoachDe(a, options(T3));
    expect(historique).toHaveLength(2);
    const resultat = await repondre();
    expect(resultat.reponse.memoire).toEqual([]);
    expect(JSON.stringify(resultat)).not.toContain(TEXTE);
    expect(JSON.stringify(resultat)).not.toContain(NOTE);
    expect(await memoireCoachDe(a, options(T3))).toEqual(historique);
    expect(await exporterDonnees(a, options(T3))).toEqual(exportA);
    expect(await exporterDonnees(b, options(T3))).toEqual(exportB);
    expect((await bilansDe(a, options()))[0]?.note).toBe(NOTE);
    expect(await bilansPourCoach(a, options())).toEqual([
      { date: '2026-12-26', fatigue: null, sommeilMin: 420, qualiteSommeil: null, note: null },
    ]);
    await expect(repondre(a, 'fr', { theme: TEXTE as 'recuperation' })).rejects.toThrow(/Thème non prévu/);
    expect(await exporterDonnees(a, options(T3))).toEqual(exportA);
  });

  it('garde test-only : refus de prod, stockage non JSON, invocation sans fixture', async () => {
    await expect(repondre(a, 'fr', { fixture: false })).rejects.toThrow(/fixtures JSON/);
    await expect(repondre(a, 'fr', { source: { ...stockage, type: 'postgres' } })).rejects.toThrow(/fixtures JSON/);
    vi.stubEnv('NODE_ENV', 'production');
    try {
      await expect(repondre()).rejects.toThrow(/fixtures JSON/);
    } finally {
      vi.unstubAllEnvs();
    }
  });
});
