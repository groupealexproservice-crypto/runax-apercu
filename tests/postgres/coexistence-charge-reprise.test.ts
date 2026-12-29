import {
  creerPoolPostgres,
  creerStockagePostgres,
  creerStockagePostgresPourReprise,
  lireToutesLesDonnees,
} from '@/lib/serveur/depots/postgres';
import { migrerVersPostgres } from '@/lib/serveur/migration/transfert';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { restaurerPostgres, sauvegarderPostgres } from '@/lib/serveur/sauvegarde/postgres';
import { appliquerMigrations } from '../../scripts/db-migrer.mjs';
import { suiteAccordVersionJournal } from '../partages/accord-version-journal';
import {
  donneesEnService,
  suiteCoexistenceChargeReprise,
  type EnService,
} from '../partages/coexistence-charge-reprise';
import { decrireSiPostgres } from './aide';
import { Atelier, avecClient, ouvrir } from './sec2-aide-reprise';

decrireSiPostgres('PostgreSQL', () => {
  const lancer = async (): Promise<EnService> => {
    const atelier = new Atelier();
    const base = await atelier.baseVierge();
    await avecClient(base.url, (client) => appliquerMigrations(client));
    const pool = creerPoolPostgres(base.url, { nomApplication: 'runax-coexistence' });
    await migrerVersPostgres(donneesEnService(), pool, { baseConfirmee: base.nom });
    const pools = [pool];
    const cle = { id: identifiantCle(atelier.cle), cle: atelier.cle };
    const brut = (url: string) => avecClient(url, lireToutesLesDonnees);
    let sauvegarde = '';

    return {
      stockage: creerStockagePostgres(pool),
      brut: () => brut(base.url),
      async sauvegarder() {
        const dossier = await atelier.dossier();
        const manifeste = await sauvegarderPostgres({ url: base.url, dossier, cle, raison: 'manuelle' });
        sauvegarde = cheminSauvegarde(dossier, manifeste.nom);
      },
      async restaurer() {
        const cible = await atelier.baseVierge();
        const { manifeste } = await restaurerPostgres({
          ...{ fichier: sauvegarde, url: cible.url, baseConfirmee: cible.nom, cles: [cle] },
        });
        const reprise = creerPoolPostgres(cible.url, { nomApplication: 'runax-coexistence-reprise' });
        pools.push(reprise);
        return {
          stockage: creerStockagePostgresPourReprise(reprise, manifeste.fichier.sha256),
          brut: () => brut(cible.url),
          servir: () => ouvrir(cible.url),
        };
      },
      async fermer() {
        await Promise.all(pools.map((p) => p.end()));
        await atelier.fermer();
      },
    };
  };

  suiteCoexistenceChargeReprise(lancer);
  suiteAccordVersionJournal(lancer);
});
