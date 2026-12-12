'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  CHRONO_INITIAL,
  demarrer,
  mettreEnPause,
  reinitialiser,
  tempsEcouleMs,
  type EtatChrono,
} from '@/lib/domain/chrono';
import {
  LIMITES_INTERVALLES,
  construirePhases,
  dureeTotaleSec,
  etatMinuteur,
  validerIntervalles,
  type PlanIntervalles,
} from '@/lib/domain/intervalles';
import { formaterTemps } from '@/lib/domain/temps';

const DEFAUT: PlanIntervalles = { effortSec: 60, recupSec: 60, repetitions: 6 };

export function Intervalles() {
  const [saisie, setSaisie] = useState<PlanIntervalles>(DEFAUT);
  const [etat, setEtat] = useState<EtatChrono>(CHRONO_INITIAL);
  const [maintenant, setMaintenant] = useState(0);
  const actif = etat.demarreA !== null;

  const erreur = validerIntervalles(saisie);
  const phases = useMemo(() => (erreur ? [] : construirePhases(saisie)), [erreur, saisie]);
  const totalSec = erreur ? 0 : dureeTotaleSec(saisie);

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

  const ecouleSec = tempsEcouleMs(etat, actif ? maintenant : 0) / 1000;
  const etatMin = erreur ? null : etatMinuteur(ecouleSec, phases, saisie.repetitions);
  const termine = etatMin !== null && etatMin.statut === 'termine';
  const enCours = etatMin !== null && etatMin.statut === 'en-cours' ? etatMin : null;

  const modifier = (champ: keyof PlanIntervalles, valeur: string) => {
    const nombre = Number(valeur);
    setSaisie((s) => ({ ...s, [champ]: valeur.trim() === '' ? Number.NaN : nombre }));
    setEtat(reinitialiser());
  };

  const basculer = () => {
    const t = performance.now();
    setEtat((e) => (e.demarreA === null ? demarrer(e, t) : mettreEnPause(e, t)));
    setMaintenant(t);
  };

  const progression = enCours
    ? Math.min(100, ((ecouleSec - enCours.phase.debutSec) / enCours.phase.dureeSec) * 100)
    : 0;

  return (
    <div className="outil">
      <form className="outil__grille" onSubmit={(e) => e.preventDefault()} noValidate>
        <label className="field">
          <span>Effort (secondes)</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={LIMITES_INTERVALLES.effortSec.min}
            max={LIMITES_INTERVALLES.effortSec.max}
            value={Number.isNaN(saisie.effortSec) ? '' : saisie.effortSec}
            onChange={(e) => modifier('effortSec', e.target.value)}
          />
        </label>
        <label className="field">
          <span>Récupération (secondes)</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={LIMITES_INTERVALLES.recupSec.min}
            max={LIMITES_INTERVALLES.recupSec.max}
            value={Number.isNaN(saisie.recupSec) ? '' : saisie.recupSec}
            onChange={(e) => modifier('recupSec', e.target.value)}
          />
        </label>
        <label className="field">
          <span>Répétitions</span>
          <input
            className="input"
            type="number"
            inputMode="numeric"
            min={LIMITES_INTERVALLES.repetitions.min}
            max={LIMITES_INTERVALLES.repetitions.max}
            value={Number.isNaN(saisie.repetitions) ? '' : saisie.repetitions}
            onChange={(e) => modifier('repetitions', e.target.value)}
          />
        </label>
      </form>

      {erreur ? (
        <p className="form-status form-status--error" role="alert">
          {erreur}
        </p>
      ) : (
        <p className="outil__etiquette">
          Durée totale estimée : {formaterTemps(totalSec)}. Pas de récupération après le dernier effort.
        </p>
      )}

      <div className="outil__actions" role="group" aria-label="Commandes du minuteur">
        <button type="button" className="btn btn--primary" onClick={basculer} disabled={Boolean(erreur) || termine}>
          {actif ? 'Pause' : etat.cumulMs > 0 ? 'Reprendre' : 'Démarrer'}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setEtat(reinitialiser())}>
          Réinitialiser
        </button>
      </div>

      {etatMin !== null ? (
        <div aria-live="polite" role="status">
          {termine ? (
            <div className="phase phase--recuperation">
              <p className="phase__titre">Terminé</p>
              <p>Les {saisie.repetitions} répétitions sont terminées.</p>
            </div>
          ) : enCours ? (
            <>
              <p className="outil__etiquette">
                {enCours.phase.type === 'effort' ? 'Effort' : 'Récupération'}
                {enCours.phase.type === 'effort'
                  ? `, répétition ${enCours.phase.rep} sur ${saisie.repetitions}`
                  : ` après la répétition ${enCours.phase.rep}`}
              </p>
              <div className={`phase phase--${enCours.phase.type === 'effort' ? 'effort' : 'recuperation'}`}>
                <p className="phase__titre">{enCours.phase.type === 'effort' ? 'Effort' : 'Récupération'}</p>
                <p className="phase__temps" aria-hidden="true">
                  {formaterTemps(enCours.restantSec)}
                </p>
              </div>
              <div
                className="barre"
                role="progressbar"
                aria-label="Avancement de la phase en cours"
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progression)}
              >
                <span style={{ width: `${progression}%` }} />
              </div>
              <p className="outil__etiquette">Répétitions restantes après celle-ci : {enCours.repetitionsRestantes}.</p>
            </>
          ) : (
            <p className="outil__etiquette">Appuyez sur Démarrer pour lancer le minuteur.</p>
          )}
        </div>
      ) : null}

      <p className="outil__etiquette">
        {phases.length} phases au total. Le minuteur calcule l&apos;avancement à partir de l&apos;horloge, il reste
        juste même si l&apos;onglet passe en arrière-plan. Pas de signal sonore dans cette version.
      </p>
      <p className="outil__etiquette">
        Bornes : effort de {LIMITES_INTERVALLES.effortSec.min} s à 1 h ; répétitions de{' '}
        {LIMITES_INTERVALLES.repetitions.min} à {LIMITES_INTERVALLES.repetitions.max}.
      </p>
    </div>
  );
}
