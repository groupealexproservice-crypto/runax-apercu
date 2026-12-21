'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { demanderMonChangementAdresse } from '@/lib/actions/securite';
import { remplir } from '@/lib/i18n/remplir';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/**
 * Demande de changement d'adresse : la nouvelle adresse et le mot de passe actuel. `titreId` nomme le formulaire par
 * son titre : la page en compte un autre avec un champ « Mot de passe actuel ». `joursRetablissement` est la durée de
 * validité du lien envoyé à l'ancienne adresse, donnée par la page (lib/serveur/courriel/gabarits.ts). Textes dans la
 * langue de la page (lib/i18n/textes/reglages.ts) ; les messages de l'action suivent la même langue.
 */
export function FormulaireChangementAdresse({
  titreId,
  joursRetablissement,
}: {
  titreId: string;
  joursRetablissement: number;
}) {
  const [etat, action, enCours] = useActionState(demanderMonChangementAdresse, {});
  const id = useId();
  const t = textesReglages[useLangue()].changementAdresse;
  const v = etat.valeurs ?? {};
  const e = etat.erreurs ?? {};

  return (
    // La clé change après un succès : le mot de passe saisi ne reste pas dans le champ.
    <form key={etat.reussi ? 'fait' : 'saisie'} action={action} className="form" aria-labelledby={titreId} noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-nouvelle`}
        nom="nouvelle"
        type="email"
        label={t.nouvelle}
        defaut={etat.reussi ? '' : (v.nouvelle ?? '')}
        erreur={e.nouvelle}
        requis
        autoComplete="email"
      />
      <ChampTexte
        id={`${id}-mot-de-passe`}
        nom="motDePasse"
        type="password"
        label={t.actuel}
        erreur={e.motDePasse}
        requis
        autoComplete="current-password"
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
      <p className="small">{remplir(t.note, { jours: joursRetablissement })}</p>
    </form>
  );
}
