'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampCase, MessageForm } from '@/components/ui/Champs';
import { definirPartages } from '@/lib/actions/coaching';
import { CATEGORIES_PARTAGE, type CategoriePartage } from '@/lib/domain/partages-suivi';
import { textesCoaching } from '@/lib/i18n/textes/coaching';
import { typographierPour } from '@/lib/i18n/typographie';

/** Choix de l'athlète : ce que son coach lit d'avant leur suivi. Rien n'est coché tant qu'elle ne l'a pas fait. */
export function PartagesSuivi({
  affectationId,
  partages,
}: {
  affectationId: string;
  partages: readonly CategoriePartage[];
}) {
  const [etat, formAction, enCours] = useActionState(definirPartages, {});
  const id = useId();
  const langue = useLangue();
  const t = textesCoaching[langue];

  return (
    <form action={formAction} className="form">
      <input type="hidden" name="affectationId" value={affectationId} />
      <fieldset aria-describedby={`${id}-aide`}>
        <legend>{t.partagesTitre}</legend>
        <p className="small" id={`${id}-aide`}>
          {typographierPour(langue, t.partagesAide)}
        </p>
        <div className="cases-en-colonnes">
          {CATEGORIES_PARTAGE.map((categorie) => {
            const coche = etat.valeurs ? etat.valeurs[categorie] === 'on' : partages.includes(categorie);
            return (
              <ChampCase
                // La clé suit la valeur enregistrée : après l'envoi, la case montre ce que le serveur a gardé.
                key={`${categorie}-${coche}`}
                id={`${id}-${categorie}`}
                nom={categorie}
                label={typographierPour(langue, t.partagesCategories[categorie])}
                defaut={coche}
              />
            );
          })}
        </div>
      </fieldset>
      <div className="btn-row">
        <button type="submit" className="btn btn--sm btn--ghost" disabled={enCours}>
          {t.partagesEnregistrer}
        </button>
      </div>
      <MessageForm etat={etat} id={`${id}-message`} />
    </form>
  );
}
