'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, MessageForm } from '@/components/ui/Champs';
import { choisirLangueCourriels } from '@/lib/actions/securite';
import { textesReglages } from '@/lib/i18n/textes/reglages';

/**
 * Langue des courriels du compte, distincte de celle des pages. `pagesTraduites` dit si le site est aussi servi en
 * anglais (RUNAX_LANGUES) : l'indice le précise. Textes dans la langue de la page (lib/i18n/textes/reglages.ts) ;
 * les messages de l'action suivent la même langue.
 */
export function FormulaireLangueCourriels({ langue, pagesTraduites }: { langue: string; pagesTraduites: boolean }) {
  const [etat, action, enCours] = useActionState(choisirLangueCourriels, {});
  const id = useId();
  const t = textesReglages[useLangue()].langueCourriels;
  const options = [
    { valeur: 'fr', libelle: t.francais },
    { valeur: 'en', libelle: t.anglais },
  ];

  return (
    <form action={action} className="form" noValidate>
      <MessageForm etat={etat} id={`${id}-message`} />
      <ChampChoix
        id={`${id}-langue`}
        nom="langue"
        label={t.label}
        defaut={etat.valeurs?.langue ?? langue}
        options={options}
        indice={`${t.indice} ${pagesTraduites ? t.pagesTraduites : t.pagesEnFrancais}`}
      />
      <div className="btn-row">
        <button type="submit" className="btn btn--ghost" disabled={enCours}>
          {enCours ? t.enCours : t.bouton}
        </button>
      </div>
    </form>
  );
}
