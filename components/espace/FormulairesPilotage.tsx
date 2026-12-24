'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { enregistrerPreference, voirRappel } from '@/lib/actions/pilotage';
import { LIMITES_RAPPEL } from '@/lib/domain/pilotage';
import { remplir } from '@/lib/i18n/remplir';
import { textesPilotage } from '@/lib/i18n/textes/pilotage';

/** Rappel de saisie : un délai refusé se lit sous son champ, et la saisie reste en place. */
export function FormulaireRappel({ actif, delaiJours }: { actif: boolean; delaiJours: number }) {
  const [etat, action, enCours] = useActionState(enregistrerPreference, {});
  const id = useId();
  const t = textesPilotage[useLangue()];
  const v = etat.valeurs ?? { actif: actif ? 'on' : '', delai: String(delaiJours) };
  return (
    <form action={action} className="form" noValidate>
      <ChampCase id={`${id}-actif`} nom="actif" label={t.rappelActif} defaut={v.actif === 'on'} />
      <ChampTexte
        id={`${id}-delai`}
        nom="delai"
        label={t.delai}
        indice={remplir(t.delaiIndice, LIMITES_RAPPEL)}
        erreur={etat.erreurs?.delai}
        defaut={v.delai}
        inputMode="numeric"
        requis
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {t.enregistrer}
        </button>
      </div>
    </form>
  );
}

/** Rappels à lire. La réponse reste sous la liste : le rappel lu, lui, en est sorti. */
export function RappelsALire({ rappels }: { rappels: readonly { id: string; texte: string }[] }) {
  const [etat, action, enCours] = useActionState(voirRappel, {});
  const id = useId();
  const t = textesPilotage[useLangue()];
  return (
    <>
      {rappels.length === 0 ? (
        <p>{t.aucunRappel}</p>
      ) : (
        <ul className="liste-simple">
          {rappels.map((rappel) => (
            <li key={rappel.id}>
              <form action={action} className="form">
                <p id={`${id}-${rappel.id}`}>{rappel.texte}</p>
                <input type="hidden" name="rappelId" value={rappel.id} />
                <div className="btn-row">
                  <button
                    className="btn btn--ghost"
                    type="submit"
                    disabled={enCours}
                    aria-describedby={`${id}-${rappel.id}`}
                  >
                    {t.marquerLu}
                  </button>
                </div>
              </form>
            </li>
          ))}
        </ul>
      )}
      <MessageForm etat={etat} id={`${id}-message`} />
    </>
  );
}
