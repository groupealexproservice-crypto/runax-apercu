/**
 * Lectures serveur du contrat RUNAX SCIENTIFIC CORE.
 * Les projections natives et canoniques d’une réponse partagent le même instantané du journal.
 */

import { semainesDe } from '@/lib/domain/fenetres';
import { dateDuJour } from '@/lib/domain/validation';
import {
  adapterDepuisDomaine,
  envelopperChargeIntelligence,
  envelopperSemaineDomaine,
  fenetreGlissante,
  type LabAdapte,
  type LectureScientifique,
  type LecturesCanoniques,
} from '@/lib/science';
import type { InstantaneIntelligence } from '@/lib/intelligence/moteur';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { lireIntelligenceEtContratDe } from './intelligence';
import { versJournal, versJournalPourIa } from './journal';
import { lireMoteursEtContratDe } from './performance-lab';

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
  const maintenant = maintenantDe(options);
  const { instantane, contrat } = await lireIntelligenceEtContratDe(usagerId, { ...options, maintenant });
  const { score, ...canonique } = contrat;
  return {
    instantane,
    canonique,
    chargeNative: envelopperChargeIntelligence(instantane, fenetreGlissante(dateDuJour(maintenant), 7)),
    score,
  };
}

export async function lireContratLabDe(usagerId: string, options?: OptionsStockage): Promise<ContratLab> {
  return { lab: await lireMoteursEtContratDe(usagerId, options) };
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
