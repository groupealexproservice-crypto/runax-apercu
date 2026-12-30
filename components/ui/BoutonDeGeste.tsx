'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Geste d'un seul bouton, qui agit dès qu'on le presse. Sa réussite se voit sur la page refaite ; le message ne paraît
 * que si le geste n'a pas pu se faire, ou si l'on ne sait pas s'il s'est fait.
 */
export function BoutonDeGeste({
  action,
  champs = {},
  className,
  enLigne = false,
  devant,
  children,
  ...bouton
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  /** Champs cachés envoyés avec le geste. */
  champs?: Readonly<Record<string, string>>;
  /** Classe du bouton. */
  className: string;
  /** Le bouton occupe une ligne de la page, avec ce qui le précède (`devant`). */
  enLigne?: boolean;
  devant?: ReactNode;
  children: ReactNode;
  'aria-label'?: string;
  'aria-pressed'?: boolean;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const id = useId();
  return (
    <>
      <form action={envoyer} className={enLigne ? 'ligne-formulaire' : undefined}>
        {Object.entries(champs).map(([nom, valeur]) => (
          <input key={nom} type="hidden" name={nom} value={valeur} />
        ))}
        {devant}
        <button type="submit" className={className} disabled={enCours} {...bouton}>
          {children}
        </button>
      </form>
      <MessageForm etat={etat} id={`${id}-message`} />
    </>
  );
}
