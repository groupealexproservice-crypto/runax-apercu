import { etatDeMaSemaine } from '@/components/campagnes/libelles';
import { Lien } from '@/components/i18n/Langue';
import { textesDuChallenge } from '@/lib/domain/campagnes';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import { catalogueCampagnes, mesCampagnes } from '@/lib/serveur/campagnes';

/**
 * Mon espace : où en est la semaine dans chaque challenge rejoint. Sans inscription, le premier challenge ouvert ; sans
 * challenge ouvert, rien.
 */
export async function CarteChallengeEspace({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  const t = textesCampagnes[langue];
  const miens = await mesCampagnes(usagerId);
  if (miens.length === 0) {
    const ouvert = (await catalogueCampagnes()).find((challenge) => challenge.phase !== 'terminee');
    if (!ouvert) return null;
    return (
      <article className="seance-jour pile">
        <h2>{t.espace.titre}</h2>
        <p>{remplir(t.espace.invitation, { titre: textesDuChallenge(ouvert, langue).titre })}</p>
        <div className="btn-row">
          <Lien className="btn btn--ghost" href={`/challenges/${ouvert.slug}`}>
            {t.espace.decouvrir}
          </Lien>
        </div>
      </article>
    );
  }
  return miens.map((challenge) => {
    const etat = challenge.semaine ? etatDeMaSemaine(challenge.semaine, langue) : null;
    return (
      <article key={challenge.id} className="seance-jour pile">
        <h2>{textesDuChallenge(challenge, langue).titre}</h2>
        {challenge.semaine && etat ? (
          <p>
            {remplir(t.espace.semaine, { n: challenge.semaine.numero })}{' '}
            <strong className={`etat-semaine etat-semaine--${etat.ton}`}>{etat.libelle}</strong>
          </p>
        ) : null}
        <p>
          {challenge.phase === 'a-venir'
            ? remplir(t.espace.debut, { date: formaterDateLongue(challenge.debut, langue) })
            : remplir(t.espace.mes, { km: formaterKm(challenge.metres, langue) })}
        </p>
        <div className="btn-row">
          <Lien className="btn btn--ghost" href={`/challenges/${challenge.slug}`}>
            {t.espace.ouvrir}
          </Lien>
        </div>
      </article>
    );
  });
}
