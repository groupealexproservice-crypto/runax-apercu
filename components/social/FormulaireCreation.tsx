'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Création ou modification d'un club, d'un challenge ou d'un événement. Les champs viennent de la page ; la réponse,
 * ou le refus, s'affiche au-dessus du bouton, dans la langue de la page.
 */
export function FormulaireCreation({
  action,
  children,
  libelle,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  children: React.ReactNode;
  libelle: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const id = useId();
  return (
    <form action={envoyer} className="form" noValidate>
      {children}
      <MessageForm etat={etat} id={`${id}-message`} />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {libelle}
      </button>
    </form>
  );
}

/** Suppression par la personne qui a créé le contenu : l'avertissement est lu avant le bouton. */
export function BoutonSuppression({
  action,
  champ,
  id,
  libelle,
  avertissement,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  champ: 'clubId' | 'challengeId' | 'evenementId';
  id: string;
  libelle: string;
  avertissement: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const idAvertissement = useId();
  return (
    <form action={envoyer} className="form">
      <input type="hidden" name={champ} value={id} />
      <p className="small" id={idAvertissement}>
        {avertissement}
      </p>
      <MessageForm etat={etat} id={`${idAvertissement}-message`} />
      <button className="btn btn--ghost" type="submit" disabled={enCours} aria-describedby={idAvertissement}>
        {libelle}
      </button>
    </form>
  );
}
