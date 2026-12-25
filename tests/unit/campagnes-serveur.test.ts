import { describe, expect, it } from 'vitest';
import { REGLAGES_PAR_DEFAUT } from '@/lib/domain/avis';
import { avisDe, enregistrerReglages } from '@/lib/serveur/avis';
import { creerCampagne, publierCampagne, rejoindreCampagne } from '@/lib/serveur/campagnes';
import type { Stockage } from '@/lib/serveur/depots';
import { tourDeTaches } from '@/lib/serveur/taches';
import { SAISIE, suiteCampagnesServeur } from '../partages/campagnes-serveur';
import { insererUsagers, stockageJsonDeTest, usagerDeTest } from '../partages/stockages';

suiteCampagnesServeur(stockageJsonDeTest);

describe('tâches planifiées', () => {
  const EQUIPE = { usagerId: 'equipe', estAdmin: true };
  const maintenant = new Date('2026-12-10T15:00:00Z');

  it('closent les semaines échues, même quand une autre tâche échoue', async () => {
    const { stockage, fermer } = await stockageJsonDeTest();
    try {
      await insererUsagers(stockage, usagerDeTest('equipe'));
      const id = await creerCampagne(EQUIPE, SAISIE, { stockage, maintenant });
      await publierCampagne(EQUIPE, id, { stockage, maintenant });
      const etats = () =>
        stockage.lire(async (d) => (await d.campagnePeriodes.liste({ campagneId: id })).map((s) => s.etat));
      expect(await etats()).toEqual(['ouverte', 'ouverte', 'ouverte', 'ouverte', 'ouverte']);

      // La purge échoue ; la clôture passe quand même, et l'échec est écrit au journal, sans valeur.
      let enPanne = true;
      const fragile: Stockage = {
        type: stockage.type,
        lire: stockage.lire.bind(stockage),
        transaction: (action) =>
          stockage.transaction((d) => {
            const panne = { supprimerExpirees: () => Promise.reject(new Error('Panne de test : ana@example.test')) };
            return action(enPanne ? { ...d, sessions: { ...d.sessions, ...panne } } : d);
          }),
        fermer: async () => {},
      };
      const lignes: string[] = [];
      const journal = { info: () => {}, warn: () => {}, error: (ligne: string) => void lignes.push(ligne) };
      await tourDeTaches({ stockage: fragile, horloge: () => maintenant, journal });
      expect(await etats()).toEqual(['close', 'ouverte', 'ouverte', 'ouverte', 'ouverte']);
      expect(lignes).toEqual(['[tâches] purge : échec (Error) ; nouvel essai au prochain tour.']);

      enPanne = false;
      await tourDeTaches({ stockage: fragile, horloge: () => new Date('2026-12-17T05:00:00Z'), journal });
      expect(await etats()).toEqual(['close', 'close', 'ouverte', 'ouverte', 'ouverte']);
      expect(lignes).toHaveLength(1);
    } finally {
      await fermer();
    }
  });

  it('disent le départ d’un challenge et rappellent une semaine, sans que personne ouvre une page', async () => {
    const { stockage, fermer } = await stockageJsonDeTest();
    try {
      await insererUsagers(stockage, usagerDeTest('equipe'), usagerDeTest('ana'));
      const avant = new Date('2026-11-26T15:00:00Z');
      const id = await creerCampagne(EQUIPE, SAISIE, { stockage, maintenant: avant });
      await publierCampagne(EQUIPE, id, { stockage, maintenant: avant });
      await rejoindreCampagne('ana', id, 'fr', { stockage, maintenant: avant });
      const reglages = { ...REGLAGES_PAR_DEFAUT, rappelsChallenge: true };
      await enregistrerReglages('ana', reglages, { stockage, maintenant: avant });
      const journal = { info: () => {}, warn: () => {}, error: (ligne: string) => expect(ligne).toBe('') };
      const samedi = new Date('2026-12-05T15:00:00Z');
      for (const instant of [new Date('2026-12-01T15:00:00Z'), samedi]) {
        await tourDeTaches({ stockage, horloge: () => instant, journal });
      }
      expect((await avisDe('ana', { stockage, maintenant: samedi })).map((x) => x.type)).toEqual([
        'challenge-rappel',
        'challenge-depart',
      ]);
    } finally {
      await fermer();
    }
  });
});
