'use client';

import { useActionState, useId } from 'react';
import { ChampCase, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { sauverProfil } from '@/lib/actions/compte';
import { BIOGRAPHIE_MAX, PRENOM_MAX } from '@/lib/domain/comptes';

export function FormulaireProfil({
  prenom,
  pseudo,
  biographie,
  profilPublic,
}: {
  prenom: string;
  pseudo: string;
  biographie: string;
  profilPublic: boolean;
}) {
  const [etat, action, enCours] = useActionState(sauverProfil, {});
  const id = useId();
  const v = etat.valeurs;
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-prenom`}
        nom="prenom"
        label="Prénom"
        defaut={v ? v.prenom : prenom}
        erreur={e.prenom}
        autoComplete="given-name"
        maxLength={PRENOM_MAX}
        indice="Facultatif. S’il est vide, l’écran Aujourd’hui affiche seulement « Bonjour »."
      />
      <ChampTexte
        id={`${id}-pseudo`}
        nom="pseudo"
        label="Pseudo public"
        defaut={v ? v.pseudo : pseudo}
        erreur={e.pseudo}
        requis
        autoComplete="username"
        maxLength={24}
        indice="De 3 à 24 caractères : lettres, chiffres, tirets ou tirets bas."
      />
      <ChampZone
        id={`${id}-biographie`}
        nom="biographie"
        label="Présentation"
        defaut={v ? v.biographie : biographie}
        erreur={e.biographie}
        maxLength={BIOGRAPHIE_MAX}
        indice={`${BIOGRAPHIE_MAX} caractères au maximum. Visible seulement si votre profil est public.`}
      />
      <ChampCase
        id={`${id}-public`}
        nom="profilPublic"
        label="Rendre mon profil visible aux membres connectés"
        defaut={v ? v.profilPublic === 'on' : profilPublic}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Enregistrement…' : 'Enregistrer le profil'}
        </button>
      </div>
    </form>
  );
}
