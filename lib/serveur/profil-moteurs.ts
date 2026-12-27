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
