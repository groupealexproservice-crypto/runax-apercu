'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { repondreProposition } from '@/lib/actions/coaching';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { textesCoaching } from '@/lib/i18n/textes/coaching';
import { typographierPour } from '@/lib/i18n/typographie';

/**
 * Acceptation d'une proposition de coaching : l'avertissement de responsabilité est affiché dans la langue de la page,
 * et la case doit être cochée. La lecture est enregistrée avec la version et la langue du texte affiché (registre des
 * consentements, conformité C1).
 */
export function AcceptationCoaching({ affectationId }: { affectationId: string }) {
  const [etat, formAction, enCours] = useActionState(repondreProposition, {});
  const id = useId();
  const langue = useLangue();
  const t = textesCoaching[langue];
  const avertissement = typographierPour(langue, TEXTES_CONSENTEMENT['avertissement-coaching'].textes[langue]);
  const e = etat.erreurs ?? {};

  return (
    <form action={formAction} className="form">
      <input type="hidden" name="affectationId" value={affectationId} />
      <input type="hidden" name="reponse" value="accepter" />
      <section className="callout" aria-labelledby={`${id}-titre`}>
        <h4 id={`${id}-titre`} style={{ margin: 0 }}>
          {avertissement.titre}
        </h4>
        <p className="small" style={{ marginBottom: 0 }}>
          {avertissement.texte}
        </p>
      </section>
      <section className="callout" aria-labelledby={`${id}-voit`}>
        <h4 id={`${id}-voit`} style={{ margin: 0 }}>
          {t.ceQueVoitTitre}
        </h4>
        <ul className="small" style={{ marginBottom: 0 }}>
          {t.ceQueVoit.map((ligne) => (
            <li key={ligne}>{typographierPour(langue, ligne)}</li>
          ))}
        </ul>
        <p className="small" style={{ marginBottom: 0 }}>
          {typographierPour(langue, t.ceQueNeVoitPas)}
        </p>
      </section>
      <ChampCase
        id={`${id}-avertissement`}
        nom="avertissement"
        label={t.caseAvertissement}
        defaut={etat.valeurs?.avertissement === 'on'}
        erreur={e.avertissement}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--sm btn--primary" disabled={enCours}>
          {t.accepter}
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
