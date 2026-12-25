'use client';

import { useState } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone } from '@/components/ui/Champs';
import { Cadre, useFormulaire } from '@/components/ui/Formulaire';
import { ajouterMaMesure, corrigerMaMesure } from '@/lib/actions/lab';
import type { EtatForm } from '@/lib/actions/formulaire';
import {
  DESCRIPTIONS_INDICATEURS,
  estIndicateur,
  formaterMesure,
  INDICATEURS,
  METHODE_MAX,
  nombreSeul,
  NOTE_MESURE_MAX,
  REALISE_PAR_MAX,
  sourcesDe,
  uniteDe,
  type Indicateur,
  type Mesure,
  type SourceMesure,
} from '@/lib/domain/mesures';
import { remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Ce que la personne vient de choisir, tant que le formulaire n'est pas envoyé : l'unité et les sources en dépendent. */
interface Choix {
  pour: EtatForm;
  indicateur: Indicateur;
}

/** Ajoute une mesure, ou en corrige une : l'indicateur d'une mesure ne change pas, sa valeur et sa source oui. */
export function FormulaireMesure({ aujourdhui, mesure }: { aujourdhui: string; mesure?: Mesure }) {
  const langue = useLangue();
  const { mesures: t, indicateurs } = textesLab[langue];
  const { cadre, id, v, e } = useFormulaire(mesure ? corrigerMaMesure : ajouterMaMesure, {
    indicateur: mesure?.indicateur ?? 'fc-max',
    source: mesure?.source ?? '',
    valeur: mesure ? nombreSeul(mesure.indicateur, mesure.valeur, langue) : '',
    date: mesure?.mesureLe ?? aujourdhui,
    methode: mesure?.methode ?? '',
    realisePar: mesure?.realisePar ?? '',
    note: mesure?.note ?? '',
  });
  const [choix, choisir] = useState<Choix | null>(null);
  const indicateur =
    choix?.pour === cadre.etat ? choix.indicateur : estIndicateur(v.indicateur) ? v.indicateur : INDICATEURS[0];
  const { min, max, unite } = DESCRIPTIONS_INDICATEURS[indicateur];
  const sources = sourcesDe(indicateur);
  const bornes = {
    unite: uniteDe(indicateur, langue),
    min: nombreSeul(indicateur, min, langue),
    max: nombreSeul(indicateur, max, langue),
  };

  return (
    <Cadre cadre={cadre} libelle={mesure ? t.enregistrer : t.envoyer}>
      {mesure ? (
        <>
          <input type="hidden" name="mesureId" value={mesure.id} />
          <input type="hidden" name="indicateur" value={mesure.indicateur} />
          <p>
            <strong>{indicateurs[indicateur].nom}</strong> {formaterMesure(indicateur, mesure.valeur, langue)}
          </p>
        </>
      ) : (
        <ChampChoix
          id={`${id}-indicateur`}
          nom="indicateur"
          label={t.champs.indicateur}
          indice={indicateurs[indicateur].aide}
          erreur={e.indicateur}
          defaut={v.indicateur}
          options={INDICATEURS.map((valeur) => ({ valeur, libelle: indicateurs[valeur].nom }))}
          quandChange={(valeur) => {
            if (estIndicateur(valeur)) choisir({ pour: cadre.etat, indicateur: valeur });
          }}
        />
      )}
      <ChampChoix
        key={indicateur}
        id={`${id}-source`}
        nom="source"
        label={t.champs.source}
        erreur={e.source}
        defaut={sources.includes(v.source as SourceMesure) ? v.source : sources[0]}
        options={sources.map((valeur) => ({ valeur, libelle: t.sources[valeur] }))}
      />
      <ChampTexte
        id={`${id}-valeur`}
        nom="valeur"
        label={t.champs.valeur}
        indice={remplir(unite === 'allure' ? t.champs.allureIndice : t.champs.valeurIndice, bornes)}
        erreur={e.valeur}
        defaut={v.valeur}
        inputMode={unite === 'allure' ? 'text' : 'decimal'}
        autoComplete="off"
        maxLength={8}
      />
      <ChampTexte id={`${id}-date`} nom="date" type="date" label={t.champs.date} erreur={e.date} defaut={v.date} />
      <ChampTexte
        id={`${id}-methode`}
        nom="methode"
        label={t.champs.methode}
        indice={t.champs.methodeIndice}
        erreur={e.methode}
        defaut={v.methode}
        maxLength={METHODE_MAX}
        autoComplete="off"
      />
      <ChampTexte
        id={`${id}-par`}
        nom="realisePar"
        label={t.champs.par}
        indice={t.champs.parIndice}
        erreur={e.realisePar}
        defaut={v.realisePar}
        maxLength={REALISE_PAR_MAX}
        autoComplete="off"
      />
      <ChampZone
        id={`${id}-note`}
        nom="note"
        label={t.champs.note}
        erreur={e.note}
        defaut={v.note}
        rows={3}
        maxLength={NOTE_MESURE_MAX}
      />
      {mesure ? (
        <p>
          <Lien href="/mon-espace/lab/mesures">{t.abandonner}</Lien>
        </p>
      ) : null}
    </Cadre>
  );
}
