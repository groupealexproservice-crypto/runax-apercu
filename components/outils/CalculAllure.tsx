'use client';

import { useId, useMemo, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { DISTANCES_CALCUL, libelleDistance, predireRiegel } from '@/lib/domain/riegel';
import {
  allureDepuisTemps,
  formaterAllure,
  formaterTemps,
  formaterVitesse,
  parseTemps,
  vitesseKmh,
} from '@/lib/domain/temps';
import { textesOutils } from '@/lib/i18n/textes/outils';

export function CalculAllure() {
  const langue = useLangue();
  const t = textesOutils[langue].allure;
  const idTemps = useId();
  const idDistance = useId();
  const [distanceId, setDistanceId] = useState('5km');
  const [saisie, setSaisie] = useState('');

  const source = DISTANCES_CALCUL.find((d) => d.id === distanceId);
  const tempsSec = useMemo(() => (saisie.trim() === '' ? null : parseTemps(saisie)), [saisie]);
  const distanceValide = source !== undefined && Number.isFinite(source.km) && source.km > 0;
  const tempsInvalide = saisie.trim() !== '' && tempsSec === null;
  const valide = distanceValide && tempsSec !== null;

  const allure = valide && source ? allureDepuisTemps(source.km, tempsSec) : null;
  const predictions =
    valide && source && tempsSec !== null
      ? DISTANCES_CALCUL.filter((d) => d.id !== source.id).map((d) => {
          const temps = predireRiegel(tempsSec, source.km, d.km);
          return { d, temps, allure: temps / d.km };
        })
      : [];

  return (
    <div className="outil">
      <div className="outil__grille">
        <label className="field" htmlFor={idDistance}>
          <span>{t.distance}</span>
          <select
            id={idDistance}
            className="select"
            value={distanceId}
            onChange={(e) => setDistanceId(e.target.value)}
            aria-invalid={!distanceValide}
          >
            {DISTANCES_CALCUL.map((d) => (
              <option key={d.id} value={d.id}>
                {libelleDistance(d, langue)}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor={idTemps}>
          <span>{t.temps}</span>
          <input
            id={idTemps}
            className="input"
            type="text"
            inputMode="numeric"
            placeholder={t.exemple}
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            aria-describedby={`${idTemps}-aide${tempsInvalide ? ` ${idTemps}-erreur` : ''}`}
            aria-invalid={tempsInvalide}
            autoComplete="off"
          />
        </label>
      </div>
      <p id={`${idTemps}-aide`} className="outil__etiquette">
        {t.format}
      </p>

      {!distanceValide ? (
        <p className="form-status form-status--error" role="alert">
          {t.distanceInvalide}
        </p>
      ) : null}

      {tempsInvalide ? (
        <p id={`${idTemps}-erreur`} className="form-status form-status--error" role="alert">
          {t.illisible}
        </p>
      ) : null}

      {allure !== null && tempsSec !== null ? (
        <div className="outil__grille" aria-live="polite">
          <div>
            <p className="outil__etiquette">{t.allureMoyenne}</p>
            <p className="outil__resultat">{formaterAllure(allure)}</p>
          </div>
          <div>
            <p className="outil__etiquette">{t.vitesseMoyenne}</p>
            <p className="outil__resultat">{formaterVitesse(vitesseKmh(allure), langue)}</p>
          </div>
          <div>
            <p className="outil__etiquette">{t.tempsSaisi}</p>
            <p className="outil__resultat">{formaterTemps(tempsSec)}</p>
          </div>
        </div>
      ) : null}

      {predictions.length > 0 ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="allure-legende">
          <table className="table">
            <caption id="allure-legende">{t.legende}</caption>
            <thead>
              <tr>
                <th scope="col">{t.colonnes.distance}</th>
                <th scope="col">{t.colonnes.temps}</th>
                <th scope="col">{t.colonnes.allure}</th>
              </tr>
            </thead>
            <tbody>
              {predictions.map((p) => (
                <tr key={p.d.id}>
                  <td>{libelleDistance(p.d, langue)}</td>
                  <td>{formaterTemps(p.temps)}</td>
                  <td>{formaterAllure(p.allure)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="outil__etiquette">{t.note}</p>
    </div>
  );
}
