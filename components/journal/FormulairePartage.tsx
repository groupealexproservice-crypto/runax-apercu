'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { changerPartage } from '@/lib/actions/journal';
import { textesEspace } from '@/lib/i18n/textes/espace';

/**
 * Partage d'une sortie avec les membres. Rien n'est partagé sans la case de consentement.
 * `autorise` est faux pour une sortie qui ne peut pas être partagée (origine Strava, par exemple). Textes dans la
 * langue de la page (lib/i18n/textes/espace.ts) ; les messages de l'action suivent la même langue.
 */
export function FormulairePartage({
  sortieId,
  partage,
  autorise,
}: {
  sortieId: string;
  partage: 'prive' | 'membres';
  autorise: boolean;
}) {
  const [etat, action, enCours] = useActionState(changerPartage, {});
  const id = useId();
  const t = textesEspace[useLangue()].partage;
  const tr = useT();
  const actuel = etat.valeurs?.partage ?? partage;
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="sortieId" value={sortieId} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <fieldset className="field" style={{ border: 0, margin: 0, padding: 0 }}>
        <legend style={{ fontWeight: 700, marginBottom: 8 }}>{t.legende}</legend>
        <div className="checks">
          <label className="check">
            <input type="radio" name="partage" value="prive" defaultChecked={actuel !== 'membres'} />
            {t.prive}
          </label>
          <label className="check">
            <input
              type="radio"
              name="partage"
              value="membres"
              defaultChecked={actuel === 'membres'}
              disabled={!autorise}
            />
            {t.membres}
          </label>
        </div>
      </fieldset>
      {autorise ? (
        <ChampCase
          id={`${id}-consentement`}
          nom="consentement"
          label={t.consentement}
          defaut={etat.valeurs?.consentement === 'on'}
          erreur={e.consentement}
        />
      ) : (
        <p className="callout callout--warn">{t.impossible}</p>
      )}
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || !autorise}>
          {enCours ? tr('run.form.saving') : t.bouton}
        </button>
      </div>
    </form>
  );
}
