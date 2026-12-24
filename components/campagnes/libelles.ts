import type { PeriodeCampagne } from '@/lib/domain/campagnes';
import { formaterKm } from '@/lib/domain/formats';
import { jourDans } from '@/lib/domain/fuseaux';
import { bornesSansRedite, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { typographierPour } from '@/lib/i18n/typographie';
import type { CarteCampagne, MaSemaine, TotalPublic } from '@/lib/serveur/campagnes';

/** Phrases tirées des nombres d'un challenge, partagées par le catalogue, sa page et la carte de Mon espace. */

export function periodeEnClair({ debut, fin }: Pick<PeriodeCampagne, 'debut' | 'fin'>, langue: Locale): string {
  const t = textesCampagnes[langue];
  if (debut === fin) return remplir(t.journee, { date: formaterDateLongue(debut, langue) });
  return remplir(t.periode, bornesSansRedite(debut, fin, langue));
}

/** « 1 236,4 km sur 2 000 km », ou la seule somme sans objectif. */
export function totalEnClair(total: TotalPublic, objectifM: number | null, langue: Locale): string {
  const t = textesCampagnes[langue].total;
  const km = formaterKm(total.metres, langue);
  return objectifM === null
    ? remplir(t.sansObjectif, { km })
    : remplir(t.avecObjectif, { km, objectif: formaterKm(objectifM, langue) });
}

/** Part de l'objectif, arrondie vers le bas : 99,9 % ne s'annonce pas comme atteint. */
export function partEnClair(metres: number, objectifM: number, langue: Locale): string {
  const t = textesCampagnes[langue].total;
  if (metres >= objectifM) return t.atteint;
  const pourcent = Math.floor((metres / objectifM) * 100);
  if (pourcent === 0 && metres > 0) return t.partMinime;
  return typographierPour(langue, remplir(t.part, { part: langue === 'fr' ? `${pourcent} %` : `${pourcent}%` }));
}

export function detailDuTotal(total: TotalPublic, langue: Locale): string {
  const t = textesCampagnes[langue].total;
  return remplir(t.detail, {
    participants: accorder(t.participants, total.participants, langue),
    sorties: accorder(t.sorties, total.activites, langue),
  });
}

/** État d'un challenge sur les pages de l'équipe, en français : « Brouillon », « Publié, en cours », « Archivé ». */
export function etatPourEquipe({ statut, phase }: Pick<CarteCampagne, 'statut' | 'phase'>): string {
  if (statut === 'brouillon') return 'Brouillon';
  return statut === 'archivee' ? 'Archivé' : `Publié, ${textesCampagnes.fr.phases[phase].toLowerCase()}`;
}

/** Jour d'un instant à l'heure du challenge. */
export function jourDuChallenge(instant: string, c: Pick<CarteCampagne, 'fuseau'>, langue: Locale): string {
  return formaterDateLongue(jourDans(instant, c.fuseau), langue);
}

/** Où en est la semaine d'une personne inscrite ; null avant son premier jour. */
export function etatDeMaSemaine(
  semaine: MaSemaine,
  langue: Locale,
): { libelle: string; ton: 'validee' | 'attente' | 'manquee'; raison: string | null } | null {
  const t = textesCampagnes[langue];
  if (semaine.phase === 'a-venir') return null;
  if (semaine.admissible) return { libelle: t.semaines.moi.validee, ton: 'validee', raison: null };
  const raison = semaine.raison === null ? null : t.raisons[semaine.raison];
  if (semaine.close) return { libelle: t.semaines.moi.nonValidee, ton: 'manquee', raison };
  return {
    libelle: t.semaines.moi.aValider,
    ton: 'attente',
    // Une semaine en cours sans sortie n'a rien à corriger : le rappel « une seule sortie suffit » est déjà au-dessus.
    raison: semaine.raison === 'aucune-sortie' ? null : raison,
  };
}
