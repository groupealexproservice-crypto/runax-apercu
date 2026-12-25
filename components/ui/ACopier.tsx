'use client';

import { useId, useRef, useState } from 'react';

/** Un lien ou un code à recopier. Le bouton le copie ; s'il ne le peut pas, il le sélectionne et le dit. */
export function ACopier({
  valeur,
  libelle,
  textes,
}: {
  valeur: string;
  libelle: string;
  textes: { copier: string; copie: string; aCopier: string };
}) {
  const champ = useRef<HTMLInputElement>(null);
  const [issue, setIssue] = useState<'copie' | 'aCopier' | null>(null);
  const id = useId();
  const copier = async () => {
    try {
      await navigator.clipboard.writeText(valeur);
      setIssue('copie');
    } catch {
      champ.current?.select();
      setIssue('aCopier');
    }
  };
  return (
    <div className="field">
      <label htmlFor={id}>{libelle}</label>
      <input
        ref={champ}
        id={id}
        className="input"
        type="text"
        readOnly
        value={valeur}
        onFocus={(e) => e.currentTarget.select()}
      />
      <div className="btn-row">
        <button type="button" className="btn btn--primary btn--sm" onClick={copier}>
          {textes.copier}
        </button>
        <span role="status">{issue ? textes[issue] : null}</span>
      </div>
    </div>
  );
}
