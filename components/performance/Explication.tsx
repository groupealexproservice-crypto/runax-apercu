/**
 * D'où vient une lecture : ce qui a été lu, la période, la méthode et les limites, repliés sous la valeur. Même forme
 * pour tous les moteurs. Le titre est propre à chaque moteur : deux boutons d'une page ne portent pas le même nom.
 *
 * Un chiffre de moteur dit aussi ce qu'il est : `Chiffres` l'écrit au-dessus d'un groupe, `nature` à côté d'une ligne.
 */
import type { PropsWithChildren } from 'react';
import type { NatureSortie } from '@/lib/intelligence/contrat';

/** Nature d'un chiffre et le mot qui la dit dans la langue de la page. `regle` : nombre fixé d'avance par une méthode. */
export interface NatureDite {
  code: NatureSortie | 'regle';
  mot: string;
}

export interface FaitExplique {
  nom: string;
  valeur: string | readonly string[];
  nature?: NatureDite | null;
}

const Mot = ({ nature }: { nature: NatureDite }) => <span className="badge badge--neutral">{nature.mot}</span>;

/** Des chiffres d'une même nature, dite au-dessus d'eux. Sans nature, rien n'est annoncé : il n'y a pas de chiffre. */
export function Chiffres({ nature, children }: PropsWithChildren<{ nature: NatureDite | null }>) {
  if (nature === null) return children;
  return (
    <div className="chiffres" data-nature={nature.code}>
      <Mot nature={nature} />
      {children}
    </div>
  );
}

export function Explication({ titre, faits }: { titre: string; faits: readonly FaitExplique[] }) {
  return (
    <details className="signalement">
      <summary>{titre}</summary>
      <dl className="explication">
        {faits.map(({ nom, valeur, nature }) => (
          <div key={nom} data-nature={nature?.code}>
            <dt>
              {nom}
              {nature ? (
                <>
                  {' '}
                  <Mot nature={nature} />
                </>
              ) : null}
            </dt>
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
