'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { ChampCase, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { inscrire } from '@/lib/actions/compte';
import { AGE_MINIMUM, MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';

export function FormulaireInscription() {
  const [etat, action, enCours] = useActionState(inscrire, {});
  const id = useId();
  const v = etat.valeurs ?? {};
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-pseudo`}
        nom="pseudo"
        label="Pseudo public"
        defaut={v.pseudo ?? ''}
        erreur={e.pseudo}
        requis
        autoComplete="username"
        maxLength={24}
        indice="De 3 à 24 caractères : lettres, chiffres, tirets ou tirets bas. Il sera visible dans la communauté."
      />
      <ChampTexte
        id={`${id}-courriel`}
        nom="courriel"
        type="email"
        label="Courriel"
        defaut={v.courriel ?? ''}
        erreur={e.courriel}
        requis
        autoComplete="email"
        indice="Sert à vous connecter. Il n’est jamais affiché aux autres membres."
      />
      <ChampTexte
        id={`${id}-motdepasse`}
        nom="motDePasse"
        type="password"
        label="Mot de passe"
        erreur={e.motDePasse}
        requis
        autoComplete="new-password"
        indice={`${MOT_DE_PASSE_MIN} caractères minimum. Une phrase de passe est plus sûre qu’un mot court.`}
      />
      <ChampCase
        id={`${id}-age`}
        nom="ageConfirme"
        label={`J’ai ${AGE_MINIMUM} ans ou plus.`}
        erreur={e.ageConfirme}
        defaut={v.ageConfirme === 'on'}
      />
      <ChampCase
        id={`${id}-politique`}
        nom="politique"
        label={
          <>
            J’ai lu la <Link href="/legal/confidentialite">politique de confidentialité</Link> et j’accepte les{' '}
            <Link href="/legal/conditions">conditions d’utilisation</Link>.
          </>
        }
        erreur={e.politique}
        defaut={v.politique === 'on'}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Création du compte…' : 'Créer mon compte'}
        </button>
      </div>
    </form>
  );
}
