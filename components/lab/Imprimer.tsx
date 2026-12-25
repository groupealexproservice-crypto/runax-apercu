'use client';

/** Ouvre l'impression du navigateur, qui sait aussi enregistrer en PDF. */
export function Imprimer({ libelle }: { libelle: string }) {
  return (
    <button type="button" className="btn btn--primary" onClick={() => window.print()}>
      {libelle}
    </button>
  );
}
