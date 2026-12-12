import { getCollection, type CollectionEntry } from 'astro:content';
import type { CoursFiltrable, CoursResume } from '@/domain/cours';

export type EntreeCours = CollectionEntry<'cours'>;

export const slugCours = (e: EntreeCours) => e.id.replace(/^fr\//, '');

export function versCours(e: EntreeCours): CoursResume {
  const d = e.data;
  return {
    slug: slugCours(e),
    titre: d.titre,
    resume: d.resume,
    discipline: d.discipline,
    theme: d.theme,
    niveau: d.niveau,
    ordre: d.ordre,
    publieLe: d.publieLe.toISOString().slice(0, 10),
    lecons: d.lecons.map((l) => ({
      slug: l.slug,
      titre: l.titre,
      resume: l.resume,
      dureeMin: l.dureeMin,
      video: {
        statut: l.video.statut,
        fournisseur: l.video.fournisseur,
        id: l.video.id,
        credit: l.video.credit,
      },
      chapitres: l.chapitres,
      transcription: l.transcription,
    })),
  };
}

/** Version allégée pour le catalogue : sans transcriptions, pour garder la page légère. */
export interface CoursCatalogue extends CoursFiltrable {
  aProduire: boolean;
}

export const versCatalogue = (c: CoursResume): CoursCatalogue => ({
  slug: c.slug,
  titre: c.titre,
  resume: c.resume,
  discipline: c.discipline,
  theme: c.theme,
  niveau: c.niveau,
  ordre: c.ordre,
  publieLe: c.publieLe,
  lecons: c.lecons.map(({ slug, titre, resume, dureeMin }) => ({ slug, titre, resume, dureeMin })),
  aProduire: c.lecons.every((l) => l.video.statut === 'a-produire'),
});

export async function entreesCours(): Promise<EntreeCours[]> {
  const e = await getCollection('cours', (x) => x.id.startsWith('fr/'));
  return e.sort((a, b) => a.data.ordre - b.data.ordre);
}

export const cheminCours = (slug: string) => `/fr/cours/${slug}`;
export const cheminLecon = (cours: string, lecon: string) => `/fr/cours/${cours}/${lecon}`;
