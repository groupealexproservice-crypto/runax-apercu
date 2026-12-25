import type { ReactNode } from 'react';

/** Tableau : il défile dans son cadre sur un téléphone, au doigt comme au clavier. */
export function Tableau({
  id,
  legende,
  colonnes,
  children,
}: {
  id: string;
  legende: string;
  colonnes: readonly string[];
  children: ReactNode;
}) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={id}>
      <table className="table table--dates table--noms">
        <caption id={id}>{legende}</caption>
        <thead>
          <tr>
            {colonnes.map((colonne) => (
              <th key={colonne} scope="col">
                {colonne}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>{children}</tbody>
      </table>
    </div>
  );
}
