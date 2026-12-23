'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampZone, MessageForm } from '@/components/ui/Champs';
import { signalerContenu } from '@/lib/actions/communaute';
import { MOTIFS_SIGNALEMENT, PRECISION_MAX, libelleMotif } from '@/lib/domain/communaute';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import type { TypeCible } from '@/lib/serveur/modele';

/**
 * Signalement replié : rien n'est envoyé sans que la personne ait choisi une raison, aucune n'est présélectionnée. Après
 * un refus, la raison choisie et les précisions restent, et chaque erreur est sous son champ.
 */
export function FormulaireSignalement({
  cibleType,
  cibleId,
  sortieId,
}: {
  cibleType: TypeCible;
  cibleId: string;
  sortieId?: string;
}) {
  const [etat, action, enCours] = useActionState(signalerContenu, {});
  const id = useId();
  const langue = useLangue();
  const t = textesCommunaute[langue].signalement;
  const e = etat.erreurs ?? {};

  return (
    <details className="signalement">
      <summary>{t.titres[cibleType]}</summary>
      <form action={action} className="form" noValidate>
        <input type="hidden" name="cibleType" value={cibleType} />
        <input type="hidden" name="cibleId" value={cibleId} />
        {sortieId ? <input type="hidden" name="sortieId" value={sortieId} /> : null}
        <MessageForm etat={etat} id={`${id}-message`} />
        <ChampChoix
          id={`${id}-motif`}
          nom="motif"
          label={t.raison}
          defaut={etat.valeurs?.motif}
          erreur={e.motif}
          requis
          options={[
            { valeur: '', libelle: t.choisir },
            ...MOTIFS_SIGNALEMENT.map((m) => ({ valeur: m.id, libelle: libelleMotif(m.id, langue) })),
          ]}
        />
        <ChampZone
          id={`${id}-precision`}
          nom="precision"
          label={t.precision}
          defaut={etat.valeurs?.precision ?? ''}
          erreur={e.precision}
          maxLength={PRECISION_MAX}
          rows={2}
        />
        <div className="btn-row">
          <button type="submit" className="btn btn--ghost btn--sm" disabled={enCours}>
            {enCours ? t.enCours : t.bouton}
          </button>
        </div>
      </form>
    </details>
  );
}
