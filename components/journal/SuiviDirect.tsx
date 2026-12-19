'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { enregistrerSuivi } from '@/lib/actions/suivi';
import {
  allureSuivi,
  distanceSuiviM,
  pointsSuiviEnvoyables,
  reduirePointsSuivi,
  type PointSuivi,
} from '@/lib/domain/suivi-direct';
import { DISTANCE_MIN_TRACE_M } from '@/lib/domain/trace-stockee';

type Phase = 'pret' | 'course' | 'pause' | 'fini';

function dureeChamp(secondes: number): string {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = secondes % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SuiviDirect() {
  const [phase, setPhase] = useState<Phase>('pret');
  const [gps, setGps] = useState<'inconnu' | 'accepte' | 'refuse'>('inconnu');
  const [gpsInterrompu, setGpsInterrompu] = useState(false);
  const [messageGps, setMessageGps] = useState('');
  const [points, setPoints] = useState<PointSuivi[]>([]);
  const [ecoule, setEcoule] = useState(0);
  const [distanceSaisie, setDistanceSaisie] = useState('');
  const debut = useRef<number | null>(null);
  const accumule = useRef(0);
  const watch = useRef<number | null>(null);
  const phaseRef = useRef<Phase>('pret');
  const interrompu = useRef(false);
  const [etat, action] = useActionState(enregistrerSuivi, {});

  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  useEffect(() => {
    if (phase !== 'course') return;
    const id = window.setInterval(() => {
      if (debut.current === null) return;
      setEcoule(accumule.current + Math.floor((Date.now() - debut.current) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(() => {
    return () => {
      if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    };
  }, []);

  function arreterWatch() {
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
  }

  function demarrerWatch() {
    if (!navigator.geolocation || watch.current !== null) return;
    watch.current = navigator.geolocation.watchPosition(
      (position) => {
        if (phaseRef.current !== 'course') return;
        setMessageGps(
          interrompu.current
            ? 'Position revenue. La distance reste modifiable, car une partie de la sortie n’a pas été mesurée.'
            : 'Position autorisée. Les coordonnées ne sont pas conservées.',
        );
        setPoints((actuels) => [
          ...actuels,
          { lat: position.coords.latitude, lon: position.coords.longitude, t: Date.now() },
        ]);
      },
      (erreur) => {
        if (phaseRef.current === 'pret' || phaseRef.current === 'fini') return;
        if (erreur.code === erreur.PERMISSION_DENIED) {
          interrompu.current = true;
          setGpsInterrompu(true);
          setMessageGps('Position retirée. La distance déjà mesurée est proposée à la fin : vous pouvez la corriger.');
          return;
        }
        setMessageGps('Position momentanément indisponible. La distance déjà mesurée est conservée.');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
  }

  function demarrerChrono() {
    debut.current = Date.now();
    phaseRef.current = 'course';
    setPhase('course');
  }

  function demanderGps() {
    if (!navigator.geolocation) {
      setGps('refuse');
      setMessageGps('Ce navigateur ne donne pas la position. Le chronomètre reste disponible.');
      demarrerChrono();
      return;
    }
    navigator.geolocation.getCurrentPosition(
      () => {
        setGps('accepte');
        setMessageGps('Position autorisée. Les coordonnées ne sont pas conservées.');
        demarrerChrono();
        demarrerWatch();
      },
      () => {
        setGps('refuse');
        setMessageGps('Position refusée. Le chronomètre seul est disponible : indiquez la distance à la fin.');
        demarrerChrono();
      },
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  function pause() {
    if (debut.current !== null) accumule.current += Math.floor((Date.now() - debut.current) / 1000);
    debut.current = null;
    phaseRef.current = 'pause';
    arreterWatch();
    setEcoule(accumule.current);
    setPhase('pause');
  }

  function reprendre() {
    debut.current = Date.now();
    phaseRef.current = 'course';
    setPhase('course');
    if (gps === 'accepte') demarrerWatch();
  }

  function terminer() {
    if (phase === 'course' && debut.current !== null) {
      accumule.current += Math.floor((Date.now() - debut.current) / 1000);
    }
    debut.current = null;
    phaseRef.current = 'fini';
    setEcoule(accumule.current);
    arreterWatch();
    const mesuree = distanceSuiviM(pointsSuiviEnvoyables(points));
    if (gpsInterrompu && mesuree >= 100) {
      setDistanceSaisie((mesuree / 1000).toFixed(2).replace('.', ','));
    }
    setPhase('fini');
  }

  const pointsGardes = pointsSuiviEnvoyables(points);
  const distanceM = distanceSuiviM(pointsGardes);
  const pointsEnvoyables = gps === 'accepte' && pointsGardes.length >= 2 && distanceM > DISTANCE_MIN_TRACE_M;
  const traceUtilisable = gps === 'accepte' && !gpsInterrompu && pointsGardes.length >= 2 && distanceM >= 100;
  const distanceKm = traceUtilisable ? (distanceM / 1000).toFixed(2).replace('.', ',') : distanceSaisie;

  return (
    <div className="panel">
      <p>
        Durée : <strong>{dureeChamp(ecoule)}</strong>
      </p>
      <p>
        Distance : <strong>{gps === 'accepte' ? `${(distanceM / 1000).toFixed(2).replace('.', ',')} km` : '—'}</strong>
      </p>
      <p>
        Allure moyenne : <strong>{gps === 'accepte' ? allureSuivi(distanceM, ecoule) : '—'}</strong>
      </p>
      {messageGps ? <p className="small">{messageGps}</p> : null}
      <div className="btn-row">
        {phase === 'pret' ? (
          <>
            <button className="btn btn--primary" type="button" onClick={demanderGps}>
              Démarrer avec le GPS
            </button>
            <button
              className="btn btn--ghost"
              type="button"
              onClick={() => {
                setGps('refuse');
                setMessageGps('Chronomètre seul. Indiquez la distance à la fin.');
                demarrerChrono();
              }}
            >
              Démarrer le chronomètre seul
            </button>
          </>
        ) : null}
        {phase === 'course' ? (
          <button className="btn btn--ghost" type="button" onClick={pause}>
            Pause
          </button>
        ) : null}
        {phase === 'pause' ? (
          <button className="btn btn--primary" type="button" onClick={reprendre}>
            Reprendre
          </button>
        ) : null}
        {phase === 'course' || phase === 'pause' ? (
          <button className="btn btn--primary" type="button" onClick={terminer}>
            Terminer
          </button>
        ) : null}
      </div>
      {phase === 'fini' ? (
        <form action={action} className="form">
          <input type="hidden" name="titre" value="Sortie chronométrée" />
          <input type="hidden" name="duree" value={dureeChamp(Math.max(ecoule, 1))} />
          {traceUtilisable ? (
            <>
              <input type="hidden" name="distance" value={(distanceM / 1000).toFixed(2).replace('.', ',')} />
              {pointsEnvoyables ? (
                <input
                  type="hidden"
                  name="pointsGps"
                  value={JSON.stringify(
                    reduirePointsSuivi(pointsGardes).map((point) => ({ lat: point.lat, lon: point.lon, t: point.t })),
                  )}
                />
              ) : null}
            </>
          ) : (
            <>
              <label>
                Distance en km
                <input
                  name="distance"
                  value={distanceSaisie}
                  onChange={(event) => setDistanceSaisie(event.target.value)}
                  inputMode="decimal"
                  required
                />
              </label>
              {pointsEnvoyables ? (
                <input
                  type="hidden"
                  name="pointsGps"
                  value={JSON.stringify(
                    reduirePointsSuivi(pointsGardes).map((point) => ({ lat: point.lat, lon: point.lon, t: point.t })),
                  )}
                />
              ) : null}
            </>
          )}
          <p className="small">
            À l’enregistrement, le serveur rogne 200 m au départ et à l’arrivée. Aucune latitude ni longitude n’est
            conservée. Distance retenue : {distanceKm || 'à indiquer'} km.
          </p>
          {etat.message ? <p role="alert">{etat.message}</p> : null}
          <button className="btn btn--primary" type="submit">
            Enregistrer dans mon journal
          </button>
        </form>
      ) : null}
    </div>
  );
}
