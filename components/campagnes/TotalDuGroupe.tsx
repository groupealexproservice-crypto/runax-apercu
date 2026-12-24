import { detailDuTotal, partEnClair } from '@/components/campagnes/libelles';
import { PisteProgression } from '@/components/campagnes/PisteProgression';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import type { PageCampagne } from '@/lib/serveur/campagnes';

/** Le total réel, daté ; avant le départ ou sous le seuil, la page dit pourquoi il n'y a pas de nombre. */
export function TotalDuGroupe({ challenge, langue }: { challenge: PageCampagne; langue: Locale }) {
  const t = textesCampagnes[langue].total;
  const { total, objectifM, phase, debut } = challenge;
  if (!total) {
    return (
      <p className="callout">
        {phase === 'a-venir'
          ? remplir(t.aVenir, { date: formaterDateLongue(debut, langue) })
          : remplir(t.seuil, { n: SEUIL_PUBLIC })}
      </p>
    );
  }
  const km = formaterKm(total.metres, langue);
  // Le nombre se lit en grand ; la phrase entière reste une seule phrase pour un lecteur d'écran.
  const [avant = '', apres = ''] = remplir(objectifM === null ? t.sansObjectif : t.avecObjectif, {
    km: '\u0000',
    objectif: objectifM === null ? '' : formaterKm(objectifM, langue),
  }).split('\u0000');
  return (
    <div className="total-groupe">
      <p className="total-groupe__nombre">
        {avant}
        <span className="total-groupe__km">{km}</span>
        {apres}
      </p>
      {objectifM === null ? null : (
        <>
          <PisteProgression metres={total.metres} objectifM={objectifM} langue={langue} />
          <p className="total-groupe__part">{partEnClair(total.metres, objectifM, langue)}</p>
        </>
      )}
      <p className="small">
        {detailDuTotal(total, langue)}{' '}
        <span className="muted">{remplir(t.calcule, { date: formaterDateHeure(total.calculeLe, langue) })}</span>
      </p>
    </div>
  );
}
