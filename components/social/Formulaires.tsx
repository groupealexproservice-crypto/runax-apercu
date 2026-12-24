'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import type { EtatForm } from '@/lib/actions/formulaire';
import {
  actionCreerChallenge,
  actionCreerClub,
  actionCreerEvenement,
  actionModifierChallenge,
  actionModifierClub,
  actionModifierEvenement,
} from '@/lib/actions/social';
import { DESCRIPTION_SOCIALE_MAX, NOM_SOCIAL_MAX } from '@/lib/domain/social';
import { remplir } from '@/lib/i18n/remplir';
import { textesSocial } from '@/lib/i18n/textes/social';

/**
 * Formulaires d'un club, d'un challenge et d'un événement : sans contenu, ils le créent ; avec, ils le modifient. Un
 * refus s'affiche sous le champ qu'il vise, et ce qui était écrit reste en place.
 */
type Action = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;

function useFormulaire<T extends Record<string, string>>(action: Action, valeurs: T) {
  const [etat, envoyer, enCours] = useActionState(action, {});
  const id = useId();
  const v: T = { ...valeurs, ...etat.valeurs };
  return { cadre: { etat, envoyer, enCours, id }, id, v, e: etat.erreurs ?? {} };
}

function Cadre({
  cadre: { etat, envoyer, enCours, id },
  libelle,
  children,
}: {
  cadre: { etat: EtatForm; envoyer: (formData: FormData) => void; enCours: boolean; id: string };
  libelle: string;
  children: ReactNode;
}) {
  return (
    <form action={envoyer} className="form" noValidate>
      {children}
      <MessageForm etat={etat} id={`${id}-message`} />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {libelle}
      </button>
    </form>
  );
}

function Description({ id, defaut, erreur }: { id: string; defaut: string; erreur?: string }) {
  const { champs } = textesSocial[useLangue()];
  return (
    <ChampZone
      id={`${id}-description`}
      nom="description"
      label={champs.description}
      defaut={defaut}
      erreur={erreur}
      maxLength={DESCRIPTION_SOCIALE_MAX}
      rows={3}
      indice={remplir(champs.descriptionIndice, { max: DESCRIPTION_SOCIALE_MAX })}
    />
  );
}

export function FormulaireClub({ club }: { club?: { id: string; nom: string; description: string } }) {
  const { cadre, id, v, e } = useFormulaire(club ? actionModifierClub : actionCreerClub, {
    nom: club?.nom ?? '',
    description: club?.description ?? '',
  });
  const t = textesSocial[useLangue()];
  return (
    <Cadre cadre={cadre} libelle={club ? t.enregistrer : t.clubs.bouton}>
      {club ? <input type="hidden" name="clubId" value={club.id} /> : null}
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.champs.nom}
        defaut={v.nom}
        erreur={e.nom}
        requis
        maxLength={NOM_SOCIAL_MAX}
        indice={remplir(t.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
      />
      <Description id={id} defaut={v.description} erreur={e.description} />
    </Cadre>
  );
}

export function FormulaireChallenge({
  challenge,
  clubs = [],
}: {
  challenge?: { id: string; titre: string; description: string; debut: string; fin: string };
  /** Clubs où réserver un nouveau challenge ; une modification ne change pas le club. */
  clubs?: readonly { id: string; nom: string }[];
}) {
  const { cadre, id, v, e } = useFormulaire(challenge ? actionModifierChallenge : actionCreerChallenge, {
    titre: challenge?.titre ?? '',
    description: challenge?.description ?? '',
    debut: challenge?.debut ?? '',
    fin: challenge?.fin ?? '',
    clubId: '',
  });
  const t = textesSocial[useLangue()];
  return (
    <Cadre cadre={cadre} libelle={challenge ? t.enregistrer : t.challenges.bouton}>
      {challenge ? <input type="hidden" name="challengeId" value={challenge.id} /> : null}
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label={t.champs.titre}
        defaut={v.titre}
        erreur={e.titre}
        requis
        maxLength={NOM_SOCIAL_MAX}
        indice={remplir(t.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
      />
      <Description id={id} defaut={v.description} erreur={e.description} />
      <ChampTexte
        id={`${id}-debut`}
        nom="debut"
        type="date"
        label={t.champs.debut}
        defaut={v.debut}
        erreur={e.debut}
        requis
      />
      <ChampTexte id={`${id}-fin`} nom="fin" type="date" label={t.champs.fin} defaut={v.fin} erreur={e.fin} requis />
      {challenge ? null : (
        <ChampChoix
          id={`${id}-club`}
          nom="clubId"
          label={t.champs.club}
          defaut={v.clubId}
          erreur={e.clubId}
          options={[
            { valeur: '', libelle: t.champs.sansClub },
            ...clubs.map((club) => ({ valeur: club.id, libelle: club.nom })),
          ]}
        />
      )}
    </Cadre>
  );
}

export function FormulaireEvenement({
  evenement,
}: {
  evenement?: { id: string; titre: string; lieu: string; debutLe: string; description: string };
}) {
  const { cadre, id, v, e } = useFormulaire(evenement ? actionModifierEvenement : actionCreerEvenement, {
    titre: evenement?.titre ?? '',
    lieu: evenement?.lieu ?? '',
    debutLe: evenement?.debutLe ?? '',
    description: evenement?.description ?? '',
  });
  const t = textesSocial[useLangue()];
  return (
    <Cadre cadre={cadre} libelle={evenement ? t.enregistrer : t.evenements.bouton}>
      {evenement ? <input type="hidden" name="evenementId" value={evenement.id} /> : null}
      <ChampTexte
        id={`${id}-titre`}
        nom="titre"
        label={t.champs.titre}
        defaut={v.titre}
        erreur={e.titre}
        requis
        maxLength={NOM_SOCIAL_MAX}
        indice={remplir(t.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
      />
      <ChampTexte
        id={`${id}-lieu`}
        nom="lieu"
        label={t.champs.lieu}
        defaut={v.lieu}
        erreur={e.lieu}
        requis
        maxLength={NOM_SOCIAL_MAX}
      />
      <ChampTexte
        id={`${id}-date`}
        nom="debutLe"
        type="date"
        label={t.champs.date}
        defaut={v.debutLe}
        erreur={e.debutLe}
        requis
      />
      <Description id={id} defaut={v.description} erreur={e.description} />
    </Cadre>
  );
}
