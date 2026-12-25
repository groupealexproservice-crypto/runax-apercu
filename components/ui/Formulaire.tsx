'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

type Action = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;

/**
 * Formulaire qui garde ce qui était écrit : `v` part de `valeurs`, puis reprend celles que l'action renvoie avec son
 * refus, lu sous son champ (`e`).
 */
export function useFormulaire<T extends Record<string, string>>(action: Action, valeurs: T) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const id = useId();
  const v: T = { ...valeurs, ...etat.valeurs };
  return { cadre: { etat, envoyer, enCours, id }, id, v, e: etat.erreurs ?? {} };
}

export function Cadre({
  cadre: { etat, envoyer, enCours, id },
  libelle,
  children,
}: {
  cadre: { etat: EtatForm; envoyer: (formData: FormData) => void; enCours: boolean; id: string };
  libelle: string;
  children: ReactNode;
}) {
  return (
    <form action={envoyer} className="form" noValidate>
      {children}
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {libelle}
        </button>
      </div>
    </form>
  );
}
