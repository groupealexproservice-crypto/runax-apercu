'use client';

import { useEffect, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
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
import type { Locale } from '@/lib/i18n/locales';
import { textesOutils } from '@/lib/i18n/textes/outils';

/** Écart signé entre deux tours, par exemple « +0:01,20 » ou « −0:00,85 » (« +0:01.20 » en anglais). */
function formaterEcart(ms: number | null, langue: Locale): string {
  if (ms === null) return '—';
  const signe = ms < 0 ? '−' : '+';
  return `${signe}${formaterChrono(Math.abs(ms), langue)}`;
}

export function Chronometre() {
  const langue = useLangue();
  const t = textesOutils[langue];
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
      <p className="chrono-affichage" role="timer" aria-label={t.chronometre.tempsEcoule}>
        {formaterChrono(ecoule, langue)}
      </p>

      <div className="outil__actions" role="group" aria-label={t.chronometre.commandes}>
        <button type="button" className="btn btn--primary" onClick={basculer}>
          {actif ? t.commun.pause : etat.cumulMs > 0 ? t.commun.reprendre : t.commun.demarrer}
        </button>
        <button type="button" className="btn btn--ghost" onClick={tour} disabled={!actif}>
          {t.chronometre.tour}
        </button>
        <button
          type="button"
          className="btn btn--ghost"
          onClick={() => setEtat(reinitialiser())}
          disabled={!actif && etat.cumulMs === 0 && etat.tours.length === 0}
        >
          {t.commun.reinitialiser}
        </button>
      </div>

      {lignes.length > 0 ? (
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="chronometre-legende">
          <table className="table">
            <caption id="chronometre-legende">{t.chronometre.legende}</caption>
            <thead>
              <tr>
                <th scope="col">{t.chronometre.colonnes.tour}</th>
                <th scope="col">{t.chronometre.colonnes.total}</th>
                <th scope="col">{t.chronometre.colonnes.duTour}</th>
                <th scope="col">{t.chronometre.colonnes.ecart}</th>
              </tr>
            </thead>
            <tbody>
              {lignes.map((l) => (
                <tr key={l.numero}>
                  <td>{l.numero}</td>
                  <td>{formaterChrono(l.tempsCumuleMs, langue)}</td>
                  <td>{formaterChrono(l.tempsTourMs, langue)}</td>
                  <td>{formaterEcart(l.ecartPrecedentMs, langue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      <p className="outil__etiquette">{t.chronometre.note}</p>
    </div>
  );
}
