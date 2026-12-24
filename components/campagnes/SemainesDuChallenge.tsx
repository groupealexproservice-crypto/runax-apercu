import { etatDeMaSemaine, periodeEnClair } from '@/components/campagnes/libelles';
import { formaterKm } from '@/lib/domain/formats';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import type { MaParticipation, PageCampagne, SemainePublique } from '@/lib/serveur/campagnes';

function etatPublic(semaine: SemainePublique, langue: Locale): string {
  const { etats } = textesCampagnes[langue].semaines;
  if (semaine.close) return etats.close;
  if (semaine.phase === 'a-venir') return etats.aVenir;
  return semaine.phase === 'en-cours' ? etats.enCours : etats.correction;
}

/** Les semaines, dans l'ordre : pour tous, leur état et leur somme une fois closes ; pour la personne inscrite, la sienne. */
export function SemainesDuChallenge({
  semaines,
  moi,
  langue,
}: {
  semaines: PageCampagne['semaines'];
  moi: MaParticipation | null;
  langue: Locale;
}) {
  const t = textesCampagnes[langue].semaines;
  return (
    <ol className={moi ? 'semaines semaines--miennes' : 'semaines'}>
      {semaines.map((semaine) => {
        const mienne = moi?.semaines.find((s) => s.numero === semaine.numero);
        const etat = mienne ? etatDeMaSemaine(mienne, langue) : null;
        return (
          <li key={semaine.numero} aria-current={semaine.phase === 'en-cours' ? 'date' : undefined}>
            <div>
              <h3>{remplir(t.numero, { n: semaine.numero })}</h3>
              <p className="small">{periodeEnClair(semaine, langue)}</p>
            </div>
            <p className="semaines__etat">{etatPublic(semaine, langue)}</p>
            <p className="semaines__groupe num">
              {semaine.metres === null ? null : remplir(t.groupe, { km: formaterKm(semaine.metres, langue) })}
            </p>
            {mienne && etat ? (
              <div className={`semaines__moi semaines__moi--${etat.ton}`}>
                <p>
                  <strong>{etat.libelle}</strong>
                  {mienne.metres > 0 ? (
                    <span className="num">{remplir(t.mienne, { km: formaterKm(mienne.metres, langue) })}</span>
                  ) : null}
                </p>
                {etat.raison ? <p className="small">{etat.raison}</p> : null}
              </div>
            ) : null}
          </li>
        );
      })}
    </ol>
  );
}
