import 'server-only';
import {
  periodeDe,
  periodesDuJournal,
  recapAProposer,
  recapDe,
  type Periode,
  type PeriodeCourue,
  type Recap,
} from '@/lib/domain/recap';
import { peutPartager } from '@/lib/domain/sorties';
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { versJournal } from './journal';

/** Semaines validées dans un challenge collectif : une sortie comptée par semaine suffit, quelle que soit sa distance. */
export interface SemainesValidees {
  slug: string;
  titreFr: string;
  titreEn: string;
  semaines: number;
}

export interface RecapLu {
  recap: Recap;
  /** Le même, sans les sorties reçues de Strava : le seul qui puisse devenir une image à partager. */
  partageable: Recap;
  /** Courses du récap absentes de l'image. */
  horsImage: number;
  challenges: SemainesValidees[];
}

/** Semaines closes pendant la période où la personne a validé sa semaine, challenge par challenge. */
async function semainesValidees(d: Depots, usagerId: string, { debut, fin }: Periode): Promise<SemainesValidees[]> {
  const validees = await d.campagneAdmissibilites.liste({ usagerId, admissible: true });
  const semaines = await d.campagnePeriodes.liste({
    id: validees.map(({ periodeId }) => periodeId),
    fin: { min: debut, max: fin },
  });
  const campagnes = await d.campagnes.liste({ id: [...new Set(semaines.map(({ campagneId }) => campagneId))] });
  return campagnes
    .sort((a, b) => a.debut.localeCompare(b.debut))
    .map(({ id, slug, titreFr, titreEn }) => ({
      slug,
      titreFr,
      titreEn,
      semaines: semaines.filter(({ campagneId }) => campagneId === id).length,
    }));
}

/** Récap d'une période (« 2026-12 », « 2026 »), pour la personne seule ; null si l'adresse n'en nomme aucune commencée. */
export async function lireRecap(usagerId: string, cle: string, options?: OptionsStockage): Promise<RecapLu | null> {
  const periode = periodeDe(cle);
  if (!periode) return null;
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const sorties = await d.sorties.deAuteur(usagerId);
    const recap = recapDe(versJournal(sorties), periode, aujourdhui);
    // Les doublons se cherchent de nouveau : une course reçue de Strava ne doit pas effacer la même, écrite à la main.
    const permises = versJournal(sorties.filter(({ origine }) => peutPartager(origine)));
    const partageable = recapDe(permises, periode, aujourdhui);
    if (!recap || !partageable) return null;
    return {
      recap,
      partageable,
      horsImage: recap.totaux.sorties - partageable.totaux.sorties,
      challenges: await semainesValidees(d, usagerId, periode),
    };
  });
}

/** Années et mois qui ont un récap, les plus récents d'abord. */
export async function lirePeriodes(usagerId: string, options?: OptionsStockage) {
  const sorties = await stockageDe(options).lire((d) => d.sorties.deAuteur(usagerId));
  return periodesDuJournal(versJournal(sorties), dateDuJour(maintenantDe(options)));
}

/** Récap à proposer sur le tableau de bord, avec ses totaux ; null s'il n'aurait aucune course. */
export async function lireRecapPropose(usagerId: string, options?: OptionsStockage): Promise<PeriodeCourue | null> {
  const sorties = versJournal(await stockageDe(options).lire((d) => d.sorties.deAuteur(usagerId)));
  const aujourdhui = dateDuJour(maintenantDe(options));
  const propose = recapAProposer(sorties, aujourdhui);
  if (!propose) return null;
  const annees = periodesDuJournal(sorties, aujourdhui);
  return annees.flatMap((annee) => [annee, ...annee.mois]).find(({ periode }) => periode.cle === propose.cle) ?? null;
}
