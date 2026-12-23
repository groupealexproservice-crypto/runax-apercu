'use client';

import { useActionState, useId } from 'react';
import { useLangue, useT } from '@/components/i18n/Langue';
import { ChampCase, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { sauverProfil } from '@/lib/actions/compte';
import { BIOGRAPHIE_MAX, PRENOM_MAX } from '@/lib/domain/comptes';
import { remplir } from '@/lib/i18n/remplir';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/** Textes dans la langue de la page (lib/i18n/textes/reglages.ts) ; les messages de l'action suivent la même langue. */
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
  const t = textesReglages[useLangue()].formulaireProfil;
  const tr = useT();
  const v = etat.valeurs;
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-prenom`}
        nom="prenom"
        label={t.prenom}
        defaut={v ? v.prenom : prenom}
        erreur={e.prenom}
        autoComplete="given-name"
        maxLength={PRENOM_MAX}
        indice={t.prenomIndice}
      />
      <ChampTexte
        id={`${id}-pseudo`}
        nom="pseudo"
        label={tr('account.fields.username')}
        defaut={v ? v.pseudo : pseudo}
        erreur={e.pseudo}
        requis
        autoComplete="username"
        maxLength={24}
        indice={t.pseudoIndice}
      />
      <ChampZone
        id={`${id}-biographie`}
        nom="biographie"
        label={t.presentation}
        defaut={v ? v.biographie : biographie}
        erreur={e.biographie}
        maxLength={BIOGRAPHIE_MAX}
        indice={remplir(t.presentationIndice, { max: BIOGRAPHIE_MAX })}
      />
      <ChampCase
        id={`${id}-public`}
        nom="profilPublic"
        label={t.public}
        defaut={v ? v.profilPublic === 'on' : profilPublic}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
    </form>
  );
}
