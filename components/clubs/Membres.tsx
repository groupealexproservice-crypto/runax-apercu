'use client';

import { useActionState, useId } from 'react';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, MessageForm } from '@/components/ui/Champs';
import { actionChangerRole, actionLeverExclusion, actionRetirerMembre } from '@/lib/actions/clubs';
import type { RoleClub } from '@/lib/domain/clubs';
import { textesClubs } from '@/lib/i18n/textes/clubs';

interface Cible {
  id: string;
  slug: string;
}

export interface MembreGere {
  usagerId: string;
  pseudo: string;
  role: RoleClub;
  /** « Responsable », « Administration »…, dans la langue de la page. */
  libelle: string;
  estMoi: boolean;
  modifiable: boolean;
}

/** Rôle et retrait d'un membre, dans un volet : le retrait dit d'abord ce qu'il entraîne. */
function GestesDuMembre({
  club,
  membre,
  roles,
  retirer,
  retrait,
}: {
  club: Cible;
  membre: MembreGere;
  roles: readonly RoleClub[];
  retirer: (formData: FormData) => void;
  retrait: boolean;
}) {
  const [etat, changer, enCours] = useActionState(actionChangerRole, {});
  const id = useId();
  const textes = textesClubs[useLangue()];
  const t = textes.gestion.membres;
  const cible = (
    <>
      <input type="hidden" name="clubId" value={club.id} />
      <input type="hidden" name="slug" value={club.slug} />
      <input type="hidden" name="usagerId" value={membre.usagerId} />
    </>
  );
  return (
    <details className="signalement">
      <summary>
        {t.gerer}
        <span className="visually-hidden"> ({membre.pseudo})</span>
      </summary>
      <form action={changer} className="form">
        {cible}
        <ChampChoix
          id={`${id}-role`}
          nom="role"
          label={t.role}
          defaut={etat.valeurs?.role ?? membre.role}
          options={roles.map((role) => ({ valeur: role, libelle: textes.roles[role] }))}
        />
        <MessageForm etat={etat} id={`${id}-message`} />
        <div className="btn-row">
          <button className="btn btn--ghost btn--sm" type="submit" disabled={enCours}>
            {t.enregistrer}
          </button>
        </div>
      </form>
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

/** Membres d'un club, pour son administration. `roles` : ceux qu'elle peut donner. */
export function Membres({
  club,
  membres,
  roles,
}: {
  club: Cible;
  membres: readonly MembreGere[];
  roles: readonly RoleClub[];
}) {
  const [retire, retirer, retrait] = useActionState(actionRetirerMembre, {});
  const t = textesClubs[useLangue()].gestion.membres;
  return (
    <>
      <ReponseDeListe etat={retire} />
      <ul className="liste-gestion">
        {membres.map((membre) => (
          <li key={membre.usagerId}>
            <p>
              <strong>{membre.pseudo}</strong>
              {membre.estMoi ? ` (${t.vous})` : ''}
              <span className="liste-gestion__role">{membre.libelle}</span>
            </p>
            {membre.modifiable ? (
              <GestesDuMembre club={club} membre={membre} roles={roles} retirer={retirer} retrait={retrait} />
            ) : null}
          </li>
        ))}
      </ul>
    </>
  );
}

/** Personnes retirées du club : tant que leur retrait n'est pas levé, elles ne reviennent pas. */
export function Exclus({
  club,
  exclus,
}: {
  club: Cible;
  exclus: readonly { usagerId: string; pseudo: string; ligne: string }[];
}) {
  const [levee, lever, enCours] = useActionState(actionLeverExclusion, {});
  const t = textesClubs[useLangue()].gestion.exclus;
  if (exclus.length === 0 && !levee.message) return null;
  return (
    <section aria-labelledby="retires">
      <h2 id="retires">{t.titre}</h2>
      <p>{t.lead}</p>
      <ReponseDeListe etat={levee} />
      <ul className="liste-gestion">
        {exclus.map((exclu) => (
          <li key={exclu.usagerId}>
            <p>
              <strong>{exclu.pseudo}</strong> {exclu.ligne}
            </p>
            <form action={lever}>
              <input type="hidden" name="clubId" value={club.id} />
              <input type="hidden" name="slug" value={club.slug} />
              <input type="hidden" name="usagerId" value={exclu.usagerId} />
              <button
                className="btn btn--ghost btn--sm"
                type="submit"
                disabled={enCours}
                aria-label={`${t.lever} (${exclu.pseudo})`}
              >
                {t.lever}
              </button>
            </form>
          </li>
        ))}
      </ul>
    </section>
  );
}
