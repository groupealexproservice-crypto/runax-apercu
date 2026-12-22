'use client';

import { useEffect, useMemo, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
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
import { remplir } from '@/lib/i18n/remplir';
import { textesOutils } from '@/lib/i18n/textes/outils';

const DEFAUT: PlanIntervalles = { effortSec: 60, recupSec: 60, repetitions: 6 };

export function Intervalles() {
  const langue = useLangue();
  const commun = textesOutils[langue].commun;
  const t = textesOutils[langue].intervalles;
  const [saisie, setSaisie] = useState<PlanIntervalles>(DEFAUT);
  const [etat, setEtat] = useState<EtatChrono>(CHRONO_INITIAL);
  const [maintenant, setMaintenant] = useState(0);
  const actif = etat.demarreA !== null;

  const erreur = validerIntervalles(saisie, langue);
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
          <span>{t.effort}</span>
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
          <span>{t.recuperation}</span>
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
          <span>{t.repetitions}</span>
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
        <p className="outil__etiquette">{remplir(t.dureeTotale, { duree: formaterTemps(totalSec) })}</p>
      )}

      <div className="outil__actions" role="group" aria-label={t.commandes}>
        <button type="button" className="btn btn--primary" onClick={basculer} disabled={Boolean(erreur) || termine}>
          {actif ? commun.pause : etat.cumulMs > 0 ? commun.reprendre : commun.demarrer}
        </button>
        <button type="button" className="btn btn--ghost" onClick={() => setEtat(reinitialiser())}>
          {commun.reinitialiser}
        </button>
      </div>

      {etatMin !== null ? (
        <div className="minuteur" aria-live="polite" role="status">
          {termine ? (
            <div className="phase phase--recuperation">
              <p className="phase__titre">{t.termine}</p>
              <p>{remplir(t.terminees, { n: saisie.repetitions })}</p>
            </div>
          ) : enCours ? (
            <>
              <p className="outil__etiquette">
                {enCours.phase.type === 'effort' ? t.phaseEffort : t.phaseRecuperation}
                {enCours.phase.type === 'effort'
                  ? remplir(t.repetitionEnCours, { rep: enCours.phase.rep, n: saisie.repetitions })
                  : remplir(t.apresRepetition, { rep: enCours.phase.rep })}
              </p>
              <div className={`phase phase--${enCours.phase.type === 'effort' ? 'effort' : 'recuperation'}`}>
                <p className="phase__titre">{enCours.phase.type === 'effort' ? t.phaseEffort : t.phaseRecuperation}</p>
                <p className="phase__temps" aria-hidden="true">
                  {formaterTemps(enCours.restantSec)}
                </p>
              </div>
              <div
                className="barre"
                role="progressbar"
                aria-label={t.avancement}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.round(progression)}
              >
                <span style={{ width: `${progression}%` }} />
              </div>
              <p className="outil__etiquette">{remplir(t.restantes, { n: enCours.repetitionsRestantes })}</p>
            </>
          ) : (
            <p className="outil__etiquette">{t.appuyer}</p>
          )}
        </div>
      ) : null}

      <p className="outil__etiquette">{remplir(t.phases, { n: phases.length })}</p>
      <p className="outil__etiquette">
        {remplir(t.bornes, {
          min: LIMITES_INTERVALLES.effortSec.min,
          rmin: LIMITES_INTERVALLES.repetitions.min,
          rmax: LIMITES_INTERVALLES.repetitions.max,
        })}
      </p>
    </div>
  );
}
