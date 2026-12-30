'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { revenirAuxAllures } from '@/lib/actions/plans';
import type { SeanceTouchee } from '@/lib/domain/entrainement-fusion';
import type { AlluresDuPlan, EcartPasse } from '@/lib/domain/plans-enregistres';
import { formaterAllure } from '@/lib/domain/temps';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';

/** Un écart en toutes lettres : « 3 s de plus par kilomètre ». */
export function ecartEnMots(deltaSecKm: number, langue: Locale): string {
  const t = textesSeances[langue].ecart;
  return remplir(deltaSecKm > 0 ? t.ralentir : t.accelerer, { n: secondes(deltaSecKm, langue) });
}

export function secondes(deltaSecKm: number, langue: Locale): string {
  return new Intl.NumberFormat(intlLocale[langue], { maximumFractionDigits: 1 }).format(Math.abs(deltaSecKm));
}

/** Les répétitions d'une séance visent presque toujours la même allure : chaque allure différente se lit une fois. */
const lues = (allures: readonly number[]) => [...new Set(allures.map((allure) => formaterAllure(allure)))].join(', ');

/** Allures avant et après, pour chaque séance qu'un écart touche. */
export function AlluresChangees({ seances }: { seances: readonly SeanceTouchee[] }) {
  const langue = useLangue();
  if (seances.length === 0) return null;
  return (
    <ul>
      {seances.map(({ index, localDay, avant, apres }) => (
        <li key={index}>
          {remplir(textesSeances[langue].decision.seance, {
            date: formaterDateLongue(localDay, langue),
            avant: lues(avant),
            apres: lues(apres),
          })}
        </li>
      ))}
    </ul>
  );
}

/** La raison telle que le coach l'a écrite, sous son pseudo. */
export function RaisonDuCoach({ raison, pseudo }: { raison: string | null; pseudo: string | null }) {
  const t = textesSeances[useLangue()].decision;
  if (raison === null) return null;
  return (
    <p>
      <strong>{pseudo === null ? t.raisonDuCoach : remplir(t.raisonDe, { pseudo })}</strong> {raison}
    </p>
  );
}

/**
 * Les écarts d'allure passés d'un plan, et le retour aux allures d'avant le dernier encore en vigueur. Le composant reste
 * en place après le retour : la réponse du serveur s'affiche encore quand le volet a disparu.
 */
export function HistoriqueAllures({ allures }: { allures: AlluresDuPlan }) {
  const [etat, envoyer, enCours] = useActionState(revenirAuxAllures, {});
  const id = useId();
  const langue = useLangue();
  const tr = useT();
  const { historique: t, statuts } = textesSeances[langue];
  const { planId, vu, historique } = allures;
  const statutDe = (ecart: EcartPasse) =>
    remplir(statuts[ecart.statut], { date: formaterJour(ecart.decideeLe, langue) });
  const dernier = historique.find(({ retour }) => retour === 'possible');
  return (
    <>
      {dernier ? (
        <VoletDeGeste
          envoyer={envoyer}
          enCours={enCours}
          etat={etat.reussi ? {} : etat}
          champs={{ planId, vu, ajustementId: dernier.id }}
          titre={t.revenir}
          avertissement={remplir(t.revenirTexte, {
            statut: statutDe(dernier),
            ecart: ecartEnMots(dernier.deltaSecKm, langue),
          })}
          bouton={t.bouton}
        />
      ) : null}
      <MessageForm etat={etat.reussi || !dernier ? etat : {}} id={`${id}-message`} />
      {historique.length === 0 ? null : (
        <details className="signalement">
          <summary>{t.titre}</summary>
          <ul className="liste-simple">
            {historique.map((ecart) => (
              <li key={ecart.id} className="card">
                <p>
                  <strong>{statutDe(ecart)}</strong> · {ecartEnMots(ecart.deltaSecKm, langue)}
                </p>
                <RaisonDuCoach raison={ecart.raison} pseudo={ecart.coachPseudo} />
                <AlluresChangees seances={ecart.seances} />
                {ecart.versionApres === null ? null : <p>{remplir(t.version, { n: ecart.versionApres })}</p>}
                {ecart.annuleeLe === null || ecart.versionRetour === null ? null : (
                  <p>{remplir(t.retour, { date: formaterJour(ecart.annuleeLe, langue), n: ecart.versionRetour })}</p>
                )}
                {ecart.retour === null || ecart.retour === 'possible' ? null : (
                  <p className="field__hint">{tr(`plan.sessions.${ecart.retour}`)}</p>
                )}
              </li>
            ))}
          </ul>
        </details>
      )}
    </>
  );
}
