import { useEffect, useId, useRef, useState } from 'preact/hooks';
import {
  enregistrerPosition,
  formaterMinutesSecondes,
  marquerTerminee,
  type Chapitre,
} from '@/domain/cours';
import type { VideoResolue } from '@/domain/videos/types';
import { ecrireProgressionCours, lireProgressionCours } from './stockage';

interface Props {
  cours: string;
  lecon: string;
  titre: string;
  video: VideoResolue | null;
  exemple: boolean;
  credit?: string | undefined;
  chapitres: Chapitre[];
}

const vitesses = [0.75, 1, 1.25, 1.5] as const;
const PAS_S = 5;
const nombre = (n: number) => new Intl.NumberFormat('fr-CA').format(n);

/** Leçon sans vidéo : le texte se lit et se marque comme lu. */
function SansVideo({ cours, lecon }: Pick<Props, 'cours' | 'lecon'>) {
  const [lue, setLue] = useState(false);
  useEffect(
    () => setLue(lireProgressionCours().cours[cours]?.[lecon]?.terminee ?? false),
    [cours, lecon],
  );
  return (
    <div class="lecteur lecteur--vide">
      <div class="lecteur__emplacement">
        <p class="etiquette-a-produire">Vidéo BENEX ATHLETIC à produire</p>
        <p>Le texte complet de la leçon est juste en dessous.</p>
      </div>
      <div class="lecteur__outils">
        {lue ? (
          <p role="status">Leçon marquée comme lue.</p>
        ) : (
          <button
            type="button"
            class="bouton bouton--discret"
            onClick={() => {
              ecrireProgressionCours(
                marquerTerminee(lireProgressionCours(), cours, lecon, new Date().toISOString()),
              );
              setLue(true);
            }}
          >
            J’ai lu cette leçon
          </button>
        )}
      </div>
    </div>
  );
}

export default function Lecteur(props: Props) {
  const { cours, lecon, titre, video, exemple, credit, chapitres } = props;
  const id = useId();
  const ref = useRef<HTMLVideoElement>(null);
  const derniereSauvegarde = useRef(0);
  const [temps, setTemps] = useState(0);
  const [vitesse, setVitesse] = useState<number>(1);
  const [sousTitres, setSousTitres] = useState(true);
  const [repriseA, setRepriseA] = useState<number | null>(null);
  const [terminee, setTerminee] = useState(false);
  const [annonce, setAnnonce] = useState('');

  const sauver = (forcer = false) => {
    const v = ref.current;
    if (!v) return;
    const maintenant = Date.now();
    if (!forcer && maintenant - derniereSauvegarde.current < 5000) return;
    derniereSauvegarde.current = maintenant;
    const duree = Number.isFinite(v.duration) ? v.duration : null;
    const p = enregistrerPosition(
      lireProgressionCours(),
      cours,
      lecon,
      v.currentTime,
      duree,
      new Date().toISOString(),
    );
    ecrireProgressionCours(p);
    if (p.cours[cours]?.[lecon]?.terminee) setTerminee(true);
  };

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const e = lireProgressionCours().cours[cours]?.[lecon];
    setTerminee(e?.terminee ?? false);
    const appliquer = () => {
      if (e && !e.terminee && e.positionS > 0 && e.positionS < v.duration) {
        v.currentTime = e.positionS;
        setRepriseA(e.positionS);
      }
    };
    if (v.readyState >= 1) appliquer();
    else v.addEventListener('loadedmetadata', appliquer, { once: true });
    const quitter = () => sauver(true);
    window.addEventListener('pagehide', quitter);
    return () => window.removeEventListener('pagehide', quitter);
  }, [cours, lecon]);

  useEffect(() => {
    const piste = ref.current?.textTracks[0];
    if (piste) piste.mode = sousTitres ? 'showing' : 'hidden';
  }, [sousTitres]);

  if (!video) return <SansVideo cours={cours} lecon={lecon} />;

  const aller = (s: number) => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = Math.max(0, Math.min(Number.isFinite(v.duration) ? v.duration : s, s));
    setTemps(v.currentTime);
    sauver(true);
  };

  const clavier = (e: KeyboardEvent) => {
    const v = ref.current;
    if (!v) return;
    if (e.key === ' ' || e.key === 'k') {
      e.preventDefault();
      if (v.paused) void v.play().catch(() => undefined);
      else v.pause();
    } else if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      const cible = v.currentTime + (e.key === 'ArrowRight' ? PAS_S : -PAS_S);
      aller(cible);
      setAnnonce(`Position ${formaterMinutesSecondes(cible < 0 ? 0 : cible)}`);
    } else if (e.key === 'c') {
      e.preventDefault();
      setSousTitres((s) => !s);
    }
  };

  const chapitreActif = [...chapitres].reverse().find((c) => temps >= c.debutS);

  return (
    <div class="lecteur">
      <div class="lecteur__cadre">
        <video
          ref={ref}
          controls
          playsInline
          preload="metadata"
          poster={video.affiche ?? undefined}
          aria-label={`Vidéo : ${titre}`}
          aria-describedby={`${id}-aide`}
          onKeyDown={clavier}
          onTimeUpdate={(e) => {
            setTemps(e.currentTarget.currentTime);
            sauver();
          }}
          onPause={() => sauver(true)}
          onEnded={() => {
            ecrireProgressionCours(
              marquerTerminee(lireProgressionCours(), cours, lecon, new Date().toISOString()),
            );
            setTerminee(true);
          }}
          onRateChange={(e) => setVitesse(e.currentTarget.playbackRate)}
        >
          {video.sources.map((s) => (
            <source key={s.src} src={s.src} type={s.type} />
          ))}
          {video.pistes.map((p, i) => (
            <track
              key={p.src}
              kind={p.type}
              src={p.src}
              srcLang={p.langue}
              label={p.libelle}
              default={i === 0}
            />
          ))}
        </video>
      </div>

      <div class="lecteur__outils">
        {exemple && <span class="etiquette-exemple">Exemple</span>}
        <p id={`${id}-aide`} class="aide">
          Clavier, la vidéo active : Espace pour lire ou mettre en pause, flèches pour reculer ou
          avancer de {PAS_S} secondes, C pour les sous-titres.
        </p>
        <div class="lecteur__reglages">
          <div class="champ">
            <label for={`${id}-vitesse`}>Vitesse</label>
            <select
              id={`${id}-vitesse`}
              value={String(vitesse)}
              onChange={(e) => {
                const v = Number(e.currentTarget.value);
                setVitesse(v);
                if (ref.current) ref.current.playbackRate = v;
              }}
            >
              {vitesses.map((v) => (
                <option key={v} value={String(v)}>
                  {nombre(v)} ×
                </option>
              ))}
            </select>
          </div>
          {video.pistes.length > 0 && (
            <button
              type="button"
              class="bouton bouton--discret"
              aria-pressed={sousTitres}
              onClick={() => setSousTitres((s) => !s)}
            >
              Sous-titres
            </button>
          )}
        </div>
        {repriseA !== null && (
          <p class="lecteur__reprise">
            Reprise à {formaterMinutesSecondes(repriseA)}.{' '}
            <button
              type="button"
              class="bouton bouton--discret"
              onClick={() => {
                aller(0);
                setRepriseA(null);
              }}
            >
              Recommencer au début
            </button>
          </p>
        )}
        {terminee && <p class="aide">Leçon terminée.</p>}
        <p class="visuellement-cache" aria-live="polite">
          {annonce}
        </p>
        {credit && <p class="aide lecteur__credit">{credit}</p>}
      </div>

      {chapitres.length > 0 && (
        <nav class="chapitres" aria-labelledby={`${id}-chapitres`}>
          <h2 id={`${id}-chapitres`}>Chapitres</h2>
          <ol role="list">
            {chapitres.map((c) => (
              <li key={c.debutS}>
                <button
                  type="button"
                  class="chapitre"
                  aria-current={chapitreActif === c ? 'true' : undefined}
                  onClick={() => {
                    aller(c.debutS);
                    ref.current?.focus();
                  }}
                >
                  <span class="chiffres">{formaterMinutesSecondes(c.debutS)}</span>{' '}
                  <span>{c.titre}</span>
                </button>
              </li>
            ))}
          </ol>
        </nav>
      )}
    </div>
  );
}
