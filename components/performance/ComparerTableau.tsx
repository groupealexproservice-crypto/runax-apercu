import type { ReactNode } from 'react';
import { ChampChoix } from '@/components/ui/Champs';

/** Deux listes et un bouton : ce qu'on compare se lit dans l'adresse. Rendu serveur, sans script. */
export function ComparerChoix({
  quoi,
  champs,
  options,
  choisir,
  voir,
}: {
  quoi: string;
  champs: readonly { nom: string; label: string; defaut: string }[];
  options: { valeur: string; libelle: string }[];
  choisir: string;
  voir: string;
}) {
  return (
    <form method="get" action="#resultat" className="form" noValidate>
      <input type="hidden" name="quoi" value={quoi} />
      {champs.map(({ nom, label, defaut }) => (
        <ChampChoix
          key={nom}
          id={`comparer-${nom}`}
          nom={nom}
          label={label}
          defaut={defaut}
          options={[{ valeur: '', libelle: choisir }, ...options]}
        />
      ))}
      <div className="btn-row">
        <button className="btn btn--primary" type="submit">
          {voir}
        </button>
      </div>
    </form>
  );
}

/** Deux colonnes côte à côte, la plus ancienne d'abord. */
export function ComparerTableau({
  legende,
  mesure,
  colonnes,
  lignes,
}: {
  legende: string;
  mesure: string;
  colonnes: readonly [ReactNode, ReactNode];
  lignes: readonly { cle: string; libelle: string; nature?: string; valeurs: readonly [string, string] }[];
}) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="comparer-legende">
      <table className="table table--dates">
        <caption id="comparer-legende">{legende}</caption>
        <thead>
          <tr>
            <th scope="col">{mesure}</th>
            <th scope="col">{colonnes[0]}</th>
            <th scope="col">{colonnes[1]}</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map(({ cle, libelle, nature, valeurs }) => (
            <tr key={cle}>
              <th scope="row">
                {libelle}
                {nature ? <small className="nature-lab">{nature}</small> : null}
              </th>
              <td>{valeurs[0]}</td>
              <td>{valeurs[1]}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
