'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, MessageForm } from '@/components/ui/Champs';
import { deciderAlerteCoach } from '@/lib/actions/pilotage';
import { MOTIFS_IGNORE, libelleMotifIgnore } from '@/lib/domain/pilotage';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';

/**
 * Décision du coach sur une alerte : valider, ajuster ou ignorer avec un motif. Ce que fait chaque bouton est expliqué
 * au-dessus de la liste (« alertes.explication »). Le motif envoyé reste le texte français, seule valeur gardée.
 */
export function DecisionAlerte({ alerteId }: { alerteId: string }) {
  const [etat, action, enCours] = useActionState(deciderAlerteCoach, {});
  const id = useId();
  const langue = useLangue();
  const t = textesEspaceCoach[langue].alertes;
  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="alerteId" value={alerteId} />
      <div className="btn-row">
        <button className="btn btn--sm btn--primary" type="submit" name="decision" value="validee" disabled={enCours}>
          {t.valider}
        </button>
        <button className="btn btn--sm btn--ghost" type="submit" name="decision" value="ajustee" disabled={enCours}>
          {t.ajuster}
        </button>
      </div>
      <ChampChoix
        id={`${id}-motif`}
        nom="note"
        label={t.motif}
        defaut={etat.valeurs?.note}
        options={[
          { valeur: '', libelle: t.choisir },
          ...MOTIFS_IGNORE.map((motif) => ({ valeur: motif, libelle: libelleMotifIgnore(motif, langue) })),
        ]}
      />
      <div className="btn-row">
        <button className="btn btn--sm btn--ghost" type="submit" name="decision" value="ignoree" disabled={enCours}>
          {t.ignorer}
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
