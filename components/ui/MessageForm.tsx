'use client';

import { useEffect, useRef } from 'react';
import type { EtatForm } from '@/lib/actions/formulaire';

/**
 * Message global d'un formulaire : succès (annonce polie) ou erreur (annonce immédiate). La réponse à un envoi vient à
 * l'écran, parce que le bouton pressé est souvent loin en dessous. Un avis déjà là à l'ouverture ne fait pas bouger la page.
 */
export function MessageForm({ etat, id }: { etat: EtatForm; id: string }) {
  const message = useRef<HTMLParagraphElement>(null);
  const dejaLa = useRef(etat.message !== undefined);
  useEffect(() => {
    if (!dejaLa.current) message.current?.scrollIntoView({ block: 'nearest' });
  }, [etat]);
  if (!etat.message) return null;
  const ok = etat.reussi === true;
  return (
    <p
      ref={message}
      id={id}
      className={`form-status ${ok ? 'form-status--ok' : 'form-status--error'}`}
      role={ok ? 'status' : 'alert'}
    >
      {etat.message}
    </p>
  );
}
