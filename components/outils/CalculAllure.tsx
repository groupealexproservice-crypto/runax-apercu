'use client';

import { useId, useMemo, useState } from 'react';
import { DISTANCES_CALCUL, predireRiegel } from '@/lib/domain/riegel';
import { allureDepuisTemps, formaterAllure, formaterTemps, parseTemps, vitesseKmh } from '@/lib/domain/temps';

export function CalculAllure() {
  const idTemps = useId();
  const idDistance = useId();
  const [distanceId, setDistanceId] = useState('5km');
  const [saisie, setSaisie] = useState('');

  const source = DISTANCES_CALCUL.find((d) => d.id === distanceId) ?? DISTANCES_CALCUL[4];
  const tempsSec = useMemo(() => (saisie.trim() === '' ? null : parseTemps(saisie)), [saisie]);
  const valide = source !== undefined && tempsSec !== null && tempsSec > 0;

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
          <span>Distance réalisée</span>
          <select id={idDistance} className="select" value={distanceId} onChange={(e) => setDistanceId(e.target.value)}>
            {DISTANCES_CALCUL.map((d) => (
              <option key={d.id} value={d.id}>
                {d.label}
              </option>
            ))}
          </select>
        </label>
        <label className="field" htmlFor={idTemps}>
          <span>Temps réalisé</span>
          <input
            id={idTemps}
            className="input"
            type="text"
            inputMode="numeric"
            placeholder="Ex. 25:00 ou 1:23:45"
            value={saisie}
            onChange={(e) => setSaisie(e.target.value)}
            aria-describedby={`${idTemps}-aide`}
            autoComplete="off"
          />
        </label>
      </div>
      <p id={`${idTemps}-aide`} className="outil__etiquette">
        Format : minutes et secondes (25:00) ou heures, minutes et secondes (1:23:45).
      </p>

      {saisie.trim() !== '' && tempsSec === null ? (
        <p className="form-status form-status--error" role="alert">
          Temps illisible. Saisissez par exemple 25:00 ou 1:23:45.
        </p>
      ) : null}

      {allure !== null && tempsSec !== null ? (
        <div className="outil__grille" aria-live="polite">
          <div>
            <p className="outil__etiquette">Allure moyenne</p>
            <p className="outil__resultat">{formaterAllure(allure)}</p>
          </div>
          <div>
            <p className="outil__etiquette">Vitesse moyenne</p>
            <p className="outil__resultat">{vitesseKmh(allure).toFixed(1).replace('.', ',')} km/h</p>
          </div>
          <div>
            <p className="outil__etiquette">Temps saisi</p>
            <p className="outil__resultat">{formaterTemps(tempsSec)}</p>
          </div>
        </div>
      ) : null}

      {predictions.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <caption>Estimations sur d&apos;autres distances (méthode de Riegel)</caption>
            <thead>
              <tr>
                <th scope="col">Distance</th>
                <th scope="col">Temps estimé</th>
                <th scope="col">Allure estimée</th>
              </tr>
            </thead>
            <tbody>
              {predictions.map((p) => (
                <tr key={p.d.id}>
                  <td>{p.d.label}</td>
                  <td>{formaterTemps(p.temps)}</td>
                  <td>{formaterAllure(p.allure)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="outil__etiquette">
        Ces valeurs sont des estimations. Elles supposent une forme, un terrain et des conditions comparables. Une
        prédiction n&apos;est jamais une promesse de performance.
      </p>
    </div>
  );
}
