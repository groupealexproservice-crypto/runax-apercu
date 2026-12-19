'use client';

import { useActionState, useId } from 'react';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { enregistrerProfilCoureur } from '@/lib/actions/onboarding';
import {
  DISCIPLINES,
  DISPONIBILITES_MAX,
  HISTORIQUE_MAX,
  NIVEAUX,
  OBJECTIF_MAX,
  type SaisieOnboarding,
} from '@/lib/domain/onboarding';

export function FormulaireOnboarding({ valeurs }: { valeurs: SaisieOnboarding }) {
  const [etat, action, enCours] = useActionState(enregistrerProfilCoureur, {});
  const id = useId();
  const v = { ...valeurs, ...etat.valeurs };
  const e = etat.erreurs ?? {};
  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampChoix
        id={`${id}-discipline`}
        nom="discipline"
        label="Discipline"
        defaut={v.discipline}
        erreur={e.discipline}
        options={DISCIPLINES.map((d) => ({ valeur: d.id, libelle: d.libelle }))}
      />
      <ChampChoix
        id={`${id}-niveau`}
        nom="niveau"
        label="Niveau"
        defaut={v.niveau}
        erreur={e.niveau}
        options={NIVEAUX.map((n) => ({ valeur: n.id, libelle: n.libelle }))}
      />
      <ChampTexte
        id={`${id}-objectif`}
        nom="objectif"
        label="Objectif"
        defaut={v.objectif}
        erreur={e.objectif}
        requis
        maxLength={OBJECTIF_MAX}
        indice="La course ou la période que vous préparez. Aucun résultat n’est inventé ici."
      />
      <ChampTexte
        id={`${id}-volume`}
        nom="volumeHebdoMin"
        label="Volume hebdomadaire (minutes)"
        defaut={v.volumeHebdoMin}
        erreur={e.volumeHebdoMin}
        requis
        inputMode="numeric"
        indice="Temps de course visé sur une semaine, de 0 à 1 200 minutes."
      />
      <ChampZone
        id={`${id}-dispos`}
        nom="disponibilites"
        label="Disponibilités (facultatif)"
        defaut={v.disponibilites}
        erreur={e.disponibilites}
        maxLength={DISPONIBILITES_MAX}
        rows={3}
      />
      <ChampZone
        id={`${id}-historique`}
        nom="historique"
        label="Historique (facultatif)"
        defaut={v.historique}
        erreur={e.historique}
        maxLength={HISTORIQUE_MAX}
        rows={5}
        indice="Ce que vous voulez que votre coach sache. Seulement ce que vous écrivez."
      />
      <button type="submit" className="btn btn--primary" disabled={enCours}>
        {enCours ? 'Enregistrement…' : 'Enregistrer le profil'}
      </button>
    </form>
  );
}
