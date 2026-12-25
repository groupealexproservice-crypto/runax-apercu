'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { ACopier } from '@/components/ui/ACopier';
import { ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { actionCreerInvitation, actionRetirerInvitation } from '@/lib/actions/clubs';
import { DUREES_INVITATION, PLACES_INVITATION_MAX, type EtatInvitation } from '@/lib/domain/clubs';
import { textesClubs } from '@/lib/i18n/textes/clubs';

export interface InvitationAffichee {
  id: string;
  /** « 3 sur 10 · jusqu'au 1er janvier 2027 », écrit dans la langue de la page. */
  ligne: string;
  pseudo: string;
  etat: EtatInvitation;
}

/** Invitations d'un club : créer un lien, voir où en sont ceux qui courent, en retirer un. */
export function Invitations({
  club,
  invitations,
}: {
  club: { id: string; slug: string };
  invitations: readonly InvitationAffichee[];
}) {
  const [creee, creer, creation] = useActionState(actionCreerInvitation, {});
  const [retiree, retirer, retrait] = useActionState(actionRetirerInvitation, {});
  const id = useId();
  const t = textesClubs[useLangue()].gestion.invitations;
  const e = creee.erreurs ?? {};
  // Une invitation retirée emporte son lien : il ne marcherait plus.
  const lien = invitations.some((invitation) => invitation.id === creee.lien?.invitationId) ? creee.lien : null;
  const reponse = creee.reussi && !lien ? {} : creee;
  return (
    <>
      <form action={creer} className="form" noValidate>
        <input type="hidden" name="clubId" value={club.id} />
        <input type="hidden" name="slug" value={club.slug} />
        <div className="champs-cote-a-cote">
          <ChampChoix
            id={`${id}-jours`}
            nom="jours"
            label={t.jours}
            defaut={creee.valeurs?.jours ?? '7'}
            erreur={e.jours}
            options={DUREES_INVITATION.map((jours) => ({ valeur: String(jours), libelle: t.durees[`${jours}`] }))}
          />
          <ChampTexte
            id={`${id}-places`}
            nom="places"
            label={t.places}
            defaut={creee.valeurs?.places ?? '10'}
            erreur={e.places}
            inputMode="numeric"
            maxLength={String(PLACES_INVITATION_MAX).length}
            requis
          />
        </div>
        <MessageForm etat={reponse} id={`${id}-message`} />
        <div className="btn-row">
          <button className="btn btn--primary" type="submit" disabled={creation}>
            {t.bouton}
          </button>
        </div>
      </form>
      {/* Le lien, montré une seule fois. */}
      {lien ? <ACopier key={lien.invitationId} valeur={lien.adresse} libelle={t.lien} textes={t} /> : null}
      <h3>{t.enCours}</h3>
      <ReponseDeListe etat={retiree} />
      {invitations.length === 0 ? (
        <p>{t.aucune}</p>
      ) : (
        <ul className="liste-gestion">
          {invitations.map((invitation) => (
            <li key={invitation.id}>
              <div>
                <p>
                  <strong>{t.etats[invitation.etat]}</strong> {invitation.ligne}
                </p>
                <p className="small">{texteRiche(t.par, { pseudo: () => invitation.pseudo })}</p>
              </div>
              <form action={retirer}>
                <input type="hidden" name="id" value={invitation.id} />
                <input type="hidden" name="slug" value={club.slug} />
                <button
                  className="btn btn--ghost btn--sm"
                  type="submit"
                  disabled={retrait}
                  aria-label={`${t.retirer} (${invitation.ligne})`}
                >
                  {t.retirer}
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
