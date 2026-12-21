'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { changerMonMotDePasse } from '@/lib/actions/securite';
import { MOT_DE_PASSE_MIN } from '@/lib/domain/comptes';
import { remplir } from '@/lib/i18n/remplir';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/**
 * `titreId` nomme le formulaire par son titre : la page en compte un autre avec un champ « Mot de passe actuel ».
 * Textes dans la langue de la page (lib/i18n/textes/reglages.ts) ; les messages de l'action suivent la même langue.
 */
export function FormulaireChangementMotDePasse({ titreId }: { titreId: string }) {
  const [etat, action, enCours] = useActionState(changerMonMotDePasse, {});
  const id = useId();
  const t = textesReglages[useLangue()].motDePasse;
  const tr = useT();
  const e = etat.erreurs ?? {};

  return (
    // La clé change après un succès : les champs de mot de passe se vident.
    <form key={etat.reussi ? 'fait' : 'saisie'} action={action} className="form" aria-labelledby={titreId} noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-actuel`}
        nom="actuel"
        type="password"
        label={t.actuel}
        erreur={e.actuel}
        requis
        autoComplete="current-password"
      />
      <ChampTexte
        id={`${id}-nouveau`}
        nom="motDePasse"
        type="password"
        label={tr('account.fields.newPassword')}
        erreur={e.motDePasse}
        requis
        autoComplete="new-password"
        indice={remplir(t.indice, { min: MOT_DE_PASSE_MIN })}
      />
      <ChampTexte
        id={`${id}-confirmation`}
        nom="confirmation"
        type="password"
        label={tr('account.fields.confirmNewPassword')}
        erreur={e.confirmation}
        requis
        autoComplete="new-password"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
      <p className="small">{t.note}</p>
    </form>
  );
}
