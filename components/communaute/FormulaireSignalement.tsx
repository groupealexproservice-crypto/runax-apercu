'use client';

import { useActionState, useId } from 'react';
import { ChampChoix, ChampZone, MessageForm } from '@/components/ui/Champs';
import { signalerContenu } from '@/lib/actions/communaute';
import { MOTIFS_SIGNALEMENT, PRECISION_MAX } from '@/lib/domain/communaute';

/** Signalement replié : rien n'est envoyé sans que la personne ait choisi une raison. */
export function FormulaireSignalement({
  cibleType,
  cibleId,
  sortieId,
  libelle,
}: {
  cibleType: 'sortie' | 'commentaire' | 'membre';
  cibleId: string;
  sortieId?: string;
  libelle: string;
}) {
  const [etat, action, enCours] = useActionState(signalerContenu, {});
  const id = useId();
  const e = etat.erreurs ?? {};

  return (
    <details className="signalement">
      <summary>Signaler {libelle}</summary>
      <form action={action} className="form" noValidate>
        <input type="hidden" name="cibleType" value={cibleType} />
        <input type="hidden" name="cibleId" value={cibleId} />
        {sortieId ? <input type="hidden" name="sortieId" value={sortieId} /> : null}
        <MessageForm etat={etat} id={`${id}-message`} />
        <ChampChoix
          id={`${id}-motif`}
          nom="motif"
          label="Raison du signalement"
          options={MOTIFS_SIGNALEMENT.map((m) => ({ valeur: m.id, libelle: m.libelle }))}
        />
        <ChampZone
          id={`${id}-precision`}
          nom="precision"
          label="Précisions (obligatoires si « Autre raison »)"
          defaut={etat.valeurs?.precision ?? ''}
          erreur={e.precision}
          maxLength={PRECISION_MAX}
          rows={2}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--ghost btn--sm" disabled={enCours}>
            {enCours ? 'Envoi…' : 'Envoyer le signalement'}
          </button>
        </div>
      </form>
    </details>
  );
}
