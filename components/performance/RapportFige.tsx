import { BlocsCompares } from './BlocsCompares';
import { valeurLisible } from './RapportLibelles';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { libelleProtocole } from '@/lib/i18n/textes/performance';
import type { ContenuRapport } from '@/lib/performance-lab/rapports';
import { natureCommune } from '@/lib/performance-lab/rapports-lignes';

/** Le contenu d'un rapport, le même pour la personne et pour son coach. */
export function RapportFige({ contenu, langue }: { contenu: ContenuRapport | null; langue: Locale }) {
  const { rapport: t, natures } = textesRapports[langue];
  if (!contenu) {
    return (
      <p className="form-status form-status--error" role="alert">
        {t.illisible}
      </p>
    );
  }
  const { blocs, semaines, temps, tests, donnees } = contenu;
  const nature = natureCommune([blocs.apres]);
  return (
    <>
      <section aria-labelledby="resume-titre">
        <h2 id="resume-titre">{t.resume}</h2>
        <BlocsCompares blocs={blocs} langue={langue} />
      </section>
      <section aria-labelledby="semaines-titre">
        <h2 id="semaines-titre">{t.semaines}</h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="semaines-titre">
          <table className="table table--dates">
            {nature ? <caption>{t.natureSemaines[nature]}</caption> : null}
            <thead>
              <tr>
                {(['semaine', 'distance', 'courses', 'seances', 'charge'] as const).map((colonne) => (
                  <th key={colonne} scope="col">
                    {t.colonnes[colonne]}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {semaines.map((semaine) => (
                <tr key={semaine.debut}>
                  <th scope="row">{formaterDateLongue(semaine.debut, langue)}</th>
                  <td>{valeurLisible('metres', semaine.distanceM, langue)}</td>
                  <td>{formaterEntier(semaine.courses, langue)}</td>
                  <td>{formaterEntier(semaine.seances, langue)}</td>
                  <td>{valeurLisible('nombre', semaine.charge, langue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="temps-titre">
        <h2 id="temps-titre">{t.temps}</h2>
        {temps.length === 0 ? (
          <p>{t.aucunTemps}</p>
        ) : (
          <ul className="liste-simple">
            {temps.map((x) => (
              <li key={x.distance}>
                <strong>{nomDeDistance(x.distance, langue)}</strong> · {formaterTemps(x.dureeS)} ·{' '}
                {formaterDateLongue(x.date, langue)} · {natures[x.nature]}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="tests-titre">
        <h2 id="tests-titre">{t.tests}</h2>
        {tests.length === 0 ? (
          <p>{t.aucunTest}</p>
        ) : (
          <ul className="liste-simple">
            {tests.map((x, rang) => (
              <li key={rang}>
                <strong>{libelleProtocole(x.protocole, langue)}</strong> · {formaterDateLongue(x.date, langue)} ·{' '}
                {formaterKm(x.distanceM, langue)}
                {'\u00a0'}km · {formaterTemps(x.dureeS)} · {x.valideHumain ? t.valide : t.aValider}
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="donnees-titre">
        <h2 id="donnees-titre">{t.donnees}</h2>
        <ul className="liste-simple">
          <li>{accorder(t.courses, donnees.courses, langue)}</li>
          {donnees.sansEffort > 0 ? <li>{accorder(t.sansEffort, donnees.sansEffort, langue)}</li> : null}
          {donnees.sansTerrain > 0 ? <li>{accorder(t.sansTerrain, donnees.sansTerrain, langue)}</li> : null}
          <li>{t.exclus}</li>
        </ul>
        <p className="small">{t.mention}</p>
      </section>
    </>
  );
}
