import { signauxEnAttente } from '@/lib/domain/pilotage';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';

/**
 * Ce que les alertes du coach ne disent pas encore : au début d'un suivi, deux signaux n'ont pas assez de jours. Sans ce
 * rappel, « aucune alerte » passerait pour une absence de risque.
 */
export function CouvertureAlertes({
  debut,
  aujourdhui,
  vide,
  langue,
}: {
  debut: string;
  aujourdhui: string;
  /** Aucune alerte ouverte. */
  vide: boolean;
  langue: Locale;
}) {
  const t = textesEspaceCoach[langue].alertes;
  const enAttente = signauxEnAttente(debut, aujourdhui).sort((a, b) => a.des.localeCompare(b.des));
  return (
    <>
      {enAttente.length > 0 ? (
        <div className="callout">
          <p>
            <strong>{t.insuffisant}</strong> {remplir(t.debut, { date: formaterDateLongue(debut, langue) })}
          </p>
          <ul>
            {enAttente.map(({ code, des }) => (
              <li key={code}>
                {remplir(code === 'silence' ? t.silenceDes : t.chargeDes, { date: formaterDateLongue(des, langue) })}
              </li>
            ))}
          </ul>
        </div>
      ) : vide ? (
        <p>{t.aucune}</p>
      ) : null}
      <p className="small">{t.limite}</p>
    </>
  );
}
