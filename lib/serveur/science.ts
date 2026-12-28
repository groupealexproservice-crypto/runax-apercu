/**
 * Lectures serveur du contrat RUNAX SCIENTIFIC CORE.
 * Les pages historiques continuent d’appeler `lireIntelligenceDe`, `lireMoteursDe` et le journal.
 * Ces fonctions ajoutent la lecture contrat sans changer les instantanés natifs.
 */

import { semainesDe } from '@/lib/domain/fenetres';
import { dateDuJour } from '@/lib/domain/validation';
import {
  adapterDepuisDomaine,
  adapterDepuisIntelligence,
  adapterPerformanceLab,
  envelopperChargeIntelligence,
  envelopperScore,
  envelopperSemaineDomaine,
  fenetreGlissante,
  type LabAdapte,
  type LectureScientifique,
  type LecturesCanoniques,
} from '@/lib/science';
import type { InstantaneIntelligence } from '@/lib/intelligence/moteur';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { lireIntelligenceDe } from './intelligence';
import { versJournal, versJournalPourIa } from './journal';
import { lireMoteursDe } from './performance-lab';

const REFUS = 'Accès refusé.';

export interface ContratIntelligence {
  instantane: InstantaneIntelligence;
  canonique: LecturesCanoniques;
  chargeNative: LectureScientifique;
  score: LectureScientifique;
}

export interface ContratLab {
  lab: LabAdapte;
}

export interface ContratDomaine {
  semaine: ReturnType<typeof semainesDe>[number] | undefined;
  canonique: LecturesCanoniques;
  chargeNative: LectureScientifique | null;
}

function seancesDeJournal(sorties: ReturnType<typeof versJournal>) {
  return sorties.map((s) => ({
    date: s.date,
    distanceM: s.distanceM,
    dureeS: s.dureeS,
    rpe: s.rpe,
    doublonDe: s.doublonDe,
    sport: s.sport,
    origine: s.origine,
  }));
}

export async function lireContratIntelligenceDe(
  usagerId: string,
  options?: OptionsStockage,
): Promise<ContratIntelligence> {
  const instantane = await lireIntelligenceDe(usagerId, options);
  const aujourdhui = dateDuJour(maintenantDe(options));
  const seances = await stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    return seancesDeJournal(versJournalPourIa(await d.sorties.deAuteur(usagerId)));
  });
  return {
    instantane,
    canonique: adapterDepuisIntelligence(seances, aujourdhui),
    chargeNative: envelopperChargeIntelligence(instantane, fenetreGlissante(aujourdhui, 7)),
    score: envelopperScore(instantane.score, aujourdhui),
  };
}

export async function lireContratLabDe(usagerId: string, options?: OptionsStockage): Promise<ContratLab> {
  const moteurs = await lireMoteursDe(usagerId, options);
  const aujourdhui = dateDuJour(maintenantDe(options));
  const seances = await stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    return seancesDeJournal(versJournalPourIa(await d.sorties.deAuteur(usagerId)));
  });
  return { lab: adapterPerformanceLab(moteurs, seances, aujourdhui) };
}

export async function lireContratDomaineDe(usagerId: string, options?: OptionsStockage): Promise<ContratDomaine> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw new ErreurMetier(REFUS);
    const sortiesBrutes = await d.sorties.deAuteur(usagerId);
    const sorties = versJournal(sortiesBrutes);
    const seances = seancesDeJournal(versJournalPourIa(sortiesBrutes));
    const semaine = semainesDe(sorties, aujourdhui, 1)[0];
    return {
      semaine,
      canonique: adapterDepuisDomaine(seances, aujourdhui),
      chargeNative: semaine ? envelopperSemaineDomaine(semaine, seancesDeJournal(sorties)) : null,
    };
  });
}
