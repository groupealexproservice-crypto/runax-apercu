'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Bouton d'une décision de coaching, sans autre saisie : accorder, retirer, publier, accepter…
 * Les champs cachés transmettent l'identifiant de la cible. Le résultat est annoncé aux lecteurs d'écran.
 */
export function BoutonCoaching({
  action,
  champs,
  libelle,
  variante = 'primaire',
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  champs: Record<string, string>;
  libelle: string;
  variante?: 'primaire' | 'secondaire';
}) {
  const [etat, formAction, enCours] = useActionState(action, {});
  const id = useId();

  return (
    <form action={formAction} className="form">
      {Object.entries(champs).map(([nom, valeur]) => (
        <input key={nom} type="hidden" name={nom} value={valeur} />
      ))}
      <button
        type="submit"
        className={`btn btn--sm ${variante === 'primaire' ? 'btn--primary' : 'btn--ghost'}`}
        disabled={enCours}
      >
        {libelle}
      </button>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
