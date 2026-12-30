'use client';

import { useActionState, useId } from 'react';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, GroupeDeCases, MessageForm } from '@/components/ui/Champs';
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

const DES_CLUBS: readonly (keyof ReglagesAvis)[] = ['nouvellesSorties', 'changements', 'rappels', 'publications'];
const DES_CHALLENGES: readonly (keyof ReglagesAvis)[] = ['challenges', 'rappelsChallenge'];

/**
 * Ce que la personne reçoit de ses clubs et de ses challenges. Le rappel d'une semaine et le courriel ne partent que si
 * elle les demande.
 */
export function ReglagesDesAvis({ reglages }: { reglages: ReglagesAvis }) {
  const [etat, envoyer, enCours] = useActionState(actionReglagesAvis, {});
  const id = useId();
  const t = textesAvis[useLangue()].reglages;
  const caseDe = (choix: keyof ReglagesAvis) => {
    const coche = etat.valeurs ? etat.valeurs[choix] === 'on' : reglages[choix];
    return (
      // La clé recrée la case avec le choix enregistré : React remet un formulaire envoyé à ses valeurs de départ.
      <ChampCase key={`${choix}-${coche}`} id={`${id}-${choix}`} nom={choix} label={t.choix[choix]} defaut={coche} />
    );
  };
  return (
    <form action={envoyer} className="form">
      <GroupeDeCases id={`${id}-clubs`} legende={t.clubs}>
        {DES_CLUBS.map(caseDe)}
      </GroupeDeCases>
      <GroupeDeCases id={`${id}-challenges`} legende={t.challenges} indice={t.challengesIndice}>
        {DES_CHALLENGES.map(caseDe)}
      </GroupeDeCases>
      <GroupeDeCases id={`${id}-courriel`} legende={t.parCourriel}>
        {caseDe('courriel')}
      </GroupeDeCases>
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
