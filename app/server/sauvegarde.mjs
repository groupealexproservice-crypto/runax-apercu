// Sauvegarde quotidienne de la base : copie cohérente (VACUUM INTO) dans RUNAX_DONNEES/sauvegardes,
// en gardant les N dernières (RUNAX_SAUVEGARDES_JOURS, 14 par défaut). Les photos sont des fichiers
// jamais modifiés (seulement ajoutés ou supprimés) : la sauvegarde de fichiers de l'hébergeur les couvre.

import { mkdirSync, readdirSync, statSync, unlinkSync, existsSync } from 'node:fs';
import path from 'node:path';

export function sauvegarder(base, dossierDonnees, { garder = 14, maintenant = Date.now() } = {}) {
  const dossier = path.join(dossierDonnees, 'sauvegardes');
  mkdirSync(dossier, { recursive: true });
  const jour = new Date(maintenant).toISOString().slice(0, 10);
  const fichier = path.join(dossier, `runax-${jour}.sqlite`);
  if (existsSync(fichier)) unlinkSync(fichier); // une copie par jour, la plus récente
  base.run('VACUUM INTO ?', fichier);
  const copies = readdirSync(dossier).filter((f) => /^runax-\d{4}-\d{2}-\d{2}\.sqlite$/.test(f)).sort();
  for (const f of copies.slice(0, Math.max(0, copies.length - garder))) unlinkSync(path.join(dossier, f));
  return { fichier, taille: statSync(fichier).size, gardees: Math.min(copies.length, garder) };
}

export function derniereSauvegarde(dossierDonnees) {
  const dossier = path.join(dossierDonnees, 'sauvegardes');
  if (!existsSync(dossier)) return null;
  const f = readdirSync(dossier).filter((x) => /^runax-\d{4}-\d{2}-\d{2}\.sqlite$/.test(x)).sort().at(-1);
  return f ? { jour: f.slice(6, 16), le: statSync(path.join(dossier, f)).mtimeMs } : null;
}
