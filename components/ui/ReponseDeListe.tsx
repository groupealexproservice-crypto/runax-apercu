'use client';

import { useEffect, useId, useRef } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Réponse d'un geste qui retire une ligne de sa liste. La ligne partie, le bouton qui avait le focus n'existe plus : la
 * réponse le reçoit, et se montre à l'écran.
 */
export function ReponseDeListe({ etat }: { etat: EtatForm }) {
  const cadre = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (etat.message) cadre.current?.focus();
  }, [etat]);
  return (
    <div ref={cadre} tabIndex={-1} className="reponse-de-liste">
      <MessageForm etat={etat} id={id} />
    </div>
  );
}
