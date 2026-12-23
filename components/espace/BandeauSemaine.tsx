import { lundiDeLaSemaine } from '@/lib/domain/calendrier-plan';
import { ajouterJoursIso, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesEspace } from '@/lib/i18n/textes/espace';

/**
 * Semaine en cours, du lundi au dimanche. Une pastille pleine marque un jour où une sortie est au journal ; la même
 * chose est écrite pour les lecteurs d'écran, avec la date (lib/i18n/textes/espace.ts, dans la langue de la page).
 */
export function BandeauSemaine({
  aujourdhui,
  datesCourues,
  langue = 'fr',
}: {
  aujourdhui: string;
  datesCourues: readonly string[];
  langue?: Locale;
}) {
  const t = textesEspace[langue].tableau.semaine;
  const lundi = lundiDeLaSemaine(aujourdhui) ?? aujourdhui;
  const courues = new Set(datesCourues);
  return (
    <ol className="semaine-jours" aria-label={t.nom}>
      {t.jours.map((lettre, index) => {
        const date = ajouterJoursIso(lundi, index);
        const couru = courues.has(date);
        const actuel = date === aujourdhui;
        return (
          <li key={date} className={actuel ? 'jour--aujourdhui' : undefined} aria-current={actuel ? 'date' : undefined}>
            <span className="lettre" aria-hidden="true">
              {lettre}
            </span>
            <span className={couru ? 'pastille pastille--couru' : 'pastille'} aria-hidden="true" />
            <span className="visually-hidden">
              {remplir(actuel ? t.jourActuel : t.jour, {
                date: formaterDateLongue(date, langue),
                etat: couru ? t.courue : t.libre,
              })}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
