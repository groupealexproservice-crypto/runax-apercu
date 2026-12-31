'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { ajouterSeanceAuPlan, comparerSeance, deciderProposition } from '@/lib/actions/plans';
import type { SeanceFusion } from '@/lib/domain/entrainement-fusion';
import { formaterKm } from '@/lib/domain/formats';
import { lireJournalSeanceRepetitions, type SortieLue } from '@/lib/domain/lecture-seance-repetitions';
import type { AlluresDuPlan } from '@/lib/domain/plans-enregistres';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';
import { AlluresChangees, HistoriqueAllures, RaisonDuCoach, secondes } from './HistoriqueAllures';

/**
 * Séances à répétitions d'un plan enregistré : la décision sur l'écart d'allure proposé par un coach, l'historique des
 * allures et le retour à celles d'avant, la liste, la comparaison des temps saisis avec le prévu (rien n'est gardé) et l'ajout. Textes dans la langue de la page
 * (lib/i18n/textes/seances.ts) ; les réponses des actions suivent la même langue.
 */
export function SeancesStructurees({
  planId,
  version,
  seances,
  allures,
  sorties,
}: {
  planId: string;
  version: number;
  seances: SeanceFusion[];
  allures: AlluresDuPlan | undefined;
  sorties: readonly SortieLue[];
}) {
  const id = useId();
  const t = textesSeances[useLangue()].seances;
  return (
    <section aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      <DecisionAllure allures={allures} />
      <p>{remplir(t.version, { n: version })}</p>
      {allures ? <HistoriqueAllures allures={allures} /> : null}
      {seances.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <ul className="liste-simple">
          {seances.map((seance, index) => (
            <li key={`${seance.localDay}-${index}`} className="card">
              <SeanceDuPlan planId={planId} index={index} seance={seance} sorties={sorties} />
            </li>
          ))}
        </ul>
      )}
      <AjoutSeance planId={planId} />
    </section>
  );
}

/**
 * Accepter ou refuser l'écart proposé, avec sa raison et les allures avant et après de chaque séance qu'il touche. Ce qui
 * empêche d'accepter se lit à la place du bouton ; refuser reste possible. Le composant reste en place après la décision : la réponse du serveur s'affiche
 * encore quand la proposition a disparu.
 */
export function DecisionAllure({ allures }: { allures: AlluresDuPlan | undefined }) {
  const [etat, action, enCours] = useActionState(deciderProposition, {});
  const id = useId();
  const langue = useLangue();
  const t = textesSeances[langue].decision;
  const tr = useT();
  const proposition = allures?.proposition;
  return (
    <>
      {allures && proposition ? (
        <div className="callout">
          <p>
            <strong>
              {remplir(proposition.deltaSecKm > 0 ? t.ralentir : t.accelerer, {
                n: secondes(proposition.deltaSecKm, langue),
              })}
            </strong>{' '}
            {t.rappel}
          </p>
          <RaisonDuCoach raison={proposition.raison} pseudo={proposition.coachPseudo} />
          <AlluresChangees seances={proposition.seances} />
          {proposition.empechement ? <p>{tr(`plan.sessions.${proposition.empechement}`)}</p> : null}
          <form action={action} className="btn-row">
            <input type="hidden" name="planId" value={allures.planId} />
            <input type="hidden" name="vu" value={allures.vu} />
            {proposition.empechement ? null : (
              <button className="btn btn--primary" type="submit" name="decision" value="accepter" disabled={enCours}>
                {t.accepter}
              </button>
            )}
            <button className="btn btn--ghost" type="submit" name="decision" value="refuser" disabled={enCours}>
              {t.refuser}
            </button>
          </form>
        </div>
      ) : null}
      <MessageForm etat={etat} id={`${id}-message`} />
    </>
  );
}

function SeanceDuPlan({
  planId,
  index,
  seance,
  sorties,
}: {
  planId: string;
  index: number;
  seance: SeanceFusion;
  sorties: readonly SortieLue[];
}) {
  const [etat, action, enCours] = useActionState(comparerSeance, {});
  const id = useId();
  const langue = useLangue();
  const t = textesSeances[langue].seances;
  const travaux = seance.blocks.filter((bloc) => bloc.phase === 'work');
  const premier = travaux[0];
  const journal = lireJournalSeanceRepetitions(seance, sorties);
  return (
    <>
      <p>
        <strong>{formaterDateLongue(seance.localDay, langue)}</strong> ·{' '}
        {seance.status === 'planned' ? t.prevue : t.realisee}
        {premier ? (
          <>
            {' '}
            · {remplir(accorder(t.repetitions, travaux.length, langue), { metres: premier.metres })} ·{' '}
            {remplir(t.cible, { allure: formaterAllure(premier.targetSecKm) })}
          </>
        ) : null}
      </p>
      {journal.etat === 'insuffisante' ? <p>{t.journalInsuffisant}</p> : null}
      {journal.etat === 'partielle' ? (
        <p>
          {remplir(t.journalPartiel, {
            km: formaterKm(journal.distanceM, langue),
            duree: formaterTemps(journal.dureeS),
          })}
        </p>
      ) : null}
      <form action={action} className="form" noValidate>
        <input type="hidden" name="planId" value={planId} />
        <input type="hidden" name="index" value={index} />
        <ChampTexte
          id={`${id}-temps`}
          nom="temps"
          label={t.temps}
          indice={t.tempsIndice}
          autoComplete="off"
          defaut={etat.valeurs?.temps ?? ''}
          requis
        />
        <div className="btn-row">
          <button className="btn btn--ghost" type="submit" disabled={enCours}>
            {t.comparer}
          </button>
        </div>
        <MessageForm etat={etat} id={`${id}-message`} />
      </form>
    </>
  );
}

function AjoutSeance({ planId }: { planId: string }) {
  const [etat, action, enCours] = useActionState(ajouterSeanceAuPlan, {});
  const id = useId();
  const t = textesSeances[useLangue()].seances;
  const tr = useT();
  const v = etat.valeurs ?? {};
  return (
    <>
      <h3>{t.ajouterTitre}</h3>
      <form action={action} className="form" noValidate>
        <input type="hidden" name="planId" value={planId} />
        <ChampTexte id={`${id}-date`} nom="localDay" type="date" label={t.date} defaut={v.localDay ?? ''} requis />
        <ChampTexte
          id={`${id}-nombre`}
          nom="count"
          label={t.nombre}
          inputMode="numeric"
          autoComplete="off"
          defaut={v.count ?? '2'}
          requis
        />
        <ChampTexte
          id={`${id}-metres`}
          nom="metres"
          label={t.metres}
          inputMode="numeric"
          autoComplete="off"
          defaut={v.metres ?? '1000'}
          requis
        />
        <ChampTexte
          id={`${id}-recuperation`}
          nom="recoverySeconds"
          label={t.recuperation}
          inputMode="numeric"
          autoComplete="off"
          defaut={v.recoverySeconds ?? '90'}
          requis
        />
        <ChampTexte
          id={`${id}-allure`}
          nom="target"
          label={t.allure}
          indice={t.allureIndice}
          autoComplete="off"
          defaut={v.target ?? '5:00'}
          requis
        />
        <div className="btn-row">
          <button className="btn btn--primary" type="submit" disabled={enCours}>
            {enCours ? tr('run.form.saving') : t.ajouter}
          </button>
        </div>
        <MessageForm etat={etat} id={`${id}-message`} />
      </form>
    </>
  );
}
