import 'server-only';
import { passeportDe, type Passeport } from '@/lib/career/carriere';
import { peutPartager } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { versJournal, type SortieJournal } from './journal';
import { objectifsPourCarriere } from './objectifs';

export interface PasseportLu {
  passeport: Passeport<SortieJournal>;
  /** Le même, sans les sorties reçues de Strava : le seul que la personne puisse emporter pour le montrer. */
  montrable: Passeport<SortieJournal>;
  /** Sorties reçues de Strava, absentes du document. */
  horsDocument: number;
}

/** Passeport de carrière d'une personne, pour elle seule : lu dans son journal et ses objectifs, jamais gardé. */
export async function lirePasseport(usagerId: string, options?: OptionsStockage): Promise<PasseportLu> {
  const maintenant = maintenantDe(options);
  const aujourdhui = dateDuJour(maintenant);
  return stockageDe(options).lire(async (d) => {
    const sorties = await d.sorties.deAuteur(usagerId);
    const objectifs = await objectifsPourCarriere(d, usagerId, maintenant);
    // Les doublons se cherchent de nouveau : une course reçue de Strava ne doit pas effacer la même, écrite à la main.
    const permises = sorties.filter(({ origine }) => peutPartager(origine));
    return {
      passeport: passeportDe(versJournal(sorties), objectifs, aujourdhui),
      montrable: passeportDe(versJournal(permises), objectifs, aujourdhui),
      horsDocument: sorties.length - permises.length,
    };
  });
}
