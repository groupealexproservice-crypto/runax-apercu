'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { ajouterSeanceAuPlan, comparerSeance, deciderProposition } from '@/lib/actions/plans';
import type { SeanceFusion } from '@/lib/domain/entrainement-fusion';
import { formaterAllure } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';

/**
 * Séances à répétitions d'un plan enregistré : la décision sur l'écart d'allure proposé par un coach, la liste, la
 * comparaison des temps saisis avec le prévu (rien n'est gardé) et l'ajout. Textes dans la langue de la page
 * (lib/i18n/textes/seances.ts) ; les réponses des actions suivent la même langue.
 */
export function SeancesStructurees({
  planId,
  version,
  seances,
  proposition,
}: {
  planId: string;
  version: number;
  seances: SeanceFusion[];
  proposition: { deltaSecKm: number } | null;
}) {
  const id = useId();
  const t = textesSeances[useLangue()].seances;
  return (
    <section aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      <DecisionAllure planId={planId} proposition={proposition} />
      <p>{remplir(t.version, { n: version })}</p>
      {seances.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <ul className="liste-simple">
          {seances.map((seance, index) => (
            <li key={`${seance.localDay}-${index}`} className="card">
              <SeanceDuPlan planId={planId} index={index} seance={seance} />
            </li>
          ))}
        </ul>
      )}
      <AjoutSeance planId={planId} />
    </section>
  );
}

/**
 * Accepter ou refuser l'écart proposé. Le composant reste en place après la décision : la réponse du serveur s'affiche
 * encore quand la proposition a disparu.
 */
export function DecisionAllure({
  planId,
  proposition,
}: {
  planId: string;
  proposition: { deltaSecKm: number } | null;
}) {
  const [etat, action, enCours] = useActionState(deciderProposition, {});
  const id = useId();
  const t = textesSeances[useLangue()].decision;
  const ecart = proposition?.deltaSecKm ?? 0;
  return (
    <>
      {proposition ? (
        <div className="callout">
          <p>
            <strong>{remplir(ecart > 0 ? t.ralentir : t.accelerer, { n: Math.abs(ecart) })}</strong> {t.rappel}
          </p>
          <form action={action} className="btn-row">
            <input type="hidden" name="planId" value={planId} />
            <button className="btn btn--primary" type="submit" name="decision" value="accepter" disabled={enCours}>
              {t.accepter}
            </button>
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

function SeanceDuPlan({ planId, index, seance }: { planId: string; index: number; seance: SeanceFusion }) {
  const [etat, action, enCours] = useActionState(comparerSeance, {});
  const id = useId();
  const langue = useLangue();
  const t = textesSeances[langue].seances;
  const travaux = seance.blocks.filter((bloc) => bloc.phase === 'work');
  const premier = travaux[0];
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
