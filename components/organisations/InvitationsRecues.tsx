'use client';

import { useActionState, useId } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { CeQuElleVoit } from '@/components/organisations/CeQuElleVoit';
import { MessageForm } from '@/components/ui/Champs';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { actionAccepterOrganisation, actionRefuserOrganisation } from '@/lib/actions/organisations';
import type { RoleOrganisation } from '@/lib/domain/organisations';
import { remplir } from '@/lib/i18n/remplir';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';

export interface InvitationRecue {
  organisationId: string;
  nom: string;
  role: RoleOrganisation;
  /** Échéance, écrite dans la langue de la page. */
  expire: string;
}

/**
 * Une invitation : le rôle proposé, ce que l'organisation verra, puis le choix. Sans adresse confirmée, la page dit quoi
 * faire : aucun bouton n'échoue. Refuser reste possible.
 */
function Invitation({
  invitation,
  adresseConfirmee,
  refuser,
  refus,
}: {
  invitation: InvitationRecue;
  adresseConfirmee: boolean;
  refuser: (formData: FormData) => void;
  refus: boolean;
}) {
  const [etat, accepter, enCours] = useActionState(actionAccepterOrganisation, {});
  const id = useId();
  const langue = useLangue();
  const textes = textesOrganisations[langue];
  const t = textes.accueil.invitations;
  const role = textes.roles[invitation.role];
  const cible = <input type="hidden" name="organisationId" value={invitation.organisationId} />;
  return (
    <article className="card pile" aria-labelledby={`${id}-nom`}>
      <h3 id={`${id}-nom`}>{invitation.nom}</h3>
      <p>
        <strong>{remplir(t.role, { role: role.nom })}</strong> {role.permet}
      </p>
      <p>{remplir(t.echeance, { date: invitation.expire })}</p>
      <h4 id={`${id}-voit`}>{textes.voit.titre}</h4>
      <CeQuElleVoit langue={langue} id={`${id}-regles`} />
      {adresseConfirmee ? (
        <form action={accepter} className="form">
          {cible}
          <MessageForm etat={etat} id={`${id}-reponse`} />
          <div className="btn-row">
            <button
              className="btn btn--primary"
              type="submit"
              disabled={enCours}
              aria-describedby={`${id}-nom ${id}-regles`}
            >
              {t.accepter}
            </button>
          </div>
        </form>
      ) : (
        <p className="callout callout--warn" role="note">
          {texteRiche(t.confirmer, { lien: (contenu) => <Lien href="/mon-espace/securite">{contenu}</Lien> })}
        </p>
      )}
      <form action={refuser} className="form">
        {cible}
        <p className="field__hint" id={`${id}-refus`}>
          {t.refus}
        </p>
        <div className="btn-row">
          <button className="btn btn--ghost" type="submit" disabled={refus} aria-describedby={`${id}-nom ${id}-refus`}>
            {t.refuser}
          </button>
        </div>
      </form>
    </article>
  );
}

/** Invitations au nom de la personne. Une invitation refusée quitte la liste : la réponse reçoit le focus. */
export function InvitationsRecues({
  invitations,
  adresseConfirmee,
}: {
  invitations: readonly InvitationRecue[];
  adresseConfirmee: boolean;
}) {
  const [etat, refuser, enCours] = useActionState(actionRefuserOrganisation, {});
  const t = textesOrganisations[useLangue()].accueil.invitations;
  return (
    <>
      <ReponseDeListe etat={etat} />
      {invitations.length === 0 ? <p>{t.aucune}</p> : null}
      {invitations.map((invitation) => (
        <Invitation
          key={invitation.organisationId}
          invitation={invitation}
          adresseConfirmee={adresseConfirmee}
          refuser={refuser}
          refus={enCours}
        />
      ))}
    </>
  );
}
