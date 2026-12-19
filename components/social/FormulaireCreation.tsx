'use client';

import { useActionState } from 'react';
import type { EtatForm } from '@/lib/actions/formulaire';

export function FormulaireCreation({
  action,
  children,
  libelle,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  children: React.ReactNode;
  libelle: string;
}) {
  const [etat, envoyer] = useActionState(action, {});
  return (
    <form action={envoyer} className="form">
      {children}
      {etat.message ? <p role="alert">{etat.message}</p> : null}
      <button className="btn btn--primary" type="submit">
        {libelle}
      </button>
    </form>
  );
}
