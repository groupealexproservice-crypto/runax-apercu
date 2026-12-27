/**
 * Calendrier de l'athlète : ce qui vient, réuni depuis les trois endroits où c'est déjà gardé. Rien n'est écrit ici.
 *
 * - événements et sorties de club où la personne vient, ou viendra peut-être ; ceux qu'elle ne peut plus voir (masqués,
 *   club quitté ou fermé) n'y sont pas, un événement annulé y reste et le dit ;
 * - sa course visée et ses séances prévues du laboratoire.
 */
import { dateDuJour } from '@/lib/domain/validation';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { contenuSocialVisible } from './social';

export type EntreeCalendrier = { id: string; date: string } & (
  | {
      type: 'evenement';
      titre: string;
      lieu: string;
      heure: string | null;
      fuseau: string;
      annule: boolean;
      peutEtre: boolean;
      /** Nom du club pour une de ses sorties. */
      club: string | null;
      href: string;
    }
  | { type: 'course'; distanceM: number; objectifS: number | null }
  | { type: 'seance'; dureeS: number; distanceM: number | null }
);

const ORDRE = { course: 0, evenement: 1, seance: 2 } as const;

/** Entrées d'aujourd'hui et des jours suivants, de la plus proche à la plus lointaine. */
export async function calendrierDe(usagerId: string, options?: OptionsStockage): Promise<EntreeCalendrier[]> {
  const aujourdhui = dateDuJour(maintenantDe(options));
  return stockageDe(options).lire(async (d) => {
    const entrees: EntreeCalendrier[] = [];
    for (const participation of await d.social.participationsEvenementsDe(usagerId)) {
      if (participation.reponse === 'non') continue;
      const evenement = await d.social.evenement(participation.evenementId);
      if (!evenement || evenement.debutLe < aujourdhui) continue;
      if (!(await contenuSocialVisible(d, usagerId, 'evenement', evenement.id))) continue;
      const club = evenement.clubId === null ? null : await d.social.club(evenement.clubId);
      entrees.push({
        type: 'evenement',
        id: evenement.id,
        date: evenement.debutLe,
        titre: evenement.titre,
        lieu: evenement.lieu,
        heure: evenement.heure,
        fuseau: evenement.fuseau,
        annule: evenement.annuleLe !== null,
        peutEtre: participation.reponse === 'peut-etre',
        club: club?.nom ?? null,
        href: club ? `/clubs/${club.slug}` : `/communaute/evenements/${evenement.id}`,
      });
    }
    const course = await d.labCourses.trouver({ usagerId });
    if (course && course.date >= aujourdhui) {
      entrees.push({
        type: 'course',
        id: 'course-visee',
        date: course.date,
        distanceM: course.distanceM,
        objectifS: course.objectifS,
      });
    }
    for (const prevu of await d.labPrevus.liste({ usagerId })) {
      if (prevu.date < aujourdhui) continue;
      entrees.push({
        type: 'seance',
        id: prevu.id,
        date: prevu.date,
        dureeS: prevu.dureeS,
        distanceM: prevu.distanceM,
      });
    }
    return entrees.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        ORDRE[a.type] - ORDRE[b.type] ||
        (a.type === 'evenement' && b.type === 'evenement' ? (a.heure ?? '').localeCompare(b.heure ?? '') : 0) ||
        a.id.localeCompare(b.id),
    );
  });
}
