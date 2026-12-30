'use client';

export function RapportImprimer({ libelle }: { libelle: string }) {
  return (
    <button type="button" className="btn btn--ghost" onClick={() => window.print()}>
      {libelle}
    </button>
  );
}
