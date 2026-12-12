import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';
import { disciplinesCours, niveauxCours, themesCours } from './domain/cours';

/** Textes légaux en Markdown : modifier un texte ne demande aucun changement de composant. */
const legal = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/legal' }),
  schema: z.object({
    titre: z.string(),
    description: z.string(),
    miseAJour: z.coerce.date(),
    modele: z.boolean().default(true),
  }),
});

/**
 * Cours de la vidéothèque : un fichier Markdown par cours. Le corps est la présentation ;
 * les leçons, leurs vidéos, chapitres et textes sont dans l'en-tête. Ajouter un cours ne
 * demande aucun changement de composant.
 */
const cours = defineCollection({
  loader: glob({ pattern: '**/*.md', base: './src/content/cours' }),
  schema: z.object({
    titre: z.string(),
    resume: z.string().max(200),
    discipline: z.enum(disciplinesCours),
    theme: z.enum(themesCours),
    niveau: z.enum(niveauxCours),
    ordre: z.number().int(),
    publieLe: z.coerce.date(),
    lecons: z
      .array(
        z.object({
          slug: z.string().regex(/^[a-z0-9-]+$/),
          titre: z.string(),
          resume: z.string(),
          dureeMin: z.number().positive(),
          video: z.object({
            statut: z.enum(['a-produire', 'demonstration', 'disponible']),
            fournisseur: z.string().optional(),
            id: z.string().optional(),
            credit: z.string().optional(),
          }),
          chapitres: z
            .array(z.object({ debutS: z.number().min(0), titre: z.string() }))
            .default([]),
          transcription: z.array(z.string()).min(1),
        }),
      )
      .min(1),
  }),
});

export const collections = { legal, cours };
