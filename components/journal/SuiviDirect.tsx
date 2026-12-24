'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { FormulaireSortie, type ValeursSortie } from '@/components/journal/FormulaireSortie';
import { enregistrerSuivi } from '@/lib/actions/journal';
import { CLE_REGLAGES_GPS, lireReglagesGps, type ReglagesGps } from '@/lib/domain/confidentialite-gps';
import { formaterKm } from '@/lib/domain/formats';
import { fuseauDeLAppareil, jourDans } from '@/lib/domain/fuseaux';
import { departPourJournal } from '@/lib/domain/import-journal';
import {
  DISTANCE_MIN_SUIVI_M,
  allureSuivi,
  distanceSuiviM,
  pointsUtilisables,
  type PointSuivi,
} from '@/lib/domain/suivi-direct';
import { formaterTemps } from '@/lib/domain/temps';
import { ecrireDessin } from '@/lib/domain/trace-stockee';
import { textesSuivi, type TextesSuivi } from '@/lib/i18n/textes/suivi';

type Phase = 'pret' | 'recherche' | 'course' | 'pause' | 'fini';
type EtatGps = 'inconnu' | 'accepte' | 'refuse';

/** Une position plus vague (antenne du réseau, par exemple) fausserait la distance : elle est ignorée. */
const PRECISION_MAX_M = 100;

/** Réglages GPS gardés dans ce navigateur (zones de confidentialité), les mêmes que ceux de l'import d'un fichier. */
function reglagesDuNavigateur(): ReglagesGps {
  try {
    return lireReglagesGps(JSON.parse(window.localStorage.getItem(CLE_REGLAGES_GPS) ?? 'null'));
  } catch {
    return lireReglagesGps(null);
  }
}

/** Garde l'écran allumé pendant la course, si le navigateur le permet : un écran éteint arrête la mesure. */
function useEcranAllume(actif: boolean) {
  useEffect(() => {
    if (!actif || !('wakeLock' in navigator)) return;
    let verrou: WakeLockSentinel | null = null;
    let fini = false;
    const demander = async () => {
      try {
        const obtenu = await navigator.wakeLock.request('screen');
        if (fini) void obtenu.release();
        else verrou = obtenu;
      } catch {
        // Refusé par l'appareil (batterie faible, par exemple) : la page dit déjà de garder l'écran allumé.
      }
    };
    // Le navigateur rend le verrou quand la page est cachée : il est redemandé à son retour.
    const auRetour = () => {
      if (document.visibilityState === 'visible') void demander();
    };
    void demander();
    document.addEventListener('visibilitychange', auRetour);
    return () => {
      fini = true;
      document.removeEventListener('visibilitychange', auRetour);
      void verrou?.release();
    };
  }, [actif]);
}

/**
 * Chronomètre et suivi d'une sortie, dans la langue de la page. La position n'est demandée qu'au clic sur « Démarrer
 * avec le GPS ». Les positions restent dans la mémoire de la page : seul le dessin de ecrireDessin accompagne la sortie.
 */
export function SuiviDirect() {
  const langue = useLangue();
  const t = textesSuivi[langue];
  const [phase, setPhase] = useState<Phase>('pret');
  const [gps, setGps] = useState<EtatGps>('inconnu');
  const [gpsInterrompu, setGpsInterrompu] = useState(false);
  const [message, setMessage] = useState<keyof TextesSuivi['etats'] | null>(null);
  const [points, setPoints] = useState<PointSuivi[]>([]);
  const [ecoule, setEcoule] = useState(0);
  /** Instant du premier départ : une pause ne le change pas. */
  const [departLe, setDepartLe] = useState<string | null>(null);
  const debut = useRef<number | null>(null);
  const accumule = useRef(0);
  const veille = useRef<number | null>(null);
  const phaseRef = useRef<Phase>('pret');
  const interrompu = useRef(false);
  /** Vrai entre une reprise et la première position qui suit : cette position ouvre un nouveau tronçon. */
  const apresPause = useRef(false);
  useEcranAllume(phase === 'course');

  function changerPhase(nouvelle: Phase) {
    phaseRef.current = nouvelle;
    setPhase(nouvelle);
  }

  useEffect(() => {
    if (phase !== 'course') return;
    const id = window.setInterval(() => {
      if (debut.current === null) return;
      setEcoule(Math.floor((accumule.current + Date.now() - debut.current) / 1000));
    }, 250);
    return () => window.clearInterval(id);
  }, [phase]);

  useEffect(
    () => () => {
      if (veille.current !== null) navigator.geolocation.clearWatch(veille.current);
    },
    [],
  );

  function arreterVeille() {
    if (veille.current !== null) navigator.geolocation.clearWatch(veille.current);
    veille.current = null;
  }

  function ajouterPosition({ coords }: GeolocationPosition) {
    if (phaseRef.current !== 'course' || coords.accuracy > PRECISION_MAX_M) return;
    const point: PointSuivi = {
      lat: coords.latitude,
      lon: coords.longitude,
      t: Date.now(),
      debutSegment: apresPause.current,
    };
    apresPause.current = false;
    setMessage(interrompu.current ? 'revenue' : 'autorisee');
    setPoints((actuels) => [...actuels, point]);
  }

  function suivrePosition() {
    if (veille.current !== null) return;
    veille.current = navigator.geolocation.watchPosition(
      ajouterPosition,
      (erreur) => {
        if (phaseRef.current !== 'course' && phaseRef.current !== 'pause') return;
        if (erreur.code === erreur.PERMISSION_DENIED) {
          interrompu.current = true;
          setGpsInterrompu(true);
          setMessage('retiree');
          return;
        }
        setMessage('perdue');
      },
      { enableHighAccuracy: true, maximumAge: 2000, timeout: 15000 },
    );
  }

  function lancerChrono() {
    debut.current = Date.now();
    setDepartLe((premier) => premier ?? new Date().toISOString());
    changerPhase('course');
  }

  function lancerSeul(raison: 'absente' | 'refusee' | 'introuvable' | 'seul') {
    setGps('refuse');
    setMessage(raison);
    lancerChrono();
  }

  function demanderGps() {
    if (!navigator.geolocation) {
      lancerSeul('absente');
      return;
    }
    changerPhase('recherche');
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setGps('accepte');
        setMessage('autorisee');
        lancerChrono();
        // Le départ compte dès le lancement du chronomètre, sans attendre la première mesure du suivi.
        ajouterPosition(position);
        suivrePosition();
      },
      (erreur) => lancerSeul(erreur.code === erreur.PERMISSION_DENIED ? 'refusee' : 'introuvable'),
      { enableHighAccuracy: true, timeout: 15000 },
    );
  }

  /** Arrête le chronomètre et garde le temps couru, à la milliseconde. */
  function arreterChrono() {
    if (debut.current !== null) accumule.current += Date.now() - debut.current;
    debut.current = null;
    arreterVeille();
    setEcoule(Math.floor(accumule.current / 1000));
  }

  function mettreEnPause() {
    arreterChrono();
    changerPhase('pause');
  }

  function reprendre() {
    apresPause.current = true;
    lancerChrono();
    if (gps === 'accepte') suivrePosition();
  }

  function terminer() {
    arreterChrono();
    changerPhase('fini');
  }

  const utilisables = useMemo(() => pointsUtilisables(points), [points]);
  const distanceM = distanceSuiviM(utilisables);
  const mesuree = gps === 'accepte' && distanceM >= DISTANCE_MIN_SUIVI_M;
  const valeurs = useMemo((): ValeursSortie | null => {
    if (phase !== 'fini' || departLe === null) return null;
    return {
      date: jourDans(departLe, fuseauDeLAppareil()),
      type: 'autre',
      titre: t.fin.titreSortie,
      distance: mesuree ? (distanceM / 1000).toFixed(2) : '',
      duree: formaterTemps(Math.max(ecoule, 1)),
    };
  }, [phase, departLe, mesuree, distanceM, ecoule, t]);
  const dessin = useMemo(
    () => (phase === 'fini' && utilisables.length >= 2 ? ecrireDessin(utilisables, reglagesDuNavigateur()) : null),
    [phase, utilisables],
  );

  const champsCaches = {
    ...departPourJournal(departLe, phase === 'fini' ? fuseauDeLAppareil() : ''),
    ...(mesuree ? { distanceMesureeM: String(distanceM) } : {}),
    ...(dessin === null ? {} : { dessin }),
  };

  return (
    <div className="pile">
      <div className="panel pile">
        <ul className="resume-grille" aria-label={t.mesures}>
          <li>
            <strong>{formaterTemps(ecoule)}</strong>
            <span>{t.duree}</span>
          </li>
          <li>
            <strong>{gps === 'accepte' ? `${formaterKm(distanceM, langue)} km` : '—'}</strong>
            <span>{t.distance}</span>
          </li>
          <li>
            <strong>{gps === 'accepte' ? allureSuivi(distanceM, ecoule) : '—'}</strong>
            <span>{t.allure}</span>
          </li>
        </ul>
        <p role="status" className={message || phase === 'recherche' ? 'small' : 'visually-hidden'}>
          {phase === 'recherche' ? t.recherche : message ? t.etats[message] : ''}
        </p>
        {phase === 'fini' ? null : (
          <>
            <div className="btn-row">
              {phase === 'pret' || phase === 'recherche' ? (
                <>
                  <button
                    className="btn btn--primary"
                    type="button"
                    onClick={demanderGps}
                    disabled={phase === 'recherche'}
                  >
                    {t.avecGps}
                  </button>
                  <button
                    className="btn btn--ghost"
                    type="button"
                    onClick={() => lancerSeul('seul')}
                    disabled={phase === 'recherche'}
                  >
                    {t.sansGps}
                  </button>
                </>
              ) : (
                <>
                  {phase === 'course' ? (
                    <button className="btn btn--ghost" type="button" onClick={mettreEnPause}>
                      {t.pause}
                    </button>
                  ) : (
                    <button className="btn btn--ghost" type="button" onClick={reprendre}>
                      {t.reprendre}
                    </button>
                  )}
                  <button className="btn btn--primary" type="button" onClick={terminer}>
                    {t.terminer}
                  </button>
                </>
              )}
            </div>
            <p className="small">{t.garderOuvert}</p>
          </>
        )}
        <p className="small">{t.positions}</p>
      </div>
      {valeurs ? (
        <section aria-labelledby="fin-titre">
          <h2 id="fin-titre">{t.fin.titre}</h2>
          <p>{t.fin.aide}</p>
          {mesuree && !gpsInterrompu ? null : (
            <p className="callout">{mesuree ? t.fin.distancePartielle : t.fin.distanceManquante}</p>
          )}
          <FormulaireSortie
            action={enregistrerSuivi}
            valeurs={valeurs}
            champsCaches={champsCaches}
            libelleBouton={t.fin.bouton}
          />
        </section>
      ) : null}
    </div>
  );
}
