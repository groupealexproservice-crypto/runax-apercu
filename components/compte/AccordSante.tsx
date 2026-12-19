'use client';

import { useActionState, useId } from 'react';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { donnerAccordSante, retirerAccordSante } from '@/lib/actions/consentements';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';

const TEXTE = TEXTES_CONSENTEMENT.sante;

/**
 * Accord « sante » (fréquence cardiaque des sorties importées) : texte complet, case à cocher, puis retrait possible à
 * tout moment. Le retrait efface les valeurs gardées.
 */
export function AccordSante({
  accordeLe,
  aJour,
  sortiesConcernees,
}: {
  /** Date lisible de l'accord actif, ou null. */
  accordeLe: string | null;
  /** L'accord actif porte sur la version actuelle du texte. */
  aJour: boolean;
  /** Nombre de sorties qui portent une fréquence cardiaque. */
  sortiesConcernees: number;
}) {
  const id = useId();
  const [etatAccord, actionAccord, accordEnCours] = useActionState(donnerAccordSante, {});
  const [etatRetrait, actionRetrait, retraitEnCours] = useActionState(retirerAccordSante, {});
  const e = etatAccord.erreurs ?? {};

  return (
    <div className="outil">
      <section className="callout" aria-labelledby={`${id}-texte`}>
        <h3 id={`${id}-texte`} style={{ margin: 0 }}>
          {TEXTE.titre}
        </h3>
        <p className="small" style={{ marginBottom: 0 }}>
          {TEXTE.texte}
        </p>
      </section>

      {accordeLe ? (
        <p>
          <strong>Accord donné le {accordeLe}.</strong>{' '}
          {sortiesConcernees > 0
            ? `${sortiesConcernees} sortie${sortiesConcernees > 1 ? 's portent' : ' porte'} une fréquence cardiaque.`
            : 'Aucune sortie ne porte encore de fréquence cardiaque.'}
        </p>
      ) : (
        <p>
          <strong>Aucun accord.</strong> La fréquence cardiaque de vos fichiers n’est pas gardée.
        </p>
      )}

      {accordeLe && !aJour ? (
        <p className="callout callout--warn">
          Le texte a changé depuis votre accord. Relisez-le : pour que vos prochains imports gardent la fréquence
          cardiaque, donnez de nouveau votre accord.
        </p>
      ) : null}

      {!accordeLe || !aJour ? (
        <form action={actionAccord} className="form">
          <ChampCase
            id={`${id}-accord`}
            nom="accord"
            label="J’accepte que BENEX ATHLETIC garde la fréquence cardiaque de mes sorties importées, aux conditions ci-dessus."
            erreur={e.accord}
          />
          <div className="btn-row">
            <button type="submit" className="btn btn--primary" disabled={accordEnCours}>
              Donner mon accord
            </button>
          </div>
          <MessageForm etat={etatAccord} id={`${id}-message-accord`} />
        </form>
      ) : (
        <MessageForm etat={etatAccord} id={`${id}-message-accord`} />
      )}

      {accordeLe ? (
        <form action={actionRetrait} className="form">
          <p className="small">
            Retirer l’accord efface tout de suite la fréquence cardiaque de toutes vos sorties. Les sorties elles-mêmes
            restent dans votre journal.
          </p>
          <div className="btn-row">
            <button type="submit" className="btn btn--ghost" disabled={retraitEnCours}>
              Retirer mon accord
            </button>
          </div>
          <MessageForm etat={etatRetrait} id={`${id}-message-retrait`} />
        </form>
      ) : (
        <MessageForm etat={etatRetrait} id={`${id}-message-retrait`} />
      )}
    </div>
  );
}
