/**
 * D'où vient une lecture : ce qui a été lu, la période, la méthode et les limites, repliés sous la valeur. Même forme
 * pour tous les moteurs. Le titre est propre à chaque moteur : deux boutons d'une page ne portent pas le même nom.
 */
export interface FaitExplique {
  nom: string;
  valeur: string;
}

export function Explication({
  titre,
  faits,
  raisons = [],
}: {
  titre: string;
  faits: readonly FaitExplique[];
  raisons?: readonly string[];
}) {
  return (
    <details className="signalement">
      <summary>{titre}</summary>
      <dl className="explication">
        {faits.map((fait) => (
          <div key={fait.nom}>
            <dt>{fait.nom}</dt>
            <dd>{fait.valeur}</dd>
          </div>
        ))}
      </dl>
      {raisons.length === 0 ? null : (
        <ul>
          {raisons.map((raison) => (
            <li key={raison}>{raison}</li>
          ))}
        </ul>
      )}
    </details>
  );
}
