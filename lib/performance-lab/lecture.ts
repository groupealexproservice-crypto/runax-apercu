/**
 * Lecture du Performance Lab pour l'athlète courant. Session contrôlée côté serveur.
 * Un accès refusé ne retourne aucune donnée.
 */

import 'server-only';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { lireLabDe, lireMoteursDe } from '@/lib/serveur/performance-lab';
import { usagerCourant } from '@/lib/serveur/vue';
import type { LabV1 } from './contrat';
import type { MoteursLab } from './moteurs';

export type { LabV1 } from './contrat';
export type { MoteursLab } from './moteurs';

export async function lireLab(): Promise<LabV1> {
  const usager = await usagerCourant();
  if (!usager) throw new ErreurMetier('Accès refusé.');
  return lireLabDe(usager.id);
}

/** Lectures P1. Même garde de session que lireLab : un refus ne rend aucune donnée. */
export async function lireMoteursLab(): Promise<MoteursLab> {
  const usager = await usagerCourant();
  if (!usager) throw new ErreurMetier('Accès refusé.');
  return lireMoteursDe(usager.id);
}
