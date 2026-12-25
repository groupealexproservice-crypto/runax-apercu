'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Geste sur lequel on ne revient pas, en deux temps : le volet s'ouvre sur ce qui va se passer, puis le bouton agit. Un
 * refus se lit dans le volet. `etat` et `envoyer` viennent du parent quand sa liste perd la ligne qui porte ce geste.
 */
export function GesteConfirme({
  action,
  champs,
  titre,
  avertissement,
  bouton,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  /** Champs cachés envoyés avec le geste. */
  champs: Readonly<Record<string, string>>;
  titre: string;
  avertissement: string;
  bouton: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  return (
    <VoletDeGeste
      envoyer={envoyer}
      enCours={enCours}
      etat={etat}
      champs={champs}
      titre={titre}
      avertissement={avertissement}
      bouton={bouton}
    />
  );
}

export function VoletDeGeste({
  envoyer,
  enCours,
  etat = {},
  champs,
  titre,
  avertissement,
  bouton,
}: {
  envoyer: (formData: FormData) => void;
  enCours: boolean;
  etat?: EtatForm;
  champs: Readonly<Record<string, string>>;
  titre: string;
  avertissement: string;
  bouton: string;
}) {
  const id = useId();
  return (
    <details className="signalement">
      <summary>{titre}</summary>
      <form action={envoyer} className="form">
        {Object.entries(champs).map(([nom, valeur]) => (
          <input key={nom} type="hidden" name={nom} value={valeur} />
        ))}
        <p className="field__hint" id={id}>
          {avertissement}
        </p>
        <MessageForm etat={etat} id={`${id}-message`} />
        <div className="btn-row">
          <button className="btn btn--ghost" type="submit" disabled={enCours} aria-describedby={id}>
            {bouton}
          </button>
        </div>
      </form>
    </details>
  );
}
