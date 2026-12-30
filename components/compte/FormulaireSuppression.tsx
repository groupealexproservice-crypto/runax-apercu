'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampTexte, MessageForm } from '@/components/ui/Champs';
import { supprimerMonCompte } from '@/lib/actions/compte';
import { MOTS_CONFIRMATION_SUPPRESSION } from '@/lib/domain/comptes';
import { remplir } from '@/lib/i18n/remplir';
import { textesConfidentialite } from '@/lib/i18n/textes/confidentialite';

/**
 * Suppression du compte : le mot à écrire est celui de la langue de la page (SUPPRIMER, DELETE), celui que l'action
 * vérifie. Textes dans la langue de la page (lib/i18n/textes/confidentialite.ts).
 */
export function FormulaireSuppression() {
  const [etat, action, enCours] = useActionState(supprimerMonCompte, {});
  const id = useId();
  const langue = useLangue();
  const t = textesConfidentialite[langue].suppression;
  const e = etat.erreurs ?? {};

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampTexte
        id={`${id}-confirmation`}
        nom="confirmation"
        label={remplir(t.libelle, { mot: MOTS_CONFIRMATION_SUPPRESSION[langue] })}
        defaut={etat.valeurs?.confirmation}
        erreur={e.confirmation}
        requis
        autoComplete="off"
        indice={t.indice}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
    </form>
  );
}
