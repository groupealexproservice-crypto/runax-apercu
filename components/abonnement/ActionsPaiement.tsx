'use client';

import { useActionState } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { commencerAbonnement, ouvrirPortail } from '@/lib/actions/abonnement';

/** Boutons réels de paiement. La page ne les affiche que lorsque le paiement est ouvert. */
export function ActionsPaiement({
  afficherPaiement,
  portail,
  libellePayer,
  libellePortail,
}: {
  afficherPaiement: boolean;
  portail: boolean;
  libellePayer: string;
  libellePortail: string;
}) {
  const [etat, payer, enCours] = useActionState(commencerAbonnement, {});
  const [etatPortail, gerer, portailEnCours] = useActionState(ouvrirPortail, {});
  return (
    <div className="btn-row">
      {afficherPaiement ? (
        <form action={payer}>
          <MessageForm etat={etat} id="paiement-message" />
          <button type="submit" className="btn btn--primary" disabled={enCours}>
            {enCours ? '…' : libellePayer}
          </button>
        </form>
      ) : null}
      {portail ? (
        <form action={gerer}>
          <MessageForm etat={etatPortail} id="portail-message" />
          <button type="submit" className="btn btn--ghost" disabled={portailEnCours}>
            {portailEnCours ? '…' : libellePortail}
          </button>
        </form>
      ) : null}
    </div>
  );
}
