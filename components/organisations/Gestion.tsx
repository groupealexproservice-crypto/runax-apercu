'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import {
  actionChangerRoleOrganisation,
  actionInviterOrganisation,
  actionRenommerOrganisation,
  actionRetirerDeOrganisation,
  actionRetirerInvitationOrganisation,
} from '@/lib/actions/organisations';
import { INVITATION_ORGANISATION_JOURS, NOM_ORGANISATION_MAX, type RoleOrganisation } from '@/lib/domain/organisations';
import { remplir } from '@/lib/i18n/remplir';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';

/** Gestes de la gestion et de l'administration d'une organisation. La page ne montre que ceux que le rôle permet. */

function ChoixDuRole({
  id,
  label,
  roles,
  defaut,
}: {
  id: string;
  label: string;
  roles: readonly RoleOrganisation[];
  defaut: string;
}) {
  const noms = textesOrganisations[useLangue()].roles;
  return (
    <ChampChoix
      id={id}
      nom="role"
      label={label}
      defaut={defaut}
      options={roles.map((role) => ({ valeur: role, libelle: noms[role].nom }))}
    />
  );
}

/** Invite un compte par son pseudo. `roles` : ceux que la personne peut proposer. */
export function InviterPersonne({
  organisationId,
  roles,
}: {
  organisationId: string;
  roles: readonly RoleOrganisation[];
}) {
  const [etat, envoyer, enCours] = useActionState(actionInviterOrganisation, {});
  const id = useId();
  const t = textesOrganisations[useLangue()].detail.inviter;
  return (
    <form action={envoyer} className="form" noValidate>
      <p>{remplir(t.lead, { n: INVITATION_ORGANISATION_JOURS })}</p>
      <input type="hidden" name="organisationId" value={organisationId} />
      <div className="champs-cote-a-cote">
        <ChampTexte
          id={`${id}-pseudo`}
          nom="pseudo"
          label={t.pseudo}
          defaut={etat.valeurs?.pseudo}
          erreur={etat.erreurs?.pseudo}
          autoComplete="off"
          requis
        />
        <ChoixDuRole id={`${id}-role`} label={t.role} roles={roles} defaut={etat.valeurs?.role ?? 'membre'} />
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--primary" type="submit" disabled={enCours}>
          {t.bouton}
        </button>
      </div>
    </form>
  );
}

export interface InvitationEnAttente {
  usagerId: string;
  pseudo: string;
  /** « Membre, valable jusqu'au… », dans la langue de la page. */
  ligne: string;
  retirable: boolean;
}

export function InvitationsEnAttente({
  organisationId,
  invitations,
}: {
  organisationId: string;
  invitations: readonly InvitationEnAttente[];
}) {
  const [etat, retirer, enCours] = useActionState(actionRetirerInvitationOrganisation, {});
  const t = textesOrganisations[useLangue()].detail.attente;
  return (
    <>
      <ReponseDeListe etat={etat} />
      {invitations.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <ul className="liste-gestion">
          {invitations.map(({ usagerId, pseudo, ligne, retirable }) => (
            <li key={usagerId}>
              <p>
                <strong>{pseudo}</strong> <span className="liste-gestion__role">{ligne}</span>
              </p>
              {retirable ? (
                <form action={retirer}>
                  <input type="hidden" name="organisationId" value={organisationId} />
                  <input type="hidden" name="usagerId" value={usagerId} />
                  <button
                    className="btn btn--ghost btn--sm"
                    type="submit"
                    disabled={enCours}
                    aria-label={`${t.retirer} (${pseudo})`}
                  >
                    {t.retirer}
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

export interface MembreAffiche {
  usagerId: string;
  pseudo: string;
  role: RoleOrganisation;
  /** « Membre, depuis le… », dans la langue de la page. */
  ligne: string;
  estMoi: boolean;
  /** Vrai si le rôle de la personne qui lit lui permet de le retirer. */
  retirable: boolean;
}

/** Rôle et retrait d'une personne, dans un volet : le retrait dit d'abord ce qu'il entraîne. */
function GestesDuMembre({
  organisationId,
  membre,
  roles,
  retirer,
  retrait,
}: {
  organisationId: string;
  membre: MembreAffiche;
  roles: readonly RoleOrganisation[];
  retirer: (formData: FormData) => void;
  retrait: boolean;
}) {
  const [etat, changer, enCours] = useActionState(actionChangerRoleOrganisation, {});
  const id = useId();
  const t = textesOrganisations[useLangue()].detail.membres;
  const cible = (
    <>
      <input type="hidden" name="organisationId" value={organisationId} />
      <input type="hidden" name="usagerId" value={membre.usagerId} />
    </>
  );
  return (
    <details className="signalement">
      <summary>
        {t.gerer}
        <span className="visually-hidden"> ({membre.pseudo})</span>
      </summary>
      {roles.length > 0 ? (
        <form action={changer} className="form">
          {cible}
          <ChoixDuRole id={`${id}-role`} label={t.role} roles={roles} defaut={etat.valeurs?.role ?? membre.role} />
          <MessageForm etat={etat} id={`${id}-message`} />
          <div className="btn-row">
            <button className="btn btn--ghost btn--sm" type="submit" disabled={enCours}>
              {t.enregistrer}
            </button>
          </div>
        </form>
      ) : null}
      <form action={retirer} className="form">
        {cible}
        <p className="field__hint" id={`${id}-retrait`}>
          {t.retirerTexte}
        </p>
        <div className="btn-row">
          <button
            className="btn btn--ghost btn--sm"
            type="submit"
            disabled={retrait}
            aria-describedby={`${id}-retrait`}
          >
            {t.retirer}
          </button>
        </div>
      </form>
    </details>
  );
}

/** Membres d'une organisation. `roles` : ceux que la personne peut donner, aucun hors de l'administration. */
export function MembresOrganisation({
  organisationId,
  membres,
  roles,
}: {
  organisationId: string;
  membres: readonly MembreAffiche[];
  roles: readonly RoleOrganisation[];
}) {
  const [etat, retirer, enCours] = useActionState(actionRetirerDeOrganisation, {});
  const t = textesOrganisations[useLangue()].detail.membres;
  return (
    <>
      <ReponseDeListe etat={etat} />
      <ul className="liste-gestion">
        {membres.map((membre) => (
          <li key={membre.usagerId}>
            <p>
              <strong>{membre.pseudo}</strong>
              {membre.estMoi ? ` (${t.vous})` : ''} <span className="liste-gestion__role">{membre.ligne}</span>
            </p>
            {membre.retirable ? (
              <GestesDuMembre
                organisationId={organisationId}
                membre={membre}
                roles={roles}
                retirer={retirer}
                retrait={enCours}
              />
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

export function RenommerOrganisation({ organisationId, nom }: { organisationId: string; nom: string }) {
  const [etat, envoyer, enCours] = useActionState(actionRenommerOrganisation, {});
  const id = useId();
  const t = textesOrganisations[useLangue()].detail.nom;
  return (
    <form action={envoyer} className="form" noValidate>
      <input type="hidden" name="organisationId" value={organisationId} />
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.label}
        defaut={etat.valeurs?.nom ?? nom}
        erreur={etat.erreurs?.nom}
        maxLength={NOM_ORGANISATION_MAX}
        autoComplete="off"
        requis
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <div className="btn-row">
        <button className="btn btn--ghost" type="submit" disabled={enCours}>
          {t.bouton}
        </button>
      </div>
    </form>
  );
}
