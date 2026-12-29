import type { ReactNode } from 'react';
import { TraceSvg } from '@/components/espace/TraceSvg';
import { Lien } from '@/components/i18n/Langue';
import { formaterKm } from '@/lib/domain/formats';
import type { TraceStockee } from '@/lib/domain/trace-stockee';
import { formaterDateLongue } from '@/lib/domain/validation';
import { formaterTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';

/** À partir de cet effort ressenti (sur 10), la pastille prend la couleur des efforts élevés. Le nombre reste écrit. */
const EFFORT_ELEVE = 8;

/**
 * Carte d'une sortie : titre cliquable, chiffres principaux, et une ligne de détails optionnelle. Libellés, date et
 * distance dans la langue de la page (`langue`, le français par défaut) ; le type arrive déjà nommé. Le lien suit la
 * langue de la page (Lien) ; sans `href`, la carte est un aperçu et son titre n'ouvre rien. `niveau` : celui du titre, un
 * de plus que le titre au-dessus de la liste (2 sous le titre de la page, 3 sous un titre de partie). Le dessin de la
 * trace, l'effort et le dénivelé ne s'affichent que si la page les donne : le fil de la communauté ne reçoit ni la trace
 * ni l'effort.
 */
export function CarteSortie({
  niveau,
  href,
  titre,
  type,
  date,
  distanceM,
  dureeS,
  allure,
  rpe,
  deniveleM,
  trace,
  traceMasquee,
  pied,
  langue = 'fr',
}: {
  niveau: 2 | 3;
  href?: string;
  titre: string;
  type: string;
  date: string;
  distanceM: number;
  dureeS: number;
  allure: string;
  rpe?: number | null;
  deniveleM?: number | null;
  trace?: TraceStockee | null;
  traceMasquee?: boolean;
  pied?: ReactNode;
  langue?: Locale;
}) {
  const t = getT(langue);
  const Titre = `h${niveau}` as const;
  return (
    <article className="carte-sortie">
      <p className="carte-sortie__meta">
        {type} · <time dateTime={date}>{formaterDateLongue(date, langue)}</time>
      </p>
      <Titre className="carte-sortie__titre">{href === undefined ? titre : <Lien href={href}>{titre}</Lien>}</Titre>
      {trace ? <TraceSvg trace={trace} titre={t('run.route', { title: titre })} /> : null}
      {traceMasquee ? <p className="small">{t('run.routeHidden')}</p> : null}
      <dl className="carte-sortie__chiffres">
        <div>
          <dt>{t('run.distance')}</dt>
          <dd>{formaterKm(distanceM, langue)} km</dd>
        </div>
        <div>
          <dt>{t('run.duration')}</dt>
          <dd>{formaterTemps(dureeS)}</dd>
        </div>
        <div>
          <dt>{t('run.pace')}</dt>
          <dd>{allure}</dd>
        </div>
      </dl>
      {deniveleM !== undefined && deniveleM !== null ? (
        <p className="small">{t('run.elevationGain', { n: deniveleM })}</p>
      ) : null}
      {rpe !== undefined ? (
        <p>
          {rpe === null ? (
            <span className="badge-rpe">{t('run.effortNone')}</span>
          ) : (
            <span className={rpe >= EFFORT_ELEVE ? 'badge-rpe badge-rpe--haut' : 'badge-rpe badge-rpe--ok'}>
              {t('run.effort', { n: rpe })}
            </span>
          )}
        </p>
      ) : null}
      {pied ? <div className="carte-sortie__pied">{pied}</div> : null}
    </article>
  );
}
