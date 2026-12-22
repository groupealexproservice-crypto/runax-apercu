import type { ReactNode } from 'react';
import { Lien } from '@/components/i18n/Langue';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import { formaterTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';

/**
 * Carte d'une sortie : titre cliquable, chiffres principaux, et une ligne de détails optionnelle. Libellés, date et
 * distance dans la langue de la page (`langue`, le français par défaut) ; le type arrive déjà nommé. Le lien suit la
 * langue de la page (Lien). `niveau` : celui du titre, un de plus que le titre au-dessus de la liste (2 sous le titre de
 * la page, 3 sous un titre de partie).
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
  pied,
  langue = 'fr',
}: {
  niveau: 2 | 3;
  href: string;
  titre: string;
  type: string;
  date: string;
  distanceM: number;
  dureeS: number;
  allure: string;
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
      <Titre className="carte-sortie__titre">
        <Lien href={href}>{titre}</Lien>
      </Titre>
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
      {pied ? <div className="carte-sortie__pied">{pied}</div> : null}
    </article>
  );
}
