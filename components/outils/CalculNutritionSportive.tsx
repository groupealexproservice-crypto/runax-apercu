'use client';

import { useId, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import {
  calculerNutritionSportive,
  DOMAINE_NUTRITION_SPORTIVE,
  type ResultatNutritionSportive,
} from '@/lib/domain/nutrition-sportive';
import { intlLocale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesOutils } from '@/lib/i18n/textes/outils';

function lire(valeur: string): number | null {
  const n = Number(valeur.replace(',', '.'));
  return valeur.trim() === '' || !Number.isFinite(n) ? null : n;
}

function ecrire(n: number, langue: 'fr' | 'en'): string {
  return n.toLocaleString(intlLocale[langue], { maximumFractionDigits: 1 });
}

export function CalculNutritionSportive() {
  const langue = useLangue();
  const t = textesOutils[langue].nutritionSportive;
  const ids = { masse: useId(), duree: useId(), heures: useId(), condition: useId() };
  const [masse, setMasse] = useState('');
  const [duree, setDuree] = useState('');
  const [heures, setHeures] = useState('2');
  const [condition, setCondition] = useState(false);
  const [resultat, setResultat] = useState<ResultatNutritionSportive | null>(null);

  const calculer = () => {
    setResultat(
      calculerNutritionSportive({
        masseKg: lire(masse),
        dureeMin: lire(duree),
        heuresAvant: lire(heures),
        conditionMedicale: condition,
      }),
    );
  };

  return (
    <div className="pile">
      <p className="callout">{t.avertissement}</p>
      <p>{t.validation}</p>
      <form
        className="pile"
        onSubmit={(event) => {
          event.preventDefault();
          calculer();
        }}
      >
        <label htmlFor={ids.masse}>{t.masse}</label>
        <input id={ids.masse} inputMode="decimal" value={masse} onChange={(e) => setMasse(e.target.value)} />
        <label htmlFor={ids.duree}>{t.duree}</label>
        <input id={ids.duree} inputMode="decimal" value={duree} onChange={(e) => setDuree(e.target.value)} />
        <label htmlFor={ids.heures}>{t.heures}</label>
        <input id={ids.heures} inputMode="decimal" value={heures} onChange={(e) => setHeures(e.target.value)} />
        <label htmlFor={ids.condition}>
          <input
            id={ids.condition}
            type="checkbox"
            checked={condition}
            onChange={(e) => setCondition(e.target.checked)}
          />{' '}
          {t.condition}
        </label>
        <p className="small">
          {remplir(t.domaine, {
            mmin: DOMAINE_NUTRITION_SPORTIVE.masseKgMin,
            mmax: DOMAINE_NUTRITION_SPORTIVE.masseKgMax,
            dmin: DOMAINE_NUTRITION_SPORTIVE.dureeMinMin,
            dmax: DOMAINE_NUTRITION_SPORTIVE.dureeMinMax,
          })}
        </p>
        <button className="btn btn--primary" type="submit">
          {t.calculer}
        </button>
      </form>
      {resultat ? <Sortie resultat={resultat} langue={langue} /> : null}
    </div>
  );
}

function Sortie({ resultat, langue }: { resultat: ResultatNutritionSportive; langue: 'fr' | 'en' }) {
  const t = textesOutils[langue].nutritionSportive;
  if (resultat.etat === 'abstention') {
    return (
      <p role="status" className="callout">
        {t.abstention[resultat.raison]}
      </p>
    );
  }
  const ligne = (fourchette: { min: number; max: number; unite: string }) =>
    `${ecrire(fourchette.min, langue)}–${ecrire(fourchette.max, langue)} ${fourchette.unite}`;
  return (
    <div className="pile" role="status">
      <h2>{t.resultat}</h2>
      <ul className="liste-regles">
        <li>
          {t.avant} : {ligne(resultat.glucidesAvantG)}
        </li>
        <li>
          {t.pendant} : {ligne(resultat.glucidesPendantGParH)}
        </li>
        <li>
          {t.apres} : {resultat.glucidesApresGParH ? ligne(resultat.glucidesApresGParH) : t.apresCourt}
        </li>
        <li>
          {t.eau} : {t.eauTexte} ({ligne(resultat.hydratation.debitObserveLParH)})
        </li>
      </ul>
      <p>{t.pasMedical}</p>
      <h3>{t.sources}</h3>
      <ul className="liste-regles">
        {resultat.sources.map((source) => (
          <li key={source.id}>
            <a href={source.url} rel="noreferrer">
              {source.titre}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
