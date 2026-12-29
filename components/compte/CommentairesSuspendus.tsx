'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { effacerCommentairesSuspendus, remettreCommentairesSuspendus } from '@/lib/actions/commentaires-suspendus';
import { accorder } from '@/lib/i18n/remplir';
import { textesConfidentialite } from '@/lib/i18n/textes/confidentialite';

/**
 * Commentaires suspendus par la reprise d'une sauvegarde : leur auteur les remet tous, ou les efface tous. Rien ne
 * s'affiche s'il n'en a pas ; après un geste, la réponse reste seule à l'écran.
 */
export function CommentairesSuspendus({ nombre }: { nombre: number }) {
  const id = useId();
  const langue = useLangue();
  const t = textesConfidentialite[langue].commentairesSuspendus;
  const [remise, remettre, remiseEnCours] = useActionState(remettreCommentairesSuspendus, {});
  const [effacement, effacer, effacementEnCours] = useActionState(effacerCommentairesSuspendus, {});
  if (nombre === 0 && !remise.message && !effacement.message) return null;
  const enCours = remiseEnCours || effacementEnCours;

  return (
    <section aria-labelledby="suspendus-titre">
      <h2 id="suspendus-titre">{t.titre}</h2>
      {nombre > 0 ? (
        <>
          <p>
            <strong>{accorder(t.nombre, nombre, langue)}</strong> {t.texte}
          </p>
          <form action={remettre} className="form">
            <p className="small">{t.remettreTexte}</p>
            <div className="btn-row">
              <button type="submit" className="btn btn--primary" disabled={enCours}>
                {t.remettre}
              </button>
            </div>
          </form>
          <form action={effacer} className="form">
            <p className="small">{t.effacerTexte}</p>
            <div className="btn-row">
              <button type="submit" className="btn btn--ghost" disabled={enCours}>
                {t.effacer}
              </button>
            </div>
          </form>
        </>
      ) : null}
      <MessageForm etat={remise} id={`${id}-message-remise`} />
      <MessageForm etat={effacement} id={`${id}-message-effacement`} />
    </section>
  );
}
