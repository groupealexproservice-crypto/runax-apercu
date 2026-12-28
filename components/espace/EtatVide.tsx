import type { ReactNode } from 'react';
import { Icone } from '@/components/espace/Icone';
import type { CleEspaceMembre } from '@/lib/navigation-membre';

/**
 * Un espace encore vide : ce qui manque (la première phrase de `texte`), ce qui viendra (la suite), puis les actions qui
 * le remplissent.
 */
export function EtatVide({
  espace,
  texte,
  suite,
  children,
}: {
  espace: CleEspaceMembre;
  texte: string;
  suite?: string;
  children?: ReactNode;
}) {
  const [manque = texte, ...reste] = texte.split(/(?<=[.!?])\s+/);
  return (
    <div className="etat-vide">
      <Icone de={espace} />
      <p>
        <strong>{manque}</strong> {[...reste, suite].filter(Boolean).join(' ')}
      </p>
      {children ? <div className="btn-row">{children}</div> : null}
    </div>
  );
}
