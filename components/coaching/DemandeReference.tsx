'use client';

import { useActionState, useId } from 'react';
import { marquesDe } from '@/components/entrainement/ReferenceAllure';
import { useLangue } from '@/components/i18n/Langue';
import { MessageForm } from '@/components/ui/Champs';
import { repondreReference } from '@/lib/actions/plans';
import type { DemandeReference as Demande } from '@/lib/domain/references-allure';
import { remplir } from '@/lib/i18n/remplir';
import { textesSeances } from '@/lib/i18n/textes/seances';

/**
 * Le coach accepte ou refuse une allure de référence plus rapide. Sans demande, rien ne s'affiche ; le composant reste en
 * place après la réponse, pour que son message se lise encore quand la demande a disparu.
 */
export function DemandeReference({ affectationId, demande }: { affectationId: string; demande: Demande | null }) {
  const [etat, repondre, enCours] = useActionState(repondreReference, {});
  const id = useId();
  const langue = useLangue();
  const t = textesSeances[langue].reference.coach;
  if (!demande && !etat.message) return null;
  return (
    <section aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`}>{t.titre}</h2>
      {demande ? (
        <>
          <p>{remplir(t.demandee, marquesDe(demande.demandee, langue))}</p>
          {demande.enVigueur ? <p>{remplir(t.enVigueur, marquesDe(demande.enVigueur, langue))}</p> : null}
          <p className="field__hint">{t.suite}</p>
          <form action={repondre} className="btn-row">
            <input type="hidden" name="affectationId" value={affectationId} />
            <input type="hidden" name="referenceId" value={demande.id} />
            <button className="btn btn--primary" type="submit" name="decision" value="accepter" disabled={enCours}>
              {t.accepter}
            </button>
            <button className="btn btn--ghost" type="submit" name="decision" value="refuser" disabled={enCours}>
              {t.refuser}
            </button>
          </form>
        </>
      ) : null}
      <MessageForm etat={etat} id={`${id}-message`} />
    </section>
  );
}
