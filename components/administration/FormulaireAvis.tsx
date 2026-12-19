'use client';

import { useActionState, useId } from 'react';
import { ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import { preparerAvisEquipe } from '@/lib/actions/avis-incident';
import type { EtatForm } from '@/lib/actions/formulaire';
import {
  CONSIGNES_RUBRIQUES,
  LANGUES_AVIS,
  LIGNES_MAX,
  LONGUEUR_MAX,
  nomChamp,
  RUBRIQUES_AVIS,
  TITRES_RUBRIQUES,
  type LangueAvis,
} from '@/lib/domain/avis-incident';

const INITIAL: EtatForm = {};

const LEGENDES: Record<LangueAvis, string> = {
  fr: 'Texte en français',
  en: 'Texte en anglais',
};

/**
 * Préparation d'un avis d'incident par l'équipe : comptes visés, puis les six rubriques en français et en anglais.
 * Rien ne part à cette étape : la page de l'avis le montre tel qu'il partira, avant l'envoi confirmé.
 */
export function FormulaireAvis() {
  const [etat, preparer, enCours] = useActionState(preparerAvisEquipe, INITIAL);
  const id = useId();
  const e = etat.erreurs ?? {};
  const v = etat.valeurs ?? {};

  return (
    <form action={preparer} className="form" noValidate aria-labelledby={`${id}-titre`}>
      <h2 id={`${id}-titre`} className="carte-titre">
        Préparer un avis
      </h2>
      <MessageForm etat={etat} id={`${id}-message`} />
      <fieldset className="choix-avis" aria-describedby={e.cible ? `${id}-cible-erreur` : undefined}>
        <legend>Comptes à aviser</legend>
        <div className="choix-avis__option">
          <input type="radio" id={`${id}-cible-tous`} name="cible" value="tous" defaultChecked={v.cible === 'tous'} />
          <label htmlFor={`${id}-cible-tous`}>Tous les comptes</label>
        </div>
        <div className="choix-avis__option">
          <input
            type="radio"
            id={`${id}-cible-choisis`}
            name="cible"
            value="choisis"
            defaultChecked={v.cible === 'choisis'}
          />
          <label htmlFor={`${id}-cible-choisis`}>Seulement les comptes de la liste</label>
        </div>
        {e.cible ? (
          <p id={`${id}-cible-erreur`} className="field__error">
            {e.cible}
          </p>
        ) : null}
      </fieldset>
      <ChampZone
        id={`${id}-destinataires`}
        nom="destinataires"
        label="Liste des comptes"
        indice={`Seulement pour « Seulement les comptes de la liste » : un pseudo ou une adresse courriel exacte par ligne, ${LIGNES_MAX} au plus.`}
        erreur={e.destinataires}
        defaut={v.destinataires}
        rows={5}
      />
      {LANGUES_AVIS.map((langue) => (
        <fieldset key={langue} className="form">
          <legend className="carte-titre">{LEGENDES[langue]}</legend>
          {RUBRIQUES_AVIS.map((rubrique) => {
            const champ = nomChamp(langue, rubrique);
            const label =
              langue === 'fr' ? TITRES_RUBRIQUES.fr[rubrique] : <span lang="en">{TITRES_RUBRIQUES.en[rubrique]}</span>;
            const indice =
              langue === 'fr'
                ? CONSIGNES_RUBRIQUES[rubrique]
                : `Traduction de « ${TITRES_RUBRIQUES.fr[rubrique]} », telle qu’elle paraîtra dans le courriel en anglais.`;
            return rubrique === 'periode' ? (
              <ChampTexte
                key={champ}
                id={`${id}-${champ}`}
                nom={champ}
                label={label}
                indice={indice}
                requis
                maxLength={LONGUEUR_MAX[rubrique]}
                autoComplete="off"
                lang={langue}
                erreur={e[champ]}
                defaut={v[champ]}
              />
            ) : (
              <ChampZone
                key={champ}
                id={`${id}-${champ}`}
                nom={champ}
                label={label}
                indice={indice}
                requis
                maxLength={LONGUEUR_MAX[rubrique]}
                rows={4}
                lang={langue}
                erreur={e[champ]}
                defaut={v[champ]}
              />
            );
          })}
        </fieldset>
      ))}
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours}>
          {enCours ? 'Préparation…' : 'Préparer l’avis pour relecture'}
        </button>
      </div>
    </form>
  );
}
