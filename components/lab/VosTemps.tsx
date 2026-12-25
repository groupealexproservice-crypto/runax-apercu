import { allureSur, GrapheDesTemps, pointEstime } from './GrapheDesTemps';
import { allureDe } from './libelles';
import { Nombre } from './Nature';
import { Lien } from '@/components/i18n/Langue';
import { formaterKm } from '@/lib/domain/formats';
import type { PointDeGraphe } from '@/lib/domain/graphe';
import { DISTANCES_RECORD, nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';
import type { ProfilPerformance } from '@/lib/serveur/lab';

/**
 * Les meilleurs temps du journal, et une fourchette pour les distances que la meilleure performance récente permet
 * d'estimer.
 */
export function VosTemps({
  temps,
  estimation,
  langue,
}: Pick<ProfilPerformance, 'temps' | 'estimation'> & { langue: Locale }) {
  const t = textesLab[langue].profil.temps;
  const lignes = DISTANCES_RECORD.map(({ id, metres }) => ({
    id,
    metres,
    nom: nomDeDistance(id, langue),
    sortie: temps.find((record) => record.id === id)?.sortie ?? null,
    estime: estimation?.temps.find(({ distance }) => distance === id)?.temps ?? null,
  }));
  const points = lignes.flatMap(({ metres, nom, sortie, estime }): PointDeGraphe[] => [
    ...(sortie
      ? [
          {
            x: Math.log(metres),
            y: allureSur(sortie.dureeS, sortie.distanceM),
            nature: sortie.natureChiffres,
            texte: remplir(t.point, {
              distance: nom,
              temps: formaterTemps(sortie.dureeS),
              allure: allureDe(sortie),
              date: formaterDateLongue(sortie.date, langue),
            }),
          },
        ]
      : []),
    ...(estime ? [pointEstime(metres, nom, estime, langue)] : []),
  ]);

  return (
    <section aria-labelledby="temps-titre">
      <h2 id="temps-titre">{t.titre}</h2>
      {points.length > 1 ? <GrapheDesTemps points={points} langue={langue} /> : null}
      {estimation ? (
        <p>
          {remplir(t.reference, {
            km: formaterKm(estimation.performance.distanceM, langue),
            temps: formaterTemps(estimation.performance.dureeS),
            date: formaterDateLongue(estimation.performance.date, langue),
          })}{' '}
          {estimation.temps.some(({ temps: estime }) => estime.methode === 'riegel-marathon') ? t.marathon : null}
        </p>
      ) : (
        <p>{t.aucuneEstimation}</p>
      )}
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="temps-legende">
        <table className="table table--compare">
          <caption id="temps-legende" className="visually-hidden">
            {t.legende}
          </caption>
          <thead>
            <tr>
              <th scope="col">{t.colonnes.distance}</th>
              <th scope="col">{t.colonnes.meilleur}</th>
              {estimation ? <th scope="col">{t.colonnes.estime}</th> : null}
            </tr>
          </thead>
          <tbody>
            {lignes.map(({ id, nom, sortie, estime }) => (
              <tr key={id}>
                <th scope="row">{nom}</th>
                <td>
                  {sortie ? (
                    <Lien href={`/mon-espace/sorties/${sortie.id}`}>
                      <Nombre nature={sortie.natureChiffres} langue={langue}>
                        {remplir(t.le, {
                          temps: formaterTemps(sortie.dureeS),
                          date: formaterDateLongue(sortie.date, langue),
                        })}
                      </Nombre>
                    </Lien>
                  ) : (
                    <span className="muted">{t.aucun}</span>
                  )}
                </td>
                {estimation ? (
                  <td>
                    {estime ? (
                      <Nombre nature="estimee" langue={langue}>
                        {remplir(t.entre, { bas: formaterTemps(estime.basse), haut: formaterTemps(estime.haute) })}
                      </Nombre>
                    ) : null}
                  </td>
                ) : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
