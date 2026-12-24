import type { CSSProperties } from 'react';
import { bornesDeLaPiste, partAtteinte } from '@/lib/domain/campagnes';
import { formaterEntier } from '@/lib/domain/formats';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Le total du groupe, en ligne droite de piste : le tartan couvre les kilomètres faits, les couloirs vides ce qui reste
 * jusqu'à la ligne d'arrivée. Dessin seul, caché aux lecteurs d'écran : la page écrit le même total en toutes lettres.
 */
export function PisteProgression({
  metres,
  objectifM,
  langue,
  petite = false,
}: {
  metres: number;
  objectifM: number;
  langue: Locale;
  /** Version des cartes : deux couloirs, sans bornes. */
  petite?: boolean;
}) {
  const part = partAtteinte(metres, objectifM) ?? 0;
  return (
    <div className={petite ? 'piste piste--petite' : 'piste'} aria-hidden="true">
      <div className="piste__couloirs">
        <span className="piste__faite" style={{ '--part': part } as CSSProperties} />
      </div>
      {petite ? null : (
        <ol className="piste__bornes">
          {bornesDeLaPiste(objectifM).map((borne) => (
            <li key={borne}>{formaterEntier(Math.round(borne / 1000), langue)}</li>
          ))}
        </ol>
      )}
    </div>
  );
}
