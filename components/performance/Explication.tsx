/**
 * D'où vient une lecture : ce qui a été lu, la période, la méthode et les limites, repliés sous la valeur. Même forme
 * pour tous les moteurs. Le titre est propre à chaque moteur : deux boutons d'une page ne portent pas le même nom.
 */
export interface FaitExplique {
  nom: string;
  valeur: string | readonly string[];
}

export function Explication({ titre, faits }: { titre: string; faits: readonly FaitExplique[] }) {
  return (
    <details className="signalement">
      <summary>{titre}</summary>
      <dl className="explication">
        {faits.map(({ nom, valeur }) => (
          <div key={nom}>
            <dt>{nom}</dt>
            <dd>
              {typeof valeur === 'string' ? (
                valeur
              ) : (
                <ul>
                  {valeur.map((ligne) => (
                    <li key={ligne}>{ligne}</li>
                  ))}
                </ul>
              )}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
