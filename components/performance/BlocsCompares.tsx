import { ecartLisible, periodeEnClair, valeurLisible } from './RapportLibelles';
import type { Locale } from '@/lib/i18n/locales';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { periodesComparables, type ComparaisonBlocs } from '@/lib/performance-lab/blocs';
import { lignesDesBlocs } from '@/lib/performance-lab/rapports-lignes';

/** Deux périodes côte à côte. Pas finies ou vides, elles ne se comparent pas : la raison est dite et l'écart n'est pas là. */
export function BlocsCompares({ blocs, langue }: { blocs: ComparaisonBlocs; langue: Locale }) {
  const { blocs: t, natures } = textesRapports[langue];
  const { avant, apres, reserves } = blocs;
  const comparables = periodesComparables(reserves);
  return (
    <>
      {reserves.length > 0 ? (
        <div className={comparables ? 'callout' : 'callout callout--warn'}>
          {comparables ? null : (
            <p>
              <strong>{t.nonComparables}</strong>
            </p>
          )}
          {reserves.map((reserve) => (
            <p key={reserve}>{t.reserves[reserve]}</p>
          ))}
        </div>
      ) : null}
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="blocs-legende">
        <table className="table table--dates">
          <caption id="blocs-legende">{t.legende}</caption>
          <thead>
            <tr>
              <th scope="col">{t.mesure}</th>
              <th scope="col">{periodeEnClair(avant.debut, avant.fin, langue)}</th>
              <th scope="col">{periodeEnClair(apres.debut, apres.fin, langue)}</th>
              {comparables ? <th scope="col">{t.ecart}</th> : null}
            </tr>
          </thead>
          <tbody>
            {lignesDesBlocs(blocs).map((ligne) => (
              <tr key={ligne.cle}>
                <th scope="row">
                  {t.lignes[ligne.cle]}
                  {ligne.nature ? <small className="nature-lab">{natures[ligne.nature]}</small> : null}
                </th>
                <td>{valeurLisible(ligne.sorte, ligne.avant, langue)}</td>
                <td>{valeurLisible(ligne.sorte, ligne.apres, langue)}</td>
                {comparables ? <td>{ecartLisible(ligne, langue)}</td> : null}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{t.aide}</p>
    </>
  );
}
