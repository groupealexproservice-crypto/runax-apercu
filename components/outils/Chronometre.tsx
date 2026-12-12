'use client';

import { useEffect, useState } from 'react';
import {
  CHRONO_INITIAL,
  demarrer,
  formaterChrono,
  lignesTours,
  marquerTour,
  mettreEnPause,
  reinitialiser,
  tempsEcouleMs,
  type EtatChrono,
} from '@/lib/domain/chrono';

/** Écart signé entre deux tours, par exemple « +0:01,20 » ou « −0:00,85 ». */
function formaterEcart(ms: number | null): string {
  if (ms === null) return '—';
  const signe = ms < 0 ? '−' : '+';
  return `${signe}${formaterChrono(Math.abs(ms))}`;
}

export function Chronometre() {
  const [etat, setEtat] = useState<EtatChrono>(CHRONO_INITIAL);
  const [maintenant, setMaintenant] = useState(0);
  const actif = etat.demarreA !== null;

  // L'affichage se met à jour à chaque image uniquement pendant la course.
  useEffect(() => {
    if (!actif) return;
    let id = 0;
    const tick = () => {
      setMaintenant(performance.now());
      id = window.requestAnimationFrame(tick);
    };
    id = window.requestAnimationFrame(tick);
    return () => window.cancelAnimationFrame(id);
  }, [actif]);

  const ecoule = tempsEcouleMs(etat, actif ? maintenant : 0);
  const lignes = lignesTours(etat.tours);

  const basculer = () => {
    const t = performance.now();
    setEtat((e) => (e.demarreA === null ? demarrer(e, t) : mettreEnPause(e, t)));
    setMaintenant(t);
  };

  const tour = () => {
    const t = performance.now();
    setEtat((e) => marquerTour(e, t));
    setMaintenant(t);
  };

  return (
    <div className="outil">
      <p className="chrono-affichage" role="timer" aria-label="Temps écoulé">
        {formaterChrono(ecoule)}
      </p>

      <div className="outil__actions" role="group" aria-label="Commandes du chronomètre">
        <button type="button" className="btn btn--primary" onClick={basculer}>
          {actif ? 'Pause' : etat.cumulMs > 0 ? 'Reprendre' : 'Démarrer'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={tour} disabled={!actif}>
          Tour
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setEtat(reinitialiser())}
          disabled={!actif && etat.cumulMs === 0 && etat.tours.length === 0}
        >
          Réinitialiser
        </button>
      </div>

      {lignes.length > 0 ? (
        <div className="table-wrap">
          <table className="table">
            <caption>Tours marqués</caption>
            <thead>
              <tr>
                <th scope="col">Tour</th>
                <th scope="col">Temps total</th>
                <th scope="col">Temps du tour</th>
                <th scope="col">Écart</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.numero}>
                  <td>{l.numero}</td>
                  <td>{formaterChrono(l.tempsCumuleMs)}</td>
                  <td>{formaterChrono(l.tempsTourMs)}</td>
                  <td>{formaterEcart(l.ecartPrecedentMs)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="outil__etiquette">
        Chronomètre d&apos;entraînement, qui fonctionne dans votre navigateur. Il ne remplace pas un chronométrage
        officiel.
      </p>
    </div>
  );
}
