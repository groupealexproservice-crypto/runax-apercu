'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { enregistrerSuivi } from '@/lib/actions/suivi';
import { allureSuivi, distanceSuiviM, reduirePointsSuivi, type PointSuivi } from '@/lib/domain/suivi-direct';

type Phase = 'pret' | 'course' | 'pause' | 'fini';

function dureeChamp(secondes: number): string {
  const h = Math.floor(secondes / 3600);
  const m = Math.floor((secondes % 3600) / 60);
  const s = secondes % 60;
  if (h > 0) return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  return `${m}:${String(s).padStart(2, '0')}`;
}

export function SuiviDirect({ date }: { date: string }) {
  const [phase, setPhase] = useState<Phase>('pret');
  const [gps, setGps] = useState<'inconnu' | 'accepte' | 'refuse'>('inconnu');
  const [messageGps, setMessageGps] = useState('');
  const [points, setPoints] = useState<PointSuivi[]>([]);
  const [ecoule, setEcoule] = useState(0);
  const [distanceSaisie, setDistanceSaisie] = useState('');
  const debut = useRef<number | null>(null);
  const accumule = useRef(0);
  const watch = useRef<number | null>(null);
  const [etat, action] = useActionState(enregistrerSuivi, {});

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

  function demarrerChrono() {
    debut.current = Date.now();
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
        watch.current = navigator.geolocation.watchPosition(
          (position) => {
            setPoints((actuels) => [
              ...actuels,
              { lat: position.coords.latitude, lon: position.coords.longitude, t: Date.now() },
            ]);
          },
          () => {
            setGps('refuse');
            setMessageGps('Position refusée. Le chronomètre continue sans distance GPS.');
          },
          { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
        );
        demarrerChrono();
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
    setEcoule(accumule.current);
    setPhase('pause');
  }

  function reprendre() {
    debut.current = Date.now();
    setPhase('course');
  }

  function terminer() {
    if (phase === 'course' && debut.current !== null) {
      accumule.current += Math.floor((Date.now() - debut.current) / 1000);
    }
    debut.current = null;
    setEcoule(accumule.current);
    if (watch.current !== null) navigator.geolocation.clearWatch(watch.current);
    watch.current = null;
    setPhase('fini');
  }

  const distanceM = distanceSuiviM(points);
  const distanceKm = gps === 'accepte' ? (distanceM / 1000).toFixed(2).replace('.', ',') : distanceSaisie;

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
          <input type="hidden" name="date" value={date} />
          <input type="hidden" name="titre" value="Sortie chronométrée" />
          <input type="hidden" name="duree" value={dureeChamp(Math.max(ecoule, 1))} />
          {gps === 'accepte' ? (
            <>
              <input type="hidden" name="distance" value={(distanceM / 1000).toFixed(2).replace('.', ',')} />
              <input
                type="hidden"
                name="pointsGps"
                value={JSON.stringify(
                  reduirePointsSuivi(points).map((point) => ({ lat: point.lat, lon: point.lon, t: point.t })),
                )}
              />
            </>
          ) : (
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
