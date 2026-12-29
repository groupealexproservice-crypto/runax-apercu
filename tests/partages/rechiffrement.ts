/**
 * Changement de la clé des données, joué sur chaque stockage : tout ce que l'ancienne clé avait écrit est réécrit avec la
 * nouvelle, sans rien perdre, et l'ancienne ne sert plus.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { accorderConsentement } from '@/lib/serveur/consentements';
import { ErreurCoffre, estJeton, identifiantDeCle, identifiantDuJeton } from '@/lib/serveur/coffre';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie } from '@/lib/serveur/journal';
import {
  ajouterMesure,
  comparaisonsDe,
  creerRapport,
  garderComparaison,
  mesuresDe,
  rapportDe,
  rapportsDe,
} from '@/lib/serveur/lab';
import { COLONNES_CHIFFREES, effacerIllisibles, renouvelerChiffrement } from '@/lib/serveur/rechiffrement';
import { chiffrerSecret, secretDuCompte } from '@/lib/serveur/second-facteur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const CLE_A = Buffer.alloc(32, 1).toString('base64');
const CLE_B = Buffer.alloc(32, 2).toString('base64');
const SECRET = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

export function suiteRechiffrement(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = () => ({ stockage, maintenant: new Date('2026-12-25T15:00:00Z') });
  const cles = (courante: string, anciennes = '') => {
    vi.stubEnv('RUNAX_CLE_DONNEES', courante);
    vi.stubEnv('RUNAX_CLE_DONNEES_ANCIENNES', anciennes);
  };
  /** Clés qui ont écrit ce que la base garde, toutes colonnes confondues. */
  const clesEcrites = async (): Promise<string[]> => {
    const jetons = await stockage.lire(async (d) => {
      const lus: string[] = [];
      for (const [nom, { champ }] of Object.entries(COLONNES_CHIFFREES)) {
        const lignes = (await d[nom as 'mesures'].liste({})) as unknown as Record<string, string | null>[];
        lus.push(...lignes.map((ligne) => ligne[champ] ?? '').filter((jeton) => jeton !== ''));
      }
      return lus;
    });
    expect(jetons.length).toBeGreaterThan(0);
    return [...new Set(jetons.map(identifiantDuJeton))];
  };
  const ecrire = async (usagerId: string) => {
    await accorderConsentement(usagerId, 'performance-lab', 'fr', options());
    const mesure = { nature: 'mesuree', methode: '', realisePar: '', mesureLe: '2026-12-20' } as const;
    await ajouterMesure(
      usagerId,
      { ...mesure, indicateur: 'fc-max', source: 'capteur', valeur: 188, note: 'À moi.' },
      options(),
    );
    const sorties = [];
    for (const date of ['2026-12-10', '2026-12-17']) {
      const sortie = {
        date,
        type: 'facile',
        sport: 'course',
        terrain: 'route',
        titre: 'Boucle',
        distanceM: 8000,
        dureeS: 2880,
        deniveleM: 20,
        notes: '',
        ressenti: '',
        rpe: 4,
      } as const;
      sorties.push(await creerSortie(usagerId, sortie, 'saisie', options()));
    }
    await garderComparaison(usagerId, sorties[0] ?? '', sorties[1] ?? '', 'Même boucle.', options());
    await creerRapport(usagerId, { titre: 'Bilan', note: 'Pour moi.', debut: '2026-12-07', semaines: 2 }, options());
  };

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(stockage, usagerDeTest('ana'), usagerDeTest('bo'));
  });
  afterEach(async () => {
    vi.unstubAllEnvs();
    await base.fermer();
  });

  describe('changement de la clé des données', () => {
    it('réécrit tout avec la nouvelle clé ; l’ancienne ne sert plus, et rien n’est perdu', async () => {
      cles(CLE_A);
      await ecrire('ana');
      expect(await clesEcrites()).toEqual([identifiantDeCle(CLE_A)]);

      cles(CLE_B, CLE_A);
      expect(await renouvelerChiffrement(options())).toEqual({ cle: identifiantDeCle(CLE_B), lues: 3, reecrites: 3 });
      expect(await clesEcrites()).toEqual([identifiantDeCle(CLE_B)]);

      cles(CLE_B);
      expect(await mesuresDe('ana', options())).toMatchObject([{ valeur: 188, note: 'À moi.' }]);
      expect(await comparaisonsDe('ana', options())).toMatchObject([{ note: 'Même boucle.' }]);
      const [rapport] = await rapportsDe('ana', options());
      expect(await rapportDe('ana', rapport?.id ?? '', options())).toMatchObject({ contenu: { titre: 'Bilan' } });
      // Relancé, il n'a plus rien à faire.
      expect(await renouvelerChiffrement(options())).toMatchObject({ lues: 3, reecrites: 0 });
    });

    it('chiffre le secret d’un second facteur gardé tel quel par une version précédente', async () => {
      cles(CLE_A);
      await stockage.transaction((d) =>
        d.usagers.definirSecondFacteur('bo', SECRET, '["empreinte"]', '2026-12-01T10:00:00.000Z', 42),
      );
      expect(await renouvelerChiffrement(options())).toMatchObject({ lues: 1, reecrites: 1 });
      const bo = await stockage.lire((d) => d.usagers.parId('bo'));
      expect(estJeton(bo?.secondFacteurSecret ?? '')).toBe(true);
      expect(bo && secretDuCompte(bo)).toBe(SECRET);
      // Le reste du second facteur ne bouge pas : un code déjà servi ne resservira pas.
      expect(bo).toMatchObject({
        secondFacteurCodes: '["empreinte"]',
        secondFacteurActiveLe: '2026-12-01T10:00:00.000Z',
        secondFacteurDernierPas: 42,
      });
    });

    it('sans l’ancienne clé, s’arrête en la nommant, sans rien changer', async () => {
      cles(CLE_A);
      await ecrire('ana');
      cles(CLE_B);
      await expect(renouvelerChiffrement(options())).rejects.toThrow(identifiantDeCle(CLE_A));
      expect(await clesEcrites()).toEqual([identifiantDeCle(CLE_A)]);
    });

    it('clé perdue : efface ce qu’elle seule lisait, et rien d’autre ; refuse une clé encore présente', async () => {
      cles(CLE_A);
      await ecrire('ana');
      const facteur = ['["empreinte"]', '2026-12-01T10:00:00.000Z', 42] as const;
      await stockage.transaction((d) =>
        d.usagers.definirSecondFacteur('ana', chiffrerSecret('ana', SECRET), ...facteur),
      );
      // Une connexion attendait son code : sans second facteur, elle n'a plus de sens.
      await stockage.transaction((d) =>
        d.jetons.inserer({
          empreinte: 'a'.repeat(64),
          type: 'second-facteur',
          usagerId: 'ana',
          creeLe: '2026-12-25T14:59:00.000Z',
          expireLe: '2026-12-25T15:09:00.000Z',
          utiliseLe: null,
          courrielARetablir: null,
        }),
      );
      cles(CLE_B);
      await ecrire('bo');
      await stockage.transaction((d) => d.usagers.definirSecondFacteur('bo', chiffrerSecret('bo', SECRET), ...facteur));

      cles(CLE_B, CLE_A);
      await expect(effacerIllisibles(identifiantDeCle(CLE_A), options())).rejects.toThrow(/rien n’est effacé/);
      cles(CLE_B);
      await expect(effacerIllisibles('', options())).rejects.toThrow(ErreurCoffre);
      expect(await clesEcrites()).toHaveLength(2);

      const bilan = await effacerIllisibles(identifiantDeCle(CLE_A), options());
      expect(bilan).toEqual({ valeurs: 3, secondsFacteurs: 1 });
      expect(await clesEcrites()).toEqual([identifiantDeCle(CLE_B)]);
      expect(await mesuresDe('ana', options())).toEqual([]);
      expect(await mesuresDe('bo', options())).toHaveLength(1);
      const [ana, bo] = await stockage.lire((d) => d.usagers.parIds(['ana', 'bo']));
      expect(ana).toMatchObject({ secondFacteurSecret: null, secondFacteurCodes: null, secondFacteurActiveLe: null });
      expect(bo?.secondFacteurActiveLe).toBe(facteur[1]);
      expect(await stockage.lire((d) => d.jetons.de('ana'))).toEqual([]);
    });

    it('refuse la clé publique du développement : elle ne protège rien', async () => {
      cles('');
      await expect(renouvelerChiffrement(options())).rejects.toThrow(/RUNAX_CLE_DONNEES/);
    });
  });
}
