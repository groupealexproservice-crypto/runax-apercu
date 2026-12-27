import { describe, expect, it } from 'vitest';
import type pg from 'pg';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import { depotsSurClient } from '@/lib/serveur/depots/postgres';
import { sortieNeuve } from '@/lib/serveur/journal';
import { donneesVides, type SortieStockee } from '@/lib/serveur/modele';
import {
  COLONNES_RAPPORT,
  sortieMinimaleFixture,
  suiteReportsMvp03MinimalQuery,
} from '../partages/reports-mvp03-minimal-query';
import { stockageJsonDeTest } from '../partages/stockages';

suiteReportsMvp03MinimalQuery(stockageJsonDeTest);

describe('projection exacte après snapshot JSON et requête PG sans socket', () => {
  it('aucune propriété interdite lue par la projection JSON même si une lecture déclencherait une erreur', async () => {
    const d = donneesVides();
    // Limite explicite : depotsSurDonnees initialise historiquement le snapshot entier via completerDonnees.
    // L'oracle porte sur la projection APRES cette initialisation, non sur l'absence de lecture physique JSON.
    const depots = depotsSurDonnees(d);
    const accesses = new Set<string>();
    const permettre = (s: SortieStockee, permises: Set<string>) =>
      new Proxy(s, {
        get(objet, cle) {
          const nom = String(cle);
          accesses.add(nom);
          if (!permises.has(nom)) throw new Error('Champ interdit: ' + nom);
          return Reflect.get(objet, cle);
        },
      });
    const maintenant = new Date();
    const source = sortieNeuve('min-a', sortieMinimaleFixture(), 'saisie', maintenant);
    d.sorties = [
      permettre(source, new Set([...COLONNES_RAPPORT, 'auteurId'])),
      permettre(sortieNeuve('min-b', sortieMinimaleFixture(), 'saisie', maintenant), new Set(['auteurId'])),
      permettre(sortieNeuve('min-a', sortieMinimaleFixture(), 'strava', maintenant), new Set(['auteurId', 'origine'])),
    ];
    const lignes = await depots.sorties.pourRapportChargeVolumeDe('min-a');
    expect(lignes).toHaveLength(1);
    expect(Object.keys(lignes[0]!).sort()).toEqual(COLONNES_RAPPORT);
    expect([...accesses].sort()).toEqual([...COLONNES_RAPPORT, 'auteurId'].sort());
    expect(lignes[0]).toMatchObject({ distanceM: 5000, rpe: 6 });
  });

  it('SQL exact capturé sur le vrai adaptateur par client doublé, sans SELECT * ni requête auxiliaire', async () => {
    const appels: { text: string; values: unknown[] }[] = [];
    const client = {
      query: async (requete: { text: string; values: unknown[] }) => {
        appels.push({ text: requete.text.replace(/\s+/g, ' ').trim(), values: requete.values });
        return { rows: [] };
      },
    } as unknown as pg.ClientBase;
    expect(await depotsSurClient(client).sorties.pourRapportChargeVolumeDe("min-a' OR TRUE --")).toEqual([]);
    expect(appels).toEqual([
      {
        text: 'SELECT id, date_sortie::text AS date, debut_le AS "debutLe", distance_m AS "distanceM", duree_s AS "dureeS", rpe, sport, origine, distincte, empreinte_fichier AS "empreinteFichier", cree_le AS "creeLe" FROM sorties WHERE auteur_id = $1 AND origine <> \'strava\' ORDER BY ordre',
        values: ["min-a' OR TRUE --"],
      },
    ]);
  });
});
