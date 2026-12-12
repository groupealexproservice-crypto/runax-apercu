import { useEffect, useId, useMemo, useRef, useState } from 'preact/hooks';
import { formaterDuree, lireDuree } from '@/domain/allures';
import { chronoInitial, demarrer, ecoule, enMarche, pause, type EtatChrono } from '@/domain/chrono';
import {
  construireEtapes,
  dureeTotaleMs,
  erreursDefinition,
  lireParametresSeance,
  parametresSeance,
  position,
  seanceParDefaut,
  signauxEntre,
  type DefinitionSeance,
  type Etape,
} from '@/domain/intervalles';
import { useHorloge } from './horloge';
import {
  audioActif,
  bip,
  ecrirePreference,
  lirePreference,
  preparerAudio,
  verrouEcran,
  vibrer,
} from './navigateur';

type Champs = Record<keyof DefinitionSeance, string>;

const versChamps = (d: DefinitionSeance): Champs => ({
  echauffementS: formaterDuree(d.echauffementS),
  repetitions: String(d.repetitions),
  effortS: formaterDuree(d.effortS),
  recupS: formaterDuree(d.recupS),
  series: String(d.series),
  recupSeriesS: formaterDuree(d.recupSeriesS),
  retourAuCalmeS: formaterDuree(d.retourAuCalmeS),
});

/** « 0 » ou vide valent zéro pour les étapes facultatives. */
const duree = (v: string): number =>
  v.trim() === '' || v.trim() === '0' ? 0 : (lireDuree(v) ?? Number.NaN);

function versDefinition(c: Champs): DefinitionSeance {
  return {
    echauffementS: duree(c.echauffementS),
    repetitions: Number(c.repetitions),
    effortS: lireDuree(c.effortS) ?? Number.NaN,
    recupS: duree(c.recupS),
    series: Number(c.series),
    recupSeriesS: duree(c.recupSeriesS),
    retourAuCalmeS: duree(c.retourAuCalmeS),
  };
}

const champsDuree: { cle: keyof DefinitionSeance; libelle: string; aide?: string }[] = [
  { cle: 'echauffementS', libelle: 'Échauffement', aide: 'mm:ss, 0 pour aucun' },
  { cle: 'effortS', libelle: 'Effort', aide: 'mm:ss' },
  { cle: 'recupS', libelle: 'Récupération', aide: 'mm:ss' },
  { cle: 'recupSeriesS', libelle: 'Récupération entre séries', aide: 'mm:ss' },
  { cle: 'retourAuCalmeS', libelle: 'Retour au calme', aide: 'mm:ss, 0 pour aucun' },
];

function detail(e: Etape, def: DefinitionSeance): string {
  const parts: string[] = [];
  if (e.repetition) parts.push(`Répétition ${e.repetition} sur ${def.repetitions}`);
  if (e.serie && def.series > 1) parts.push(`série ${e.serie} sur ${def.series}`);
  return parts.join(', ');
}

export default function Minuteur() {
  const id = useId();
  const [champs, setChamps] = useState<Champs>(versChamps(seanceParDefaut));
  const [son, setSon] = useState(true);
  const [vibration, setVibration] = useState(true);
  const [seance, setSeance] = useState<{ def: DefinitionSeance; etapes: Etape[] } | null>(null);
  const [chrono, setChrono] = useState<EtatChrono>(chronoInitial);
  const [ecranGarde, setEcranGarde] = useState(false);
  const verrou = useRef(verrouEcran());
  const dernierEcoule = useRef(0);
  const titreSeance = useRef<HTMLHeadingElement>(null);
  const [titrePlan, setTitrePlan] = useState<string | null>(null);

  const demarrerSeance = async (def: DefinitionSeance) => {
    preparerAudio();
    setSeance({ def, etapes: construireEtapes(def) });
    dernierEcoule.current = 0;
    setChrono(demarrer(chronoInitial, performance.now()));
    await verrou.current.prendre();
    setEcranGarde(verrou.current.pris());
  };

  useEffect(() => {
    setSon(lirePreference('minuteur.son', true));
    setVibration(lirePreference('minuteur.vibration', true));
    // Séance envoyée par le calendrier du plan : réglages chargés, lancement immédiat.
    const lu = lireParametresSeance(location.search);
    if (!lu) return;
    setChamps(versChamps(lu.def));
    setTitrePlan(lu.titre);
    if (lu.lancer) {
      history.replaceState(
        null,
        '',
        `${location.pathname}?${parametresSeance(lu.def, lu.titre, false)}`,
      );
      void demarrerSeance(lu.def);
    }
  }, []);

  const definition = useMemo(() => versDefinition(champs), [champs]);
  const erreurs = useMemo(() => erreursDefinition(definition), [definition]);
  const apercuMs = erreurs.length === 0 ? dureeTotaleMs(construireEtapes(definition)) : null;

  const marche = enMarche(chrono);
  const maintenant = useHorloge(marche);
  const ecouleMs = ecoule(chrono, marche ? maintenant : 0);
  const pos = seance ? position(seance.etapes, ecouleMs) : null;

  // Signaux et fin de séance, calculés sur l'intervalle écoulé depuis la dernière image.
  useEffect(() => {
    if (!seance || !marche) return;
    const signaux = signauxEntre(seance.etapes, dernierEcoule.current, ecouleMs);
    dernierEcoule.current = ecouleMs;
    for (const s of signaux) {
      if (son) bip(s);
      if (vibration) vibrer(s === 'long' ? [300] : [80]);
    }
    if (pos?.termine) {
      setChrono(pause(chrono, performance.now()));
      void verrou.current.relacher().then(() => setEcranGarde(false));
    }
  }, [ecouleMs, marche, seance, son, vibration, pos?.termine, chrono]);

  useEffect(() => {
    if (seance) titreSeance.current?.focus();
  }, [seance]);

  useEffect(() => () => void verrou.current.relacher(), []);

  const lancer = async (e: Event) => {
    e.preventDefault();
    if (erreurs.length > 0) return;
    await demarrerSeance(definition);
  };
  const basculer = async () => {
    const t = performance.now();
    if (marche) {
      setChrono(pause(chrono, t));
      await verrou.current.relacher();
      setEcranGarde(false);
    } else {
      preparerAudio();
      setChrono(demarrer(chrono, t));
      await verrou.current.prendre();
      setEcranGarde(verrou.current.pris());
    }
  };
  const arreter = async () => {
    setSeance(null);
    setChrono(chronoInitial);
    await verrou.current.relacher();
    setEcranGarde(false);
  };

  if (seance && pos) {
    const total = dureeTotaleMs(seance.etapes);
    const suivante = seance.etapes[pos.index + 1];
    const progression = pos.etape ? pos.ecouleEtapeMs / pos.etape.dureeMs : 1;
    return (
      <section
        class="minuteur-seance"
        data-type={pos.etape?.type ?? 'fin'}
        aria-labelledby={`${id}-etape`}
        onPointerDown={preparerAudio}
      >
        {titrePlan && <p class="seance-plan">Séance du plan : {titrePlan}</p>}
        <h2 id={`${id}-etape`} class="etape" tabIndex={-1} ref={titreSeance}>
          {pos.termine ? 'Séance terminée' : pos.etape?.libelle}
        </h2>
        {pos.etape && <p class="etape__detail">{detail(pos.etape, seance.def)}</p>}
        <p class="compte chiffres" aria-hidden="true">
          {pos.termine
            ? formaterDuree(total / 1000)
            : formaterDuree(Math.ceil(pos.restantEtapeMs / 1000))}
        </p>
        <div class="barre" aria-hidden="true">
          <span class="barre__remplie" style={{ transform: `scaleX(${progression})` }} />
        </div>
        <p class="visuellement-cache" role="status">
          {pos.termine
            ? 'Séance terminée.'
            : pos.etape
              ? `${pos.etape.libelle}. ${detail(pos.etape, seance.def)}`
              : ''}
        </p>
        <dl class="infos-seance">
          <div>
            <dt>Ensuite</dt>
            <dd>
              {suivante
                ? `${suivante.libelle}, ${formaterDuree(suivante.dureeMs / 1000)}`
                : pos.termine
                  ? '–'
                  : 'Fin'}
            </dd>
          </div>
          <div>
            <dt>Reste au total</dt>
            <dd class="chiffres">{formaterDuree(Math.ceil(pos.restantTotalMs / 1000))}</dd>
          </div>
        </dl>
        {son && marche && !audioActif() && (
          <button type="button" class="bouton bouton--discret" onClick={preparerAudio}>
            Activer le son
          </button>
        )}
        <div class="commandes">
          {!pos.termine && (
            <button
              type="button"
              class="bouton bouton--principal commande"
              onClick={() => void basculer()}
            >
              {marche ? 'Pause' : 'Reprendre'}
            </button>
          )}
          <button type="button" class="bouton commande" onClick={() => void arreter()}>
            {pos.termine ? 'Nouvelle séance' : 'Arrêter'}
          </button>
        </div>
        <p class="aide">
          {ecranGarde
            ? 'L’écran reste allumé pendant la séance.'
            : 'Votre navigateur ne permet pas de garder l’écran allumé : touchez l’écran de temps en temps.'}
        </p>
      </section>
    );
  }

  return (
    <form
      class="minuteur-reglages"
      onSubmit={(e) => void lancer(e)}
      noValidate
      aria-describedby={erreurs.length ? `${id}-erreurs` : undefined}
    >
      {titrePlan && (
        <p class="note-plan" role="status">
          Réglages chargés depuis votre plan : {titrePlan}.
        </p>
      )}
      <fieldset class="grille-champs">
        <legend>Votre séance</legend>
        <div class="champ">
          <label for={`${id}-rep`}>Répétitions</label>
          <input
            id={`${id}-rep`}
            class="chiffres"
            inputMode="numeric"
            value={champs.repetitions}
            onInput={(e) => setChamps({ ...champs, repetitions: e.currentTarget.value })}
          />
        </div>
        <div class="champ">
          <label for={`${id}-series`}>Séries</label>
          <input
            id={`${id}-series`}
            class="chiffres"
            inputMode="numeric"
            value={champs.series}
            onInput={(e) => setChamps({ ...champs, series: e.currentTarget.value })}
          />
        </div>
        {champsDuree.map((c) => (
          <div class="champ" key={c.cle}>
            <label for={`${id}-${c.cle}`}>{c.libelle}</label>
            <input
              id={`${id}-${c.cle}`}
              class="chiffres"
              inputMode="numeric"
              value={champs[c.cle]}
              aria-describedby={`${id}-${c.cle}-aide`}
              onInput={(e) => setChamps({ ...champs, [c.cle]: e.currentTarget.value })}
            />
            <p id={`${id}-${c.cle}-aide`} class="aide">
              {c.aide}
            </p>
          </div>
        ))}
      </fieldset>

      <fieldset class="options">
        <legend>Signaux</legend>
        <label class="case">
          <input
            type="checkbox"
            checked={son}
            onChange={(e) => {
              setSon(e.currentTarget.checked);
              ecrirePreference('minuteur.son', e.currentTarget.checked);
            }}
          />
          <span>Signal sonore</span>
        </label>
        <label class="case">
          <input
            type="checkbox"
            checked={vibration}
            onChange={(e) => {
              setVibration(e.currentTarget.checked);
              ecrirePreference('minuteur.vibration', e.currentTarget.checked);
            }}
          />
          <span>Vibration, si l'appareil le permet</span>
        </label>
      </fieldset>

      {erreurs.length > 0 ? (
        <ul id={`${id}-erreurs`} class="erreurs" role="alert">
          {erreurs.map((e) => (
            <li key={e}>{e}</li>
          ))}
        </ul>
      ) : (
        <p class="total">
          Durée totale :{' '}
          <strong class="chiffres">
            {apercuMs !== null ? formaterDuree(apercuMs / 1000) : '–'}
          </strong>
        </p>
      )}
      <button type="submit" class="bouton bouton--principal" disabled={erreurs.length > 0}>
        Démarrer la séance
      </button>
    </form>
  );
}
