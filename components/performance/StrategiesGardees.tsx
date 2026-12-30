'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, MessageForm } from '@/components/ui/Champs';
import { garderMaStrategie, noterMesRavitaillements, renommerMaStrategie } from '@/lib/actions/strategies-course';
import { remplir } from '@/lib/i18n/remplir';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import {
  LIGNES_RAVITAILLEMENT,
  NOM_STRATEGIE_MAX,
  RAVITAILLEMENT_TEXTE_MAX,
} from '@/lib/performance-lab/strategies-gardees';

/** Garde le parcours affiché : un nom, et la course à venir à laquelle il sert. */
export function GarderStrategie({
  saisie,
  courses,
}: {
  /** Champs du calcul, tels que l'adresse les porte. */
  saisie: Readonly<Record<string, string>>;
  courses: readonly { valeur: string; libelle: string }[];
}) {
  const [etat, garder, enCours] = useActionState(garderMaStrategie, {});
  const id = useId();
  const t = textesStrategie[useLangue()].garder;
  return (
    <form action={garder} className="form">
      {Object.entries(saisie).map(([nom, valeur]) => (
        <input key={nom} type="hidden" name={nom} value={valeur} />
      ))}
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.nom}
        indice={t.nomIndice}
        defaut={etat.valeurs?.nom}
        maxLength={NOM_STRATEGIE_MAX}
        autoComplete="off"
        requis
      />
      <ChampChoix
        id={`${id}-objectif`}
        nom="objectifId"
        label={t.objectif}
        options={courses}
        defaut={etat.valeurs?.objectifId ?? courses[0]?.valeur}
        requis
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {t.bouton}
      </button>
    </form>
  );
}

interface Cible {
  id: string;
  version: string;
}

export function RenommerStrategie({ cible, nom }: { cible: Cible; nom: string }) {
  const [etat, renommer, enCours] = useActionState(renommerMaStrategie, {});
  const id = useId();
  const t = textesStrategie[useLangue()];
  return (
    <form action={renommer} className="form">
      <input type="hidden" name="id" value={cible.id} />
      <input type="hidden" name="version" value={cible.version} />
      <ChampTexte
        id={`${id}-nom`}
        nom="nom"
        label={t.garder.nom}
        defaut={etat.valeurs?.nom ?? nom}
        maxLength={NOM_STRATEGIE_MAX}
        autoComplete="off"
        requis
      />
      <MessageForm etat={etat} id={`${id}-message`} />
      <button className="btn btn--ghost" type="submit" disabled={enCours}>
        {t.fiche.renommer}
      </button>
    </form>
  );
}

/** Ce que la personne prévoit de prendre et ce qu'elle a pris, dans ses mots. Deux lignes vides suivent celles déjà écrites. */
export function RavitaillementsStrategie({
  cible,
  items,
}: {
  cible: Cible;
  /** Lieu déjà écrit dans la langue de la page. */
  items: readonly { lieu: string; prevu: string; pris: string }[];
}) {
  const [etat, noter, enCours] = useActionState(noterMesRavitaillements, {});
  const id = useId();
  const t = textesStrategie[useLangue()].fiche.ravitaillements;
  const champ = (nom: string, label: string, garde: string | undefined) => ({
    ...{ id: `${id}-${nom}`, nom, label, erreur: etat.erreurs?.[nom], autoComplete: 'off' },
    defaut: etat.valeurs?.[nom] ?? garde,
  });
  return (
    <form action={noter} className="form" noValidate>
      <input type="hidden" name="id" value={cible.id} />
      <input type="hidden" name="version" value={cible.version} />
      {LIGNES_RAVITAILLEMENT.slice(0, items.length + 2).map((n) => {
        const ligne = items[n - 1];
        return (
          <div className="champs-cote-a-cote" key={n}>
            <ChampTexte {...champ(`lieu${n}`, remplir(t.lieu, { n }), ligne?.lieu)} inputMode="decimal" />
            <ChampTexte
              {...champ(`prevu${n}`, remplir(t.prevu, { n }), ligne?.prevu)}
              maxLength={RAVITAILLEMENT_TEXTE_MAX}
            />
            <ChampTexte
              {...champ(`pris${n}`, remplir(t.pris, { n }), ligne?.pris)}
              maxLength={RAVITAILLEMENT_TEXTE_MAX}
            />
          </div>
        );
      })}
      <MessageForm etat={etat} id={`${id}-message`} />
      <button className="btn btn--primary" type="submit" disabled={enCours}>
        {t.enregistrer}
      </button>
    </form>
  );
}
