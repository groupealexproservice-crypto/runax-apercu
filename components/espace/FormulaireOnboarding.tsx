'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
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
import { textesCoureur } from '@/lib/i18n/textes/coureur';

export function FormulaireOnboarding({ valeurs }: { valeurs: SaisieOnboarding }) {
  const [etat, action, enCours] = useActionState(enregistrerProfilCoureur, {});
  const id = useId();
  const langue = useLangue();
  const t = textesCoureur[langue].profil;
  const v = { ...valeurs, ...etat.valeurs };
  const e = etat.erreurs ?? {};
  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampChoix
        id={`${id}-discipline`}
        nom="discipline"
        label={t.discipline}
        defaut={v.discipline}
        erreur={e.discipline}
        options={DISCIPLINES.map((d) => ({ valeur: d.id, libelle: langue === 'en' ? d.libelleEn : d.libelle }))}
      />
      <ChampChoix
        id={`${id}-niveau`}
        nom="niveau"
        label={t.niveau}
        defaut={v.niveau}
        erreur={e.niveau}
        options={NIVEAUX.map((n) => ({ valeur: n.id, libelle: langue === 'en' ? n.libelleEn : n.libelle }))}
      />
      <ChampTexte
        id={`${id}-objectif`}
        nom="objectif"
        label={t.objectif}
        defaut={v.objectif}
        erreur={e.objectif}
        requis
        maxLength={OBJECTIF_MAX}
        indice={t.objectifIndice}
      />
      <ChampTexte
        id={`${id}-volume`}
        nom="volumeHebdoMin"
        label={t.volume}
        defaut={v.volumeHebdoMin}
        erreur={e.volumeHebdoMin}
        requis
        inputMode="numeric"
        indice={t.volumeIndice}
      />
      <ChampZone
        id={`${id}-dispos`}
        nom="disponibilites"
        label={t.disponibilites}
        defaut={v.disponibilites}
        erreur={e.disponibilites}
        maxLength={DISPONIBILITES_MAX}
        rows={3}
      />
      <ChampZone
        id={`${id}-historique`}
        nom="historique"
        label={t.historique}
        defaut={v.historique}
        erreur={e.historique}
        maxLength={HISTORIQUE_MAX}
        rows={5}
        indice={t.historiqueIndice}
      />
      <button type="submit" className="btn btn--primary" disabled={enCours}>
        {enCours ? t.enregistrement : t.enregistrer}
      </button>
    </form>
  );
}
