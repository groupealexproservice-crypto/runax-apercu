'use client';

import { useActionState } from 'react';
import { actionSignalerSocial } from '@/lib/actions/social';
import { MOTIFS_SIGNALEMENT } from '@/lib/domain/communaute';

export function FormulaireSignalement({
  cibleType,
  cibleId,
}: {
  cibleType: 'club' | 'challenge' | 'evenement';
  cibleId: string;
}) {
  const [etat, envoyer] = useActionState(actionSignalerSocial, {});
  return (
    <form action={envoyer} className="form">
      <input type="hidden" name="cibleType" value={cibleType} />
      <input type="hidden" name="cibleId" value={cibleId} />
      <label>
        Raison
        <select name="motif" required defaultValue="">
          <option value="" disabled>
            Choisir
          </option>
          {MOTIFS_SIGNALEMENT.map((motif) => (
            <option key={motif.id} value={motif.id}>
              {motif.libelle}
            </option>
          ))}
        </select>
      </label>
      <label>
        Précision
        <textarea name="precision" maxLength={500} />
      </label>
      {etat.message ? <p role={etat.reussi ? 'status' : 'alert'}>{etat.message}</p> : null}
      <button className="btn btn--ghost" type="submit">
        Signaler
      </button>
    </form>
  );
}
