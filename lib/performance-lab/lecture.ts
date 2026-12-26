/**
 * Lecture du Performance Lab pour l'athlète courant. Session contrôlée côté serveur.
 * Un accès refusé ne retourne aucune donnée.
 */

import 'server-only';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { lireLabDe } from '@/lib/serveur/performance-lab';
import { usagerCourant } from '@/lib/serveur/vue';
import type { LabV1 } from './contrat';

export type { LabV1 } from './contrat';

export async function lireLab(): Promise<LabV1> {
  const usager = await usagerCourant();
  if (!usager) throw new ErreurMetier('Accès refusé.');
  return lireLabDe(usager.id);
}
