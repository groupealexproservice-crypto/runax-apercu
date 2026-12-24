'use client';

import { useActionState, useId } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Rejoindre ou quitter un club, un challenge ou un événement. Un refus (limite atteinte, contenu plus disponible…)
 * s'affiche sous le bouton, dans la langue de la page : rien n'échoue en silence. L'orange invite à rejoindre ; partir
 * garde un bouton simple.
 */
export function BoutonAdhesion({
  action,
  champ,
  id,
  inscrit,
  libelleRejoindre,
  libelleQuitter,
}: {
  action: (etat: EtatForm, formData: FormData) => Promise<EtatForm>;
  champ: 'clubId' | 'challengeId' | 'evenementId';
  id: string;
  inscrit: boolean;
  libelleRejoindre: string;
  libelleQuitter: string;
}) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const idMessage = useId();
  return (
    <form action={envoyer}>
      <input type="hidden" name={champ} value={id} />
      <button
        className={`btn ${inscrit ? 'btn--ghost' : 'btn--primary'}`}
        type="submit"
        name="geste"
        value={inscrit ? 'quitter' : 'rejoindre'}
        disabled={enCours}
        aria-describedby={etat.message ? idMessage : undefined}
      >
        {inscrit ? libelleQuitter : libelleRejoindre}
      </button>
      <MessageForm etat={etat} id={idMessage} />
    </form>
  );
}
