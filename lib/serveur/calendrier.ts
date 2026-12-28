/**
 * Calendrier de l'athlète : ce qui vient, réuni depuis les endroits où c'est déjà gardé. Rien n'est écrit ici.
 *
 * - ses objectifs prévus, course visée du laboratoire comprise : une course ne s'y montre qu'une fois ;
 * - les séances des plans qu'elle a placés dans son calendrier, ses séances à répétitions datées, et ses séances prévues
 *   du laboratoire ;
 * - événements et sorties de club où la personne vient, ou viendra peut-être ; ceux qu'elle ne peut plus voir (masqués,
 *   club quitté ou fermé) n'y sont pas, un événement annulé y reste et le dit.
 */
import { seancesPlacees } from '@/lib/domain/calendrier-plan';
import type { Objectif } from '@/lib/domain/objectifs';
import { planDansLaLangue } from '@/lib/domain/plans-enregistres';
import { estSeanceDure } from '@/lib/domain/saison';
import { dateDuJour } from '@/lib/domain/validation';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { objectifsAVenir } from './objectifs';
import { contenuSocialVisible } from './social';

/** Plan d'où vient une séance ; son titre et ses séances sont dans `langue`, le français d'un ancien plan compris. */
interface PlanDOrigine {
  id: string;
  titre: string;
  langue: Locale;
}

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
  | ({ type: 'course' } & Objectif)
  | ({ type: 'but' } & Objectif)
  | { type: 'plan'; plan: PlanDOrigine; titre: string; dureeMin: number; dure: boolean }
  | {
      type: 'repetitions';
      plan: PlanDOrigine;
      nombre: number;
      metres: number;
      allureSecKm: number;
      dure: true;
    }
  | { type: 'seance'; dureeS: number; distanceM: number | null; dure: null }
);

const ORDRE = { course: 0, but: 1, evenement: 2, plan: 3, repetitions: 4, seance: 5 } as const;

/** Le même jour, un événement passe par son heure, un objectif par sa priorité. */
function rang(entree: EntreeCalendrier): string {
  if (entree.type === 'evenement') return entree.heure ?? '';
  return entree.type === 'course' || entree.type === 'but' ? entree.priorite : '';
}

/** Séances à venir des plans : celles d'un plan placé au calendrier, et celles que la personne y a datées. */
async function seancesDesPlans(d: Depots, usagerId: string, aujourdhui: string, langue: Locale) {
  const entrees: EntreeCalendrier[] = [];
  for (const enregistre of await d.plans.de(usagerId)) {
    const montre = planDansLaLangue(enregistre, langue);
    const plan = { id: enregistre.id, titre: montre.titre, langue: montre.langue };
    for (const { date, type, titre, dureeMin } of seancesPlacees(montre.plan)) {
      if (date < aujourdhui) continue;
      const id = `${plan.id}-${date}`;
      entrees.push({ type: 'plan', id, date, plan, titre, dureeMin, dure: estSeanceDure(type) });
    }
    (enregistre.plan.seancesStructurees ?? []).forEach(({ status, localDay, blocks }, index) => {
      const travaux = blocks.flatMap((bloc) => (bloc.phase === 'work' ? [bloc] : []));
      const [premier] = travaux;
      if (status !== 'planned' || localDay < aujourdhui || !premier) return;
      const { metres, targetSecKm: allureSecKm } = premier;
      const id = `${plan.id}-repetitions-${index}`;
      entrees.push({
        type: 'repetitions',
        ...{ id, date: localDay, plan, nombre: travaux.length, metres, allureSecKm, dure: true },
      });
    });
  }
  return entrees;
}

/** Entrées d'aujourd'hui et des jours suivants, de la plus proche à la plus lointaine. */
export async function calendrierDe(
  usagerId: string,
  options?: OptionsStockage,
  langue: Locale = defaultLocale,
): Promise<EntreeCalendrier[]> {
  const maintenant = maintenantDe(options);
  const aujourdhui = dateDuJour(maintenant);
  return stockageDe(options).lire(async (d) => {
    const entrees = await seancesDesPlans(d, usagerId, aujourdhui, langue);
    for (const objectif of await objectifsAVenir(d, usagerId, maintenant)) {
      entrees.push({ type: objectif.nature === 'course' ? 'course' : 'but', ...objectif });
    }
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
    for (const prevu of await d.labPrevus.liste({ usagerId })) {
      if (prevu.date < aujourdhui) continue;
      entrees.push({
        type: 'seance',
        id: prevu.id,
        date: prevu.date,
        dureeS: prevu.dureeS,
        distanceM: prevu.distanceM,
        dure: null,
      });
    }
    return entrees.sort(
      (a, b) =>
        a.date.localeCompare(b.date) ||
        ORDRE[a.type] - ORDRE[b.type] ||
        rang(a).localeCompare(rang(b)) ||
        a.id.localeCompare(b.id),
    );
  });
}
