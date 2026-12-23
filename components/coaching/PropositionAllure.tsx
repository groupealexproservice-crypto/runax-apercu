'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { proposerEcartCoach } from '@/lib/actions/plans';
import { ECART_ALLURE_MAX } from '@/lib/domain/entrainement-fusion';
import { remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';

/**
 * Le coach propose un écart d'allure sur un plan qui a des séances à répétitions. Rien ne s'applique sans l'accord de
 * l'athlète. Textes dans la langue de la page (lib/i18n/textes/seances.ts).
 */
export function PropositionAllure({
  affectationId,
  plans,
}: {
  affectationId: string;
  plans: { id: string; titre: string; seances: number; proposition: boolean }[];
}) {
  const [etat, action, enCours] = useActionState(proposerEcartCoach, {});
  const id = useId();
  const t = textesSeances[useLangue()].proposition;
  const avecSeances = plans.filter((plan) => plan.seances > 0);

  return (
    <section aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      <p>{t.texte}</p>
      {avecSeances.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <form action={action} className="form" noValidate>
          <input type="hidden" name="affectationId" value={affectationId} />
          <ChampChoix
            id={`${id}-plan`}
            nom="planId"
            label={t.plan}
            options={avecSeances.map((plan) => ({
              valeur: plan.id,
              libelle: plan.proposition ? `${plan.titre}${t.enAttente}` : plan.titre,
            }))}
            defaut={etat.valeurs?.planId ?? avecSeances[0]?.id}
            requis
          />
          <ChampTexte
            id={`${id}-ecart`}
            nom="deltaSecKm"
            label={t.ecart}
            indice={remplir(t.ecartIndice, { max: ECART_ALLURE_MAX })}
            autoComplete="off"
            defaut={etat.valeurs?.deltaSecKm ?? ''}
            requis
          />
          <div className="btn-row">
            <button className="btn btn--primary" type="submit" disabled={enCours}>
              {t.bouton}
            </button>
          </div>
          <MessageForm etat={etat} id={`${id}-message`} />
        </form>
      )}
    </section>
  );
}
