import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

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

export const collections = { legal };
