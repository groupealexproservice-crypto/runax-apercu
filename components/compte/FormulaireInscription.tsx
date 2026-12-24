'use client';

import { useActionState, useId } from 'react';
import { Lien, useT } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { ChampCase, ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { inscrire } from '@/lib/actions/compte';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';

/**
 * Inscription. L'âge minimal dépend du pays ou de la région de résidence (13 à 16 ans) : la page demande le pays et la
 * date de naissance sans annoncer l'âge exigé (filtre d'âge neutre). La date sert seulement à la vérification, côté
 * serveur, et n'est jamais conservée. Les pays arrivent nommés dans la langue de la page. `suite` : la page ouverte une
 * fois le compte créé.
 */
export function FormulaireInscription({
  pays,
  suite,
}: {
  pays: readonly { code: string; nom: string }[];
  suite: string;
}) {
  const [etat, action, enCours] = useActionState(inscrire, {});
  const t = useT();
  const id = useId();
  const v = etat.valeurs ?? {};
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <input type="hidden" name="suite" value={suite} />
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-pseudo`}
        nom="pseudo"
        label={t('account.fields.username')}
        defaut={v.pseudo ?? ''}
        erreur={e.pseudo}
        requis
        autoComplete="username"
        maxLength={24}
        indice={t('account.hints.username')}
      />
      <ChampTexte
        id={`${id}-courriel`}
        nom="courriel"
        type="email"
        label={t('account.fields.email')}
        defaut={v.courriel ?? ''}
        erreur={e.courriel}
        requis
        autoComplete="email"
        indice={t('account.hints.email')}
      />
      <ChampTexte
        id={`${id}-motdepasse`}
        nom="motDePasse"
        type="password"
        label={t('account.fields.password')}
        erreur={e.motDePasse}
        requis
        autoComplete="new-password"
        indice={t('account.hints.newPassword', { min: MOT_DE_PASSE_MIN })}
      />
      <ChampChoix
        id={`${id}-pays`}
        nom="pays"
        label={t('account.fields.country')}
        defaut={v.pays ?? ''}
        erreur={e.pays}
        requis
        indice={t('account.hints.country')}
        options={[
          { valeur: '', libelle: t('account.fields.choose') },
          ...pays.map((p) => ({ valeur: p.code, libelle: p.nom })),
        ]}
      />
      <ChampTexte
        id={`${id}-naissance`}
        nom="naissance"
        type="date"
        label={t('account.fields.birthDate')}
        defaut={v.naissance ?? ''}
        erreur={e.naissance}
        requis
        autoComplete="bday"
        indice={t('account.hints.birthDate')}
      />
      <ChampCase
        id={`${id}-politique`}
        nom="politique"
        label={texteRiche(t('account.consent.signUp'), {
          privacy: (texte) => <Lien href="/legal/confidentialite">{texte}</Lien>,
          terms: (texte) => <Lien href="/legal/conditions">{texte}</Lien>,
        })}
        erreur={e.politique}
        defaut={v.politique === 'on'}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t('account.signUp.pending') : t('account.signUp.submit')}
        </button>
      </div>
    </form>
  );
}
