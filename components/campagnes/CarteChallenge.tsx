import { periodeEnClair, totalEnClair } from '@/components/campagnes/libelles';
import { PisteProgression } from '@/components/campagnes/PisteProgression';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { SEUIL_PUBLIC, textesDuChallenge } from '@/lib/domain/campagnes';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import type { CarteCampagne } from '@/lib/serveur/campagnes';

/** Un challenge collectif dans le catalogue : phase, dates et total réel, ou pourquoi il n'y en a pas encore. */
export function CarteChallenge({
  challenge,
  langue,
  niveau: Titre = 'h2',
}: {
  challenge: CarteCampagne;
  langue: Locale;
  /** Niveau du titre : « h3 » sous un titre de partie. */
  niveau?: 'h2' | 'h3';
}) {
  const t = textesCampagnes[langue];
  const { titre, accroche } = textesDuChallenge(challenge, langue);
  const { total, objectifM } = challenge;
  return (
    <article className="card card--link carte-challenge">
      <p className="carte-challenge__etat">
        <Badge variant={challenge.phase === 'en-cours' ? 'solid' : 'neutral'}>{t.phases[challenge.phase]}</Badge>
        {challenge.demonstration ? <Badge variant="example">{t.demonstration.etiquette}</Badge> : null}
      </p>
      <Titre>
        <Lien className="stretched" href={`/challenges/${challenge.slug}`}>
          {titre}
        </Lien>
      </Titre>
      <p>{accroche}</p>
      <p className="carte-challenge__dates">{periodeEnClair(challenge, langue)}</p>
      <div className="carte-challenge__total">
        {total ? (
          <>
            {objectifM === null ? null : (
              <PisteProgression metres={total.metres} objectifM={objectifM} langue={langue} petite />
            )}
            <p className="num">{totalEnClair(total, objectifM, langue)}</p>
          </>
        ) : (
          <p>
            {challenge.phase === 'a-venir'
              ? remplir(t.total.aVenir, { date: formaterDateLongue(challenge.debut, langue) })
              : remplir(t.total.seuil, { n: SEUIL_PUBLIC })}
          </p>
        )}
      </div>
    </article>
  );
}
