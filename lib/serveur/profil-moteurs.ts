import { objectifDeLaCourse } from '@/lib/domain/objectifs';
import type { TerrainSortie } from '@/lib/domain/sorties';
import type { Depots } from './depots';

/**
 * Discipline et objectif lus par les moteurs. Le profil de coureur, que la personne remplit et corrige dans Mon espace,
 * passe en premier ; `lab_profils`, sans écran, ne sert que s'il est absent. La version n'existe que pour ce dernier.
 */
export async function profilPourMoteurs(
  d: Depots,
  usagerId: string,
): Promise<{ discipline: string | null; objectif: string | null; versionProfil: number | null }> {
  const coureur = await d.profils.de(usagerId);
  if (coureur) {
    return { discipline: coureur.discipline || null, objectif: coureur.objectif || null, versionProfil: null };
  }
  const lab = await d.labProfils.trouver({ usagerId });
  return {
    discipline: lab?.discipline ?? null,
    objectif: lab?.objectif ?? null,
    versionProfil: lab?.version ?? null,
  };
}

/**
 * Distance et terrain de la course visée, pour l'estimation. Le terrain vient de l'objectif qui la représente ; ni son nom,
 * ni sa note, ni son temps visé ne passent aux moteurs. Une course écrite au laboratoire seulement n'a pas de terrain.
 */
export async function courseViseePourMoteurs(
  d: Depots,
  usagerId: string,
): Promise<{ distanceCibleM: number | null; terrainVise: TerrainSortie | null }> {
  const course = await d.labCourses.trouver({ usagerId });
  if (!course) return { distanceCibleM: null, terrainVise: null };
  const objectif = objectifDeLaCourse(await d.objectifsCourse.liste({ usagerId }), course);
  return { distanceCibleM: course.distanceM, terrainVise: objectif?.terrain ?? null };
}
