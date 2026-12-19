'use client';

import Link from 'next/link';
import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { FormulaireSortie, type ValeursSortie } from '@/components/journal/FormulaireSortie';
import { enregistrerImport } from '@/lib/actions/journal';
import {
  CLE_REGLAGES_GPS,
  MASQUES_DEPART_ARRIVEE_M,
  RAYON_ZONE_PAR_DEFAUT_M,
  RAYONS_ZONE_M,
  ZONES_MAX,
  cheminTrace,
  chiffresImport,
  creerZone,
  lireReglagesGps,
  masquerTrace,
  type ChiffresImport,
  type FichierLu,
  type RayonZone,
  type ReglagesGps,
} from '@/lib/domain/confidentialite-gps';
import { frequencesGardables } from '@/lib/domain/consentements';
import { parserFit } from '@/lib/domain/fit';
import { TITRE_MAX } from '@/lib/domain/sorties';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { parserGpx, parserTcx, totauxTcx } from '@/lib/domain/traces';
import { passagesDepuisKilometres } from '@/lib/domain/passages';
import { toursTcx, type TourLu } from '@/lib/domain/tours';
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';

interface Fichier extends FichierLu {
  nom: string;
  tours: TourLu[];
  empreinte: string;
}

async function empreinteSha256(octets: Uint8Array): Promise<string> {
  const copie = octets.slice();
  const digest = await crypto.subtle.digest('SHA-256', copie);
  return Array.from(new Uint8Array(digest), (octet) => octet.toString(16).padStart(2, '0')).join('');
}

const nf = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

function libelleMetres(metres: number): string {
  return metres >= 1000 ? `${nf.format(metres / 1000)} km` : `${nf0.format(metres)} m`;
}

/*
 * Réglages GPS (choix exprès et zones de confidentialité) : gardés dans ce navigateur seulement, jamais envoyés à
 * BENEX ATHLETIC (lib/domain/confidentialite-gps.ts). Même mécanisme que le bandeau de témoins.
 */
const CHANGEMENT = 'runax:confidentialite-gps';
/** Réglages valables pour cette page seulement, quand le navigateur refuse d'écrire (navigation privée, blocage). */
let secours: { texte: string | null } | null = null;

function lireBrut(): string | null {
  if (secours) return secours.texte;
  try {
    return window.localStorage.getItem(CLE_REGLAGES_GPS);
  } catch {
    return null;
  }
}

function ecrireBrut(texte: string | null): void {
  try {
    if (texte === null) window.localStorage.removeItem(CLE_REGLAGES_GPS);
    else window.localStorage.setItem(CLE_REGLAGES_GPS, texte);
    secours = null;
  } catch {
    secours = { texte };
  }
  window.dispatchEvent(new Event(CHANGEMENT));
}

function abonner(rappel: () => void): () => void {
  window.addEventListener('storage', rappel);
  window.addEventListener(CHANGEMENT, rappel);
  return () => {
    window.removeEventListener('storage', rappel);
    window.removeEventListener(CHANGEMENT, rappel);
  };
}

/** Au rendu serveur et pendant l'hydratation : aucun choix, et rien n'est encore cliquable. */
const aucunReglageAuServeur = (): string | null => null;
const sansAbonnement = () => () => {};
const pretAuClient = () => true;
const pasPretAuServeur = () => false;

function decoder(brut: string | null): ReglagesGps {
  if (brut === null) return lireReglagesGps(null);
  try {
    return lireReglagesGps(JSON.parse(brut));
  } catch {
    return lireReglagesGps(null);
  }
}

/** Tirage pour décaler le centre d'une zone : générateur cryptographique du navigateur. */
function hasardSur(): number {
  const valeurs = new Uint32Array(1);
  window.crypto.getRandomValues(valeurs);
  return (valeurs[0] ?? 0) / 2 ** 32;
}

function nouvelIdentifiant(): string {
  const valeurs = new Uint32Array(4);
  window.crypto.getRandomValues(valeurs);
  return `zone-${Array.from(valeurs, (v) => v.toString(36)).join('-')}`;
}

function profilSvg(chiffres: ChiffresImport): { chemin: string; description: string } | null {
  const profil = chiffres.profil;
  if (profil.length < 2) return null;
  const dernier = profil[profil.length - 1];
  const distanceMax = dernier ? dernier.distanceM : 0;
  if (distanceMax <= 0) return null;
  const altitudes = profil.map((p) => p.eleM);
  const min = Math.min(...altitudes);
  const max = Math.max(...altitudes);
  const etendue = max - min || 1;
  const chemin = profil
    .map((p, i) => {
      const x = (p.distanceM / distanceMax) * 100;
      const y = 100 - ((p.eleM - min) / etendue) * 100;
      return `${i === 0 ? 'M' : 'L'}${x.toFixed(2)} ${y.toFixed(2)}`;
    })
    .join(' ');
  const description = `Profil d'altitude sur ${nf.format(distanceMax / 1000)} km, entre ${nf0.format(min)} et ${nf0.format(max)} m, dénivelé positif ${nf0.format(chiffres.dPlusM ?? 0)} m.`;
  return { chemin, description };
}

/** Date de la sortie d'après le fichier ; date du jour si le fichier n'en contient pas de valable. */
function dateDuFichier(debut: string | null): string {
  const date = debut ? new Date(debut) : null;
  return dateDuJour(date && !Number.isNaN(date.getTime()) ? date : new Date());
}

/**
 * Valeurs proposées au journal : chiffres et date du fichier, titre tiré du nom du fichier. Rien d'autre (ni position,
 * ni trace) n'est repris. Une valeur que le fichier ne donne pas (la distance sans les positions, par exemple) reste à
 * saisir ; la personne peut tout modifier avant d'enregistrer.
 */
function valeursPourJournal(nom: string, chiffres: ChiffresImport): ValeursSortie {
  return {
    date: dateDuFichier(chiffres.debut),
    type: 'autre',
    titre: nom.replace(/\.(fit|gpx|tcx)$/i, '').slice(0, TITRE_MAX),
    distance: chiffres.distanceM !== null && chiffres.distanceM > 0 ? (chiffres.distanceM / 1000).toFixed(3) : '',
    duree: chiffres.dureeS !== null && chiffres.dureeS > 0 ? formaterTemps(chiffres.dureeS) : '',
    denivele: chiffres.dPlusM !== null ? String(chiffres.dPlusM) : '',
    notes: '',
  };
}

/**
 * Fréquences à joindre à l'enregistrement : seulement avec l'accord « sante » en cours. Le serveur relit l'accord
 * avant de les garder ; sans accord, elles ne sont même pas envoyées.
 */
function champsFrequences(chiffres: ChiffresImport, accordSante: string | null): Record<string, string> {
  if (accordSante === null) return {};
  const { fcMoyenne, fcMax } = frequencesGardables(chiffres.fcMoyenne, chiffres.fcMax);
  return {
    ...(fcMoyenne !== null ? { fcMoyenne: String(fcMoyenne) } : {}),
    ...(fcMax !== null ? { fcMax: String(fcMax) } : {}),
  };
}

function bilanMasque(masques: number, total: number, reglages: ReglagesGps): string {
  if (masques === 0) return 'Aucun point masqué.';
  const raisons = [
    ...(reglages.masqueDepartArriveeM > 0 ? ['début et fin de la trace'] : []),
    ...(reglages.zones.length > 0 ? ['zones de confidentialité'] : []),
  ].join(', ');
  const pluriel = masques > 1;
  return `${nf0.format(masques)} ${pluriel ? 'points' : 'point'} sur ${nf0.format(total)} ${pluriel ? 'masqués' : 'masqué'} (${raisons}).`;
}

function resumeReglages(reglages: ReglagesGps): string {
  const masque =
    reglages.masqueDepartArriveeM > 0
      ? `début et fin masqués sur ${libelleMetres(reglages.masqueDepartArriveeM)}`
      : 'début et fin visibles';
  const zones = reglages.zones.length;
  return `${masque}, ${zones === 0 ? 'aucune zone' : `${zones} ${zones > 1 ? 'zones' : 'zone'}`}`;
}

export function ImportSortie({ connecte, accordSante }: { connecte: boolean; accordSante: string | null }) {
  const id = useId();
  const pret = useSyncExternalStore(sansAbonnement, pretAuClient, pasPretAuServeur);
  const brut = useSyncExternalStore(abonner, lireBrut, aucunReglageAuServeur);
  const reglages = useMemo(() => decoder(brut), [brut]);
  const choix = reglages.utiliserPositions;
  const [fichier, setFichier] = useState<Fichier | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);
  const [rayon, setRayon] = useState<RayonZone>(RAYON_ZONE_PAR_DEFAUT_M);
  const [annonce, setAnnonce] = useState('');

  const chiffres = useMemo(() => (fichier && choix !== null ? chiffresImport(fichier, choix) : null), [fichier, choix]);
  const masque = useMemo(
    () => (fichier && chiffres?.positionsUtilisees ? masquerTrace(fichier.points, reglages) : null),
    [fichier, chiffres, reglages],
  );
  const chemin = masque ? cheminTrace(masque.troncons) : null;

  const enregistrer = (nouveaux: ReglagesGps) => ecrireBrut(JSON.stringify(nouveaux));

  const choisir = (utiliser: boolean) => {
    enregistrer({ ...reglages, utiliserPositions: utiliser });
    setAnnonce(
      utiliser
        ? 'Les positions des fichiers seront utilisées. Le fichier brut reste sur cet appareil.'
        : 'Les positions des fichiers ne seront pas utilisées.',
    );
  };

  const changerMasque = (valeur: string) => {
    const nouveau = MASQUES_DEPART_ARRIVEE_M.find((m) => String(m) === valeur);
    if (nouveau !== undefined) enregistrer({ ...reglages, masqueDepartArriveeM: nouveau });
  };

  const changerRayon = (valeur: string) => {
    const nouveau = RAYONS_ZONE_M.find((r) => String(r) === valeur);
    if (nouveau !== undefined) setRayon(nouveau);
  };

  const ajouterZone = (ou: 'depart' | 'arrivee') => {
    if (!fichier || reglages.zones.length >= ZONES_MAX) return;
    const point = ou === 'depart' ? fichier.points[0] : fichier.points[fichier.points.length - 1];
    if (!point) return;
    const zone = creerZone(point, rayon, { id: nouvelIdentifiant(), maintenant: new Date(), hasard: hasardSur });
    enregistrer({ ...reglages, zones: [...reglages.zones, zone] });
    setAnnonce(
      `Zone ajoutée autour ${ou === 'depart' ? 'du départ' : 'de l’arrivée'} de ce fichier, rayon ${libelleMetres(rayon)}. Elle est gardée dans ce navigateur seulement.`,
    );
  };

  const retirerZone = (zoneId: string, rang: number) => {
    enregistrer({ ...reglages, zones: reglages.zones.filter((z) => z.id !== zoneId) });
    setAnnonce(`Zone ${rang} retirée.`);
  };

  const effacerReglages = () => {
    ecrireBrut(null);
    setAnnonce('Réglages GPS effacés de ce navigateur. Choisissez de nouveau avant d’importer un fichier.');
  };

  const charger = async (source: File | undefined) => {
    if (!source) return;
    if (source.size > 10 * 1024 * 1024) {
      setErreur('Ce fichier dépasse 10 Mo.');
      return;
    }
    setLecture(true);
    setErreur(null);
    setFichier(null);
    setAnnonce('');
    try {
      const nom = source.name.toLowerCase();
      const octets = new Uint8Array(await source.arrayBuffer());
      const empreinte = await empreinteSha256(octets);
      if (nom.endsWith('.fit')) {
        let points;
        let session;
        let tours;
        try {
          ({ points, session, tours } = parserFit(octets));
        } finally {
          octets.fill(0);
        }
        if (points.length > 100_000) throw new Error('trop de points');
        setFichier({
          nom: source.name,
          points,
          distanceTotaleM: session.distanceM ?? null,
          dureeTotaleS: session.dureeS ?? null,
          tours,
          empreinte,
        });
      } else if (nom.endsWith('.gpx') || nom.endsWith('.tcx')) {
        let texte: string | null = new TextDecoder().decode(octets);
        octets.fill(0);
        const tcx = nom.endsWith('.tcx');
        const points = tcx ? parserTcx(texte) : parserGpx(texte);
        const totaux = tcx ? totauxTcx(texte) : { distanceM: null, dureeS: null };
        const tours = tcx ? toursTcx(texte) : [];
        texte = null;
        if (points.length > 100_000) throw new Error('trop de points');
        if (points.length < 2 && totaux.distanceM === null && totaux.dureeS === null) {
          throw new Error('trop peu de points');
        }
        setFichier({
          nom: source.name,
          points,
          distanceTotaleM: totaux.distanceM,
          dureeTotaleS: totaux.dureeS,
          tours,
          empreinte,
        });
      } else {
        throw new Error('extension non prise en charge');
      }
    } catch (erreur) {
      const detail = erreur instanceof Error ? erreur.message : '';
      const connu =
        detail.includes('fuseau') ||
        detail.includes('Saut GPS') ||
        detail.includes('Horodatage') ||
        detail.includes('Horodatages');
      setErreur(
        connu
          ? detail
          : "Ce fichier n'a pas pu être lu. Vérifiez qu'il s'agit d'un export GPX, TCX ou FIT, non chiffré, qui contient une trace avec au moins deux points ou les totaux d'une séance.",
      );
    } finally {
      setLecture(false);
    }
  };

  const profil = chiffres ? profilSvg(chiffres) : null;
  const valeursJournal = fichier && chiffres ? valeursPourJournal(fichier.nom, chiffres) : null;
  const frequences = chiffres ? champsFrequences(chiffres, accordSante) : {};
  const fichierAvecFrequence = chiffres !== null && (chiffres.fcMoyenne !== null || chiffres.fcMax !== null);
  const valeursManquantes = valeursJournal !== null && (valeursJournal.distance === '' || valeursJournal.duree === '');
  const zonesPleines = reglages.zones.length >= ZONES_MAX;

  return (
    <div className="outil">
      <fieldset className="choix-gps" disabled={!pret} aria-describedby={`${id}-gps-aide`}>
        <legend>Positions GPS du fichier</legend>
        <p id={`${id}-gps-aide`} className="outil__etiquette">
          Un fichier de sortie contient vos positions, souvent avec le lieu de départ. Choisissez s’il faut les
          utiliser. Le fichier brut reste sur cet appareil. Si vous enregistrez la sortie après avoir choisi d’utiliser
          les positions, les points partent pour le rognage serveur. Aucune latitude ni longitude n’est gardée.
        </p>
        <div className="choix-gps__option">
          <input
            type="radio"
            id={`${id}-gps-non`}
            name={`${id}-gps`}
            checked={choix === false}
            onChange={() => choisir(false)}
            aria-describedby={`${id}-gps-non-detail`}
          />
          <div>
            <label htmlFor={`${id}-gps-non`}>Ne pas utiliser les positions</label>
            <p id={`${id}-gps-non-detail`} className="outil__etiquette">
              Seuls la date, la durée, le dénivelé, la fréquence cardiaque et les totaux enregistrés par la montre
              (fichiers FIT et TCX) sont repris. Sans ces totaux, vous saisissez la distance.
            </p>
          </div>
        </div>
        <div className="choix-gps__option">
          <input
            type="radio"
            id={`${id}-gps-oui`}
            name={`${id}-gps`}
            checked={choix === true}
            onChange={() => choisir(true)}
            aria-describedby={`${id}-gps-oui-detail`}
          />
          <div>
            <label htmlFor={`${id}-gps-oui`}>Utiliser les positions</label>
            <p id={`${id}-gps-oui-detail`} className="outil__etiquette">
              La distance, l’allure par kilomètre, le profil d’altitude et le tracé sont calculés ici, sur votre
              appareil. Vos zones de confidentialité masquent une partie du tracé. Si vous enregistrez la sortie, les
              points partent pour le rognage serveur ; aucune latitude ni longitude n’est gardée.
            </p>
          </div>
        </div>
        <p className="outil__etiquette">
          Votre choix est gardé dans ce navigateur ; vous pouvez le changer à tout moment.
        </p>
      </fieldset>

      {choix === true ? (
        <details className="zones-gps">
          <summary>Zones de confidentialité : {resumeReglages(reglages)}</summary>
          <div className="zones-gps__contenu">
            <p className="outil__etiquette">
              Une zone masque le tracé autour d’un lieu que vous choisissez, votre domicile par exemple. Son centre est
              décalé au hasard, pour que la forme du masque ne désigne pas le lieu exact. Les zones sont gardées dans ce
              navigateur seulement : BENEX ATHLETIC ne les reçoit pas. Elles ne changent ni la distance ni la durée.
            </p>
            <div className="field">
              <label htmlFor={`${id}-masque`}>Masquer le début et la fin de chaque tracé</label>
              <select
                id={`${id}-masque`}
                className="select"
                value={reglages.masqueDepartArriveeM}
                onChange={(e) => changerMasque(e.target.value)}
              >
                {MASQUES_DEPART_ARRIVEE_M.map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? 'Ne rien masquer' : `Sur ${libelleMetres(m)}`}
                  </option>
                ))}
              </select>
            </div>
            {reglages.zones.length > 0 ? (
              <ul className="zones-gps__liste">
                {reglages.zones.map((zone, i) => (
                  <li key={zone.id}>
                    <span>
                      Zone {i + 1} : rayon {libelleMetres(zone.rayonM)}, ajoutée le{' '}
                      {formaterDateLongue(zone.creeLe.slice(0, 10))}.
                    </span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => retirerZone(zone.id, i + 1)}
                      aria-label={`Retirer la zone ${i + 1}`}
                    >
                      Retirer
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="outil__etiquette">Aucune zone pour l’instant.</p>
            )}
            {fichier && fichier.points.length > 0 ? (
              <fieldset className="zones-gps__ajout">
                <legend>Ajouter une zone autour d’un lieu de ce fichier</legend>
                <div className="field">
                  <label htmlFor={`${id}-rayon`}>Rayon de la zone</label>
                  <select
                    id={`${id}-rayon`}
                    className="select"
                    value={rayon}
                    onChange={(e) => changerRayon(e.target.value)}
                  >
                    {RAYONS_ZONE_M.map((r) => (
                      <option key={r} value={r}>
                        {libelleMetres(r)}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="outil__actions">
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => ajouterZone('depart')}
                    disabled={zonesPleines}
                  >
                    Autour du départ
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => ajouterZone('arrivee')}
                    disabled={zonesPleines}
                  >
                    Autour de l’arrivée
                  </button>
                </div>
                {zonesPleines ? (
                  <p className="outil__etiquette">
                    {ZONES_MAX} zones au plus : retirez-en une pour en ajouter une autre.
                  </p>
                ) : null}
              </fieldset>
            ) : (
              <p className="outil__etiquette">
                Pour ajouter une zone, importez un fichier qui part de ce lieu ou qui y arrive.
              </p>
            )}
            <p>
              <button type="button" className="link-inline" onClick={effacerReglages}>
                Effacer mes réglages GPS de ce navigateur
              </button>
            </p>
          </div>
        </details>
      ) : null}

      <div className="zone-import">
        <label htmlFor={`${id}-fichier`}>
          <strong>Choisir un fichier GPX, TCX ou FIT</strong>
        </label>
        <input
          id={`${id}-fichier`}
          type="file"
          accept=".gpx,.tcx,.fit,application/gpx+xml,application/vnd.garmin.tcx+xml,application/octet-stream"
          onChange={(e) => void charger(e.target.files?.[0])}
          disabled={lecture || !pret || choix === null}
          aria-describedby={`${id}-fichier-aide`}
        />
        <p id={`${id}-fichier-aide`} className="outil__etiquette">
          {choix === null ? 'Choisissez d’abord, ci-dessus, si les positions du fichier peuvent être utilisées. ' : ''}
          Le fichier est analysé dans votre navigateur. Il n&apos;est pas envoyé à BENEX ATHLETIC et rien n&apos;est
          conservé sur votre compte.
        </p>
      </div>

      <p role="status" className={annonce ? 'outil__etiquette' : 'visually-hidden'}>
        {annonce}
      </p>

      {lecture ? (
        <p className="outil__etiquette" role="status">
          Lecture du fichier…
        </p>
      ) : null}
      {erreur ? (
        <p className="form-status form-status--error" role="alert">
          {erreur}
        </p>
      ) : null}

      {fichier && choix === null ? (
        <p className="callout">Choisissez si les positions du fichier peuvent être utilisées pour voir le résumé.</p>
      ) : null}

      {fichier && chiffres ? (
        <section aria-labelledby={`${id}-res`} className="outil">
          <h2 id={`${id}-res`} style={{ fontSize: 'var(--fs-xl)', margin: 0 }}>
            Résumé de {fichier.nom}
          </h2>

          {chiffres.positionsUtilisees ? null : (
            <p className="outil__etiquette">
              {choix === true
                ? 'Ce fichier ne contient pas de trace GPS : seuls les totaux de la séance sont affichés.'
                : chiffres.distanceM !== null
                  ? 'Positions non utilisées : la distance vient des totaux enregistrés par la montre. Ni allure par kilomètre, ni profil, ni tracé.'
                  : 'Positions non utilisées : ce fichier ne donne pas la distance sans elles. Saisissez-la avant d’enregistrer si vous la connaissez.'}
            </p>
          )}

          <ul className="resume-grille">
            <li>
              <strong>{chiffres.distanceM !== null ? `${nf.format(chiffres.distanceM / 1000)} km` : '—'}</strong>
              <span>Distance</span>
            </li>
            <li>
              <strong>{chiffres.dureeS !== null ? formaterTemps(chiffres.dureeS) : '—'}</strong>
              <span>Durée</span>
            </li>
            <li>
              <strong>{chiffres.allureSKm ? formaterAllure(chiffres.allureSKm).replace(' /km', '') : '—'}</strong>
              <span>Allure moyenne /km</span>
            </li>
            <li>
              <strong>{chiffres.dPlusM !== null ? `+${nf0.format(chiffres.dPlusM)} m` : '—'}</strong>
              <span>Dénivelé positif</span>
            </li>
            <li>
              <strong>{chiffres.dMoinsM !== null ? `−${nf0.format(chiffres.dMoinsM)} m` : '—'}</strong>
              <span>Dénivelé négatif</span>
            </li>
            <li>
              <strong>{chiffres.fcMoyenne ? `${nf0.format(chiffres.fcMoyenne)} bpm` : '—'}</strong>
              <span>Fréquence cardiaque moyenne</span>
            </li>
            <li>
              <strong>{chiffres.fcMax ? `${nf0.format(chiffres.fcMax)} bpm` : '—'}</strong>
              <span>Fréquence cardiaque maximale</span>
            </li>
            <li>
              <strong>{chiffres.cadenceMoyenne !== null ? `${nf0.format(chiffres.cadenceMoyenne)}` : '—'}</strong>
              <span>Cadence moyenne, si le fichier la donne</span>
            </li>
          </ul>

          {fichier.tours.length > 0 ? (
            <div className="table-wrap">
              <table className="table">
                <caption>
                  Tours lus dans le fichier. Une case vide signifie que le fichier ne donne pas la valeur.
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Tour</th>
                    <th scope="col">Distance</th>
                    <th scope="col">Durée</th>
                    <th scope="col">Fréquence</th>
                    <th scope="col">Cadence</th>
                  </tr>
                </thead>
                <tbody>
                  {fichier.tours.map((tour, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{tour.distanceM !== null ? `${nf.format(tour.distanceM / 1000)} km` : '—'}</td>
                      <td>{tour.dureeS !== null ? formaterTemps(tour.dureeS) : '—'}</td>
                      <td>{tour.fcMoyenne !== null ? `${tour.fcMoyenne} bpm` : '—'}</td>
                      <td>{tour.cadence !== null ? String(tour.cadence) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="outil__etiquette">Aucun tour dans ce fichier. Les tours ne sont pas inventés.</p>
          )}

          {masque ? (
            chemin ? (
              <figure className="trace-figure">
                <svg
                  className="trace-svg"
                  viewBox="0 0 100 100"
                  role="img"
                  aria-label={`Tracé de la sortie, sans fond de carte. ${bilanMasque(masque.masques, fichier.points.length, reglages)}`}
                >
                  <path
                    d={chemin}
                    fill="none"
                    stroke="var(--accent)"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    vectorEffect="non-scaling-stroke"
                  />
                </svg>
                <figcaption className="outil__etiquette">
                  Tracé sans fond de carte, nord en haut. {bilanMasque(masque.masques, fichier.points.length, reglages)}
                </figcaption>
              </figure>
            ) : (
              <p className="outil__etiquette">
                Tracé entièrement masqué par vos réglages de confidentialité.{' '}
                {bilanMasque(masque.masques, fichier.points.length, reglages)}
              </p>
            )
          ) : null}

          {profil ? (
            <figure style={{ margin: 0 }}>
              <svg
                className="profil-svg"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                role="img"
                aria-label={profil.description}
              >
                <path
                  d={profil.chemin}
                  fill="none"
                  stroke="var(--accent)"
                  strokeWidth="1.2"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
              <figcaption className="outil__etiquette">Profil d&apos;altitude, du départ à l&apos;arrivée.</figcaption>
            </figure>
          ) : null}

          {chiffres.kilometres.length > 0 ? (
            <div className="table-wrap">
              <table className="table">
                <caption>Temps et allure par kilomètre</caption>
                <thead>
                  <tr>
                    <th scope="col">Kilomètre</th>
                    <th scope="col">Temps</th>
                    <th scope="col">Allure</th>
                  </tr>
                </thead>
                <tbody>
                  {chiffres.kilometres.map((k) => (
                    <tr key={k.km}>
                      <td>{k.km}</td>
                      <td>{k.dureeS !== null ? formaterTemps(k.dureeS) : '—'}</td>
                      <td>{k.allureSKm !== null ? formaterAllure(k.allureSKm) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <p className="outil__etiquette">
            Le résumé reflète l&apos;enregistrement de la montre ou du téléphone : un signal GPS faible ou une pause mal
            enregistrée le modifient. Il ne remplace pas une mesure officielle.
          </p>

          <section aria-labelledby={`${id}-journal`} className="outil">
            <h3 id={`${id}-journal`} style={{ fontSize: 'var(--fs-lg)', margin: 0 }}>
              Garder cette sortie dans mon journal
            </h3>
            {!connecte ? (
              <p className="callout">
                Pour garder ce résumé dans un journal personnel, <Link href="/compte/inscription">créez un compte</Link>{' '}
                ou <Link href="/compte/connexion?suite=/outils/import">connectez-vous</Link>. Rien n’est enregistré sans
                votre accord.
              </p>
            ) : valeursJournal ? (
              <>
                <p className="outil__etiquette">
                  La date, les chiffres et le titre sont enregistrés. Si vous avez choisi d’utiliser les positions, le
                  serveur rogne 200 m au départ et à l’arrivée, puis ne garde qu’un dessin sans coordonnées. La sortie
                  reste privée jusqu’à ce que vous la partagiez. Le tracé n’est pas partagé.
                </p>
                {valeursManquantes ? (
                  <p className="callout">
                    Complétez la distance et la durée que le fichier ne donne pas avant d’enregistrer.
                  </p>
                ) : null}
                {fichierAvecFrequence && Object.keys(frequences).length > 0 && accordSante ? (
                  <p className="outil__etiquette">
                    La fréquence cardiaque sera gardée avec la sortie, visible uniquement par vous, selon votre accord
                    du {formaterDateLongue(accordSante.slice(0, 10))}.{' '}
                    <Link href="/mon-espace/confidentialite#sante-titre">Gérer mon accord</Link>
                  </p>
                ) : null}
                {fichierAvecFrequence && !accordSante ? (
                  <p className="callout">
                    La fréquence cardiaque n’est pas gardée : c’est une donnée de santé. Pour la garder dans votre
                    journal, donnez d’abord votre accord dans{' '}
                    <Link href="/mon-espace/confidentialite#sante-titre">Confidentialité et données</Link>, puis
                    importez de nouveau le fichier.
                  </p>
                ) : null}
                <FormulaireSortie
                  key={`${fichier.nom}-${fichier.points.length}-${String(choix)}`}
                  action={enregistrerImport}
                  valeurs={valeursJournal}
                  champsCaches={{
                    ...frequences,
                    empreinteFichier: fichier.empreinte,
                    ...(chiffres.cadenceMoyenne !== null ? { cadenceMoyenne: String(chiffres.cadenceMoyenne) } : {}),
                    ...(fichier.tours.length > 0 ? { tours: JSON.stringify({ v: 1, items: fichier.tours }) } : {}),
                    ...(passagesDepuisKilometres(chiffres.kilometres)
                      ? { passages: JSON.stringify(passagesDepuisKilometres(chiffres.kilometres)) }
                      : {}),
                    ...(choix === true && fichier.points.length >= 2
                      ? {
                          pointsGps: JSON.stringify(
                            fichier.points.map((point) => ({
                              lat: point.lat,
                              lon: point.lon,
                              ...(point.t !== undefined ? { t: point.t } : {}),
                              ...(point.debutSegment ? { debutSegment: true } : {}),
                            })),
                          ),
                        }
                      : {}),
                  }}
                  libelleBouton="Enregistrer dans mon journal"
                />
              </>
            ) : null}
          </section>
        </section>
      ) : null}
    </div>
  );
}
