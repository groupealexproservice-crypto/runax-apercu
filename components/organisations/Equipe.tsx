'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { actionCreerOrganisation, actionDesignerAdministration } from '@/lib/actions/organisations-equipe';
import { NOM_ORGANISATION_MAX } from '@/lib/domain/organisations';

/** Gestes de l'équipe sur les organisations (app/administration/organisations). En français seulement. */

const PSEUDO = 'Pseudo de la personne qui l’administrera';

export function FormulaireOrganisation() {
  const [etat, envoyer, enCours] = useActionState(actionCreerOrganisation, {});
  const id = useId();
  return (
    <form action={envoyer} className="form" noValidate>
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label="Nom de l’organisation"
        defaut={etat.valeurs?.nom}
        erreur={etat.erreurs?.nom}
        maxLength={NOM_ORGANISATION_MAX}
        autoComplete="off"
        requis
      />
      <ChampTexte
        id={`${id}-pseudo`}
        nom="pseudo"
        label={PSEUDO}
        indice="Un compte qui existe déjà. Aucun courriel ne part : prévenez cette personne vous-même."
        defaut={etat.valeurs?.pseudo}
        erreur={etat.erreurs?.pseudo}
        autoComplete="off"
        requis
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          Créer l’organisation
        </button>
      </div>
    </form>
  );
}

/** Pour une organisation que personne n'administre. Une seule personne est désignée à la fois. */
export function DesignerAdministration({ organisationId, nom }: { organisationId: string; nom: string }) {
  const [etat, envoyer, enCours] = useActionState(actionDesignerAdministration, {});
  const id = useId();
  return (
    <details className="signalement">
      <summary>
        Désigner qui l’administre<span className="visually-hidden"> ({nom})</span>
      </summary>
      <form action={envoyer} className="form" noValidate>
        <input type="hidden" name="organisationId" value={organisationId} />
        <ChampTexte
          id={`${id}-pseudo`}
          nom="pseudo"
          label={PSEUDO}
          indice="Cette invitation remplace celle qui attend encore, s’il y en a une."
          defaut={etat.valeurs?.pseudo}
          erreur={etat.erreurs?.pseudo}
          autoComplete="off"
          requis
        />
        <MessageForm etat={etat} id={`${id}-message`} />
        <div className="btn-row">
          <button className="btn btn--ghost" type="submit" disabled={enCours}>
            Inviter à l’administrer
          </button>
        </div>
      </form>
    </details>
  );
}
