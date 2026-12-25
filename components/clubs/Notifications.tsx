'use client';

import { useActionState, useId } from 'react';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { actionMarquerAvisLus, actionReglagesAvis } from '@/lib/actions/avis';
import type { ReglagesAvis } from '@/lib/domain/avis';
import { textesAvis } from '@/lib/i18n/textes/avis';

/** Marque tout comme lu, d'un geste : ouvrir la page ne change rien. Le bouton part avec le dernier avis non lu. */
export function ToutMarquerCommeLu({ nonLus }: { nonLus: boolean }) {
  const [etat, envoyer, enCours] = useActionState(actionMarquerAvisLus, {});
  const t = textesAvis[useLangue()];
  return (
    <>
      {nonLus ? (
        <form action={envoyer}>
          <button className="btn btn--ghost btn--sm" type="submit" disabled={enCours}>
            {t.marquer}
          </button>
        </form>
      ) : null}
      <ReponseDeListe etat={nonLus ? {} : etat} />
    </>
  );
}

const CHOIX = [
  'nouvellesSorties',
  'changements',
  'rappels',
  'publications',
  'courriel',
] as const satisfies readonly (keyof ReglagesAvis)[];

/** Ce que la personne reçoit de ses clubs. Le courriel ne part que si elle le demande. */
export function ReglagesDesAvis({ reglages }: { reglages: ReglagesAvis }) {
  const [etat, envoyer, enCours] = useActionState(actionReglagesAvis, {});
  const id = useId();
  const t = textesAvis[useLangue()].reglages;
  return (
    <form action={envoyer} className="form">
      {CHOIX.map((choix) => (
        // La clé recrée la case avec le choix enregistré : React remet un formulaire envoyé à ses valeurs de départ.
        <ChampCase
          key={`${choix}-${reglages[choix]}`}
          id={`${id}-${choix}`}
          nom={choix}
          label={t.choix[choix]}
          defaut={reglages[choix]}
        />
      ))}
      <p className="field__hint">{t.toujours}</p>
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {t.bouton}
        </button>
      </div>
    </form>
  );
}
