'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ecartEnMots } from '@/components/entrainement/HistoriqueAllures';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { proposerEcartCoach } from '@/lib/actions/plans';
import { ECART_ALLURE_MAX, RAISON_ECART_MAX } from '@/lib/domain/entrainement-fusion';
import type { EcartDuCoach } from '@/lib/domain/plans-enregistres';
import { formaterJour } from '@/lib/domain/validation';
import { remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';

/**
 * Le coach propose un écart d'allure sur un plan qui a des séances à répétitions, avec sa raison, et relit la réponse à
 * ceux qu'il a déjà proposés. Rien ne s'applique sans l'accord de l'athlète. Textes dans la langue de la page (lib/i18n/textes/seances.ts).
 */
export function PropositionAllure({
  affectationId,
  plans,
}: {
  affectationId: string;
  /** `vu` : ce que la page montre de ce plan, renvoyé avec la proposition (repereDuPlan). */
  plans: { id: string; titre: string; seances: number; proposition: boolean; vu: string; ecarts: EcartDuCoach[] }[];
}) {
  const [etat, action, enCours] = useActionState(proposerEcartCoach, {});
  const id = useId();
  const langue = useLangue();
  const { proposition: t, statuts, retour } = textesSeances[langue];
  const avecSeances = plans.filter((plan) => plan.seances > 0);
  const ecarts = plans.flatMap((plan) => plan.ecarts.map((ecart) => ({ ...ecart, plan: plan.titre })));
  const jour = (instant: string) => formaterJour(instant, langue);

  return (
    <section aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      <p>{t.texte}</p>
      {avecSeances.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <form action={action} className="form" noValidate>
          <input type="hidden" name="affectationId" value={affectationId} />
          {avecSeances.map((plan) => (
            <input key={plan.id} type="hidden" name={`vu:${plan.id}`} value={plan.vu} />
          ))}
          <ChampChoix
            id={`${id}-plan`}
            nom="planId"
            label={t.plan}
            indice={avecSeances.some((plan) => plan.proposition) ? t.remplace : undefined}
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
          <ChampZone
            id={`${id}-raison`}
            nom="raison"
            label={t.raison}
            indice={remplir(t.raisonIndice, { max: RAISON_ECART_MAX })}
            maxLength={RAISON_ECART_MAX}
            defaut={etat.valeurs?.raison ?? ''}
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
      {ecarts.length === 0 ? null : (
        <>
          <h3>{t.ecarts}</h3>
          <ul className="liste-simple">
            {ecarts.map((ecart) => (
              <li key={ecart.id}>
                {ecart.plan} · {ecartEnMots(ecart.deltaSecKm, langue)} ·{' '}
                {remplir(statuts[ecart.statut], { date: jour(ecart.decideeLe ?? ecart.proposeeLe) })}.{' '}
                {ecart.annuleeLe === null ? null : `${remplir(retour, { date: jour(ecart.annuleeLe) })} `}
                {ecart.raison === null ? null : (
                  <>
                    <strong>{t.raisonEcrite}</strong> {ecart.raison}
                  </>
                )}
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
