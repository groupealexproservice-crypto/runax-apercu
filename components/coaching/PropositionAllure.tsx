'use client';

import { useActionState } from 'react';
import { MessageForm } from '@/components/ui/Champs';
import { proposerEcartCoach } from '@/lib/actions/plans';

export function PropositionAllure({
  affectationId,
  plans,
}: {
  affectationId: string;
  plans: { id: string; titre: string; seances: number; proposition: boolean }[];
}) {
  const [etat, action, enCours] = useActionState(proposerEcartCoach, {});
  const avecSeances = plans.filter((plan) => plan.seances > 0);

  return (
    <section aria-labelledby="proposition-titre">
      <h2 id="proposition-titre">Proposition d’allure</h2>
      <p>L’écart n’est appliqué que si l’athlète l’accepte. Les séances déjà passées ne changent pas.</p>
      {avecSeances.length === 0 ? (
        <p>Aucune séance à répétitions sur les plans de cette personne.</p>
      ) : (
        <form action={action} className="form">
          <input type="hidden" name="affectationId" value={affectationId} />
          <label>
            Plan
            <select name="planId" required defaultValue={avecSeances[0]?.id}>
              {avecSeances.map((plan) => (
                <option key={plan.id} value={plan.id}>
                  {plan.titre}
                  {plan.proposition ? ' · proposition en attente' : ''}
                </option>
              ))}
            </select>
          </label>
          <label>
            Écart, en secondes par kilomètre
            <input name="deltaSecKm" inputMode="decimal" required placeholder="3" />
          </label>
          <button className="btn btn--primary" type="submit" disabled={enCours}>
            Proposer l’écart
          </button>
          <MessageForm etat={etat} id="proposition-allure" />
        </form>
      )}
    </section>
  );
}
