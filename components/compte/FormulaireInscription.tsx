'use client';

import Link from 'next/link';
import { useActionState, useId } from 'react';
import { ChampCase, ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { inscrire } from '@/lib/actions/compte';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';

/**
 * Inscription. L'âge minimal dépend du pays ou de la région de résidence (13 à 16 ans) : la page demande le pays et la
 * date de naissance sans annoncer l'âge exigé (filtre d'âge neutre). La date sert seulement à la vérification, côté
 * serveur, et n'est jamais conservée.
 */
export function FormulaireInscription({ pays }: { pays: readonly { code: string; nom: string }[] }) {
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
      <ChampChoix
        id={`${id}-pays`}
        nom="pays"
        label="Pays ou région de résidence"
        defaut={v.pays ?? ''}
        erreur={e.pays}
        requis
        indice="L’âge minimal pour créer un compte dépend des lois de votre pays ou de votre région."
        options={[{ valeur: '', libelle: 'Choisissez…' }, ...pays.map((p) => ({ valeur: p.code, libelle: p.nom }))]}
      />
      <ChampTexte
        id={`${id}-naissance`}
        nom="naissance"
        type="date"
        label="Date de naissance"
        defaut={v.naissance ?? ''}
        erreur={e.naissance}
        requis
        autoComplete="bday"
        indice="Elle sert seulement à vérifier l’âge minimal. Elle n’est pas conservée."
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
