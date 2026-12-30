'use client';

import { useId, useMemo, useState, useSyncExternalStore } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { FormulaireSortie } from '@/components/journal/FormulaireSortie';
import { useDerniereDemande } from '@/components/ui/useDerniereDemande';
import { enregistrerImport } from '@/lib/actions/journal';
import {
  activiteFit,
  lireActiviteGpx,
  lireActiviteTcx,
  type ActiviteFichier,
  type ActiviteSource,
} from '@/lib/domain/activite-source';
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
import { fuseauDeLAppareil } from '@/lib/domain/fuseaux';
import {
  choisirImport,
  TAILLE_MAX_MO,
  avisActivite,
  departPourJournal,
  valeursPourJournal,
} from '@/lib/domain/import-journal';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { ErreurTrace, parserGpx, parserTcx, totauxTcx } from '@/lib/domain/traces';
import { toursTcx, type TourLu } from '@/lib/domain/tours';
import { passagesDepuisKilometres } from '@/lib/domain/passages';
import { ecrireDessin } from '@/lib/domain/trace-stockee';
import { formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesImport } from '@/lib/i18n/textes/import';
import { bilanMasque, descriptionProfil, formatsImport, libelleMetres, resumeReglages } from './libelles-import';

/** Nombre maximal de points : au-delà, l'appareil peinerait. */
const POINTS_MAX = 100_000;

interface Fichier extends FichierLu {
  nom: string;
  tours: TourLu[];
  /** Empreinte SHA-256 du fichier : elle évite d'enregistrer deux fois la même sortie. */
  empreinte: string;
  /** Activité et terrain dits par le fichier ; null s'il ne les dit pas. */
  activite: ActiviteSource;
}

async function empreinteSha256(octets: Uint8Array): Promise<string> {
  const copie = octets.slice();
  const digest = await crypto.subtle.digest('SHA-256', copie);
  return Array.from(new Uint8Array(digest), (octet) => octet.toString(16).padStart(2, '0')).join('');
}

/*
 * Réglages GPS (choix exprès et zones de confidentialité) : gardés dans ce navigateur seulement, jamais envoyés au
 * site (lib/domain/confidentialite-gps.ts). Même mécanisme que le bandeau de témoins.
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

function profilSvg(chiffres: ChiffresImport, langue: Locale): { chemin: string; description: string } | null {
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
  return { chemin, description: descriptionProfil(distanceMax, { min, max }, chiffres.dPlusM ?? 0, langue) };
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

/** Champs envoyés avec la sortie sans être saisis : heure de départ, chiffres et dessin sans coordonnées ; aucune position. */
function champsDuFichier(
  fichier: Fichier,
  chiffres: ChiffresImport,
  frequences: Record<string, string>,
  dessin: string | null,
  fuseau: string,
): Record<string, string> {
  const passages = passagesDepuisKilometres(chiffres.kilometres);
  return {
    ...frequences,
    ...departPourJournal(chiffres.debut, fuseau),
    empreinteFichier: fichier.empreinte,
    ...(chiffres.cadenceMoyenne !== null ? { cadenceMoyenne: String(chiffres.cadenceMoyenne) } : {}),
    ...(fichier.tours.length > 0 ? { tours: JSON.stringify({ v: 1, items: fichier.tours }) } : {}),
    ...(passages ? { passages: JSON.stringify(passages) } : {}),
    ...(dessin !== null ? { dessin } : {}),
  };
}

/**
 * Import d'une sortie, dans la langue de la page (lib/i18n/textes/import.ts). Le lien vers la page Confidentialité de
 * Mon espace, traduite, suit aussi cette langue (Lien).
 */
export function ImportSortie({ connecte, accordSante }: { connecte: boolean; accordSante: string | null }) {
  const id = useId();
  const langue = useLangue();
  const t = textesImport[langue];
  const { nf, nf0 } = formatsImport(langue);
  const pret = useSyncExternalStore(sansAbonnement, pretAuClient, pasPretAuServeur);
  const brut = useSyncExternalStore(abonner, lireBrut, aucunReglageAuServeur);
  const reglages = useMemo(() => decoder(brut), [brut]);
  const choix = reglages.utiliserPositions;
  const [fichier, setFichier] = useState<Fichier | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);
  const commencerLecture = useDerniereDemande();
  const [rayon, setRayon] = useState<RayonZone>(RAYON_ZONE_PAR_DEFAUT_M);
  const [annonce, setAnnonce] = useState('');
  /** Instant de la lecture du fichier : la date proposée quand il n'en contient aucune. */
  const [luLe, setLuLe] = useState(() => new Date(0));
  const fuseau = useMemo(() => (pret ? fuseauDeLAppareil() : 'America/Montreal'), [pret]);

  const chiffres = useMemo(() => (fichier && choix !== null ? chiffresImport(fichier, choix) : null), [fichier, choix]);
  const masque = useMemo(
    () => (fichier && chiffres?.positionsUtilisees ? masquerTrace(fichier.points, reglages) : null),
    [fichier, chiffres, reglages],
  );
  const chemin = masque ? cheminTrace(masque.troncons) : null;
  const dessin = useMemo(
    () => (fichier && chiffres?.positionsUtilisees ? ecrireDessin(fichier.points, reglages) : null),
    [fichier, chiffres, reglages],
  );

  const enregistrer = (nouveaux: ReglagesGps) => ecrireBrut(JSON.stringify(nouveaux));

  const choisir = (utiliser: boolean) => {
    enregistrer({ ...reglages, utiliserPositions: utiliser });
    setAnnonce(utiliser ? t.gps.annonceAvec : t.gps.annonceSans);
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
      remplir(ou === 'depart' ? t.zones.annonceDepart : t.zones.annonceArrivee, {
        rayon: libelleMetres(rayon, langue),
      }),
    );
  };

  const retirerZone = (zoneId: string, rang: number) => {
    enregistrer({ ...reglages, zones: reglages.zones.filter((z) => z.id !== zoneId) });
    setAnnonce(remplir(t.zones.annonceRetrait, { rang }));
  };

  const effacerReglages = () => {
    ecrireBrut(null);
    setAnnonce(t.zones.annonceEffacement);
  };

  const charger = async (source: File | undefined) => {
    const choixFichier = choisirImport(source);
    if (!source || !choixFichier) return;
    // Un autre fichier choisi pendant la lecture : celui-ci ne change plus rien, ni à l'écran ni au journal.
    const toujoursChoisi = commencerLecture();
    setFichier(choixFichier.fichier);
    setAnnonce(choixFichier.annonce);
    setLecture(!choixFichier.tropGros);
    if (choixFichier.tropGros) {
      setErreur(remplir(t.fichier.tropGros, { max: TAILLE_MAX_MO }));
      return;
    }
    setErreur(null);
    setLuLe(new Date());
    try {
      const nom = source.name.toLowerCase();
      const octets = new Uint8Array(await source.arrayBuffer());
      const empreinte = await empreinteSha256(octets);
      if (!toujoursChoisi()) {
        octets.fill(0);
        return;
      }
      if (nom.endsWith('.fit')) {
        let points;
        let session;
        let tours;
        try {
          ({ points, session, tours } = parserFit(octets));
        } finally {
          octets.fill(0);
        }
        if (points.length > POINTS_MAX) throw new Error('trop de points');
        setFichier({
          nom: source.name,
          points,
          distanceTotaleM: session.distanceM ?? null,
          dureeTotaleS: session.dureeS ?? null,
          debut: session.debut ?? null,
          tours,
          empreinte,
          activite: session.plusieursSports
            ? { sport: 'autre', terrain: null }
            : activiteFit(session.sport, session.sousSport),
        });
      } else if (nom.endsWith('.gpx') || nom.endsWith('.tcx')) {
        let texte: string | null = new TextDecoder().decode(octets);
        octets.fill(0);
        const tcx = nom.endsWith('.tcx');
        const points = tcx ? parserTcx(texte) : parserGpx(texte);
        const totaux = tcx ? totauxTcx(texte) : { distanceM: null, dureeS: null };
        const tours = tcx ? toursTcx(texte) : [];
        const { debut, ...activite }: ActiviteFichier = tcx ? lireActiviteTcx(texte) : lireActiviteGpx(texte);
        texte = null;
        if (points.length > POINTS_MAX) throw new Error('trop de points');
        if (points.length < 2 && totaux.distanceM === null && totaux.dureeS === null) {
          throw new Error('trop peu de points');
        }
        setFichier({
          nom: source.name,
          points,
          distanceTotaleM: totaux.distanceM,
          dureeTotaleS: totaux.dureeS,
          debut,
          tours,
          empreinte,
          activite,
        });
      } else {
        throw new Error('extension non prise en charge');
      }
    } catch (erreur) {
      if (toujoursChoisi()) setErreur(erreur instanceof ErreurTrace ? t.fichier[erreur.raison] : t.fichier.erreur);
    } finally {
      if (toujoursChoisi()) setLecture(false);
    }
  };

  const profil = chiffres ? profilSvg(chiffres, langue) : null;
  const valeursJournal =
    fichier && chiffres
      ? valeursPourJournal(fichier.nom, chiffres, fichier.activite, { maintenant: luLe, fuseau })
      : null;
  const avis = fichier ? avisActivite(fichier.activite) : null;
  const frequences = chiffres ? champsFrequences(chiffres, accordSante) : {};
  const fichierAvecFrequence = chiffres !== null && (chiffres.fcMoyenne !== null || chiffres.fcMax !== null);
  const valeursManquantes = valeursJournal !== null && (valeursJournal.distance === '' || valeursJournal.duree === '');
  const zonesPleines = reglages.zones.length >= ZONES_MAX;
  const bilan = masque && fichier ? bilanMasque(masque.masques, fichier.points.length, reglages, langue) : '';

  return (
    <div className="outil">
      <fieldset className="choix-gps" disabled={!pret} aria-describedby={`${id}-gps-aide`}>
        <legend>{t.gps.legende}</legend>
        <p id={`${id}-gps-aide`} className="outil__etiquette">
          {t.gps.aide}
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
            <label htmlFor={`${id}-gps-non`}>{t.gps.sans}</label>
            <p id={`${id}-gps-non-detail`} className="outil__etiquette">
              {t.gps.sansDetail}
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
            <label htmlFor={`${id}-gps-oui`}>{t.gps.avec}</label>
            <p id={`${id}-gps-oui-detail`} className="outil__etiquette">
              {t.gps.avecDetail}
            </p>
          </div>
        </div>
        <p className="outil__etiquette">{t.gps.garde}</p>
      </fieldset>

      {choix === true ? (
        <details className="zones-gps">
          <summary>{remplir(t.zones.resume, { resume: resumeReglages(reglages, langue) })}</summary>
          <div className="zones-gps__contenu">
            <p className="outil__etiquette">{t.zones.intro}</p>
            <div className="field">
              <label htmlFor={`${id}-masque`}>{t.zones.masque}</label>
              <select
                id={`${id}-masque`}
                className="select"
                value={reglages.masqueDepartArriveeM}
                onChange={(e) => changerMasque(e.target.value)}
              >
                {MASQUES_DEPART_ARRIVEE_M.map((m) => (
                  <option key={m} value={m}>
                    {m === 0 ? t.zones.rienMasquer : remplir(t.zones.masqueSur, { distance: libelleMetres(m, langue) })}
                  </option>
                ))}
              </select>
            </div>
            {reglages.zones.length > 0 ? (
              <ul className="zones-gps__liste">
                {reglages.zones.map((zone, i) => (
                  <li key={zone.id}>
                    <span>
                      {remplir(t.zones.zone, {
                        rang: i + 1,
                        rayon: libelleMetres(zone.rayonM, langue),
                        date: formaterJour(zone.creeLe, langue),
                      })}
                    </span>
                    <button
                      type="button"
                      className="btn btn--ghost btn--sm"
                      onClick={() => retirerZone(zone.id, i + 1)}
                      aria-label={remplir(t.zones.retirerZone, { rang: i + 1 })}
                    >
                      {t.zones.retirer}
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="outil__etiquette">{t.zones.aucune}</p>
            )}
            {fichier && fichier.points.length > 0 ? (
              <fieldset className="zones-gps__ajout">
                <legend>{t.zones.ajout}</legend>
                <div className="field">
                  <label htmlFor={`${id}-rayon`}>{t.zones.rayon}</label>
                  <select
                    id={`${id}-rayon`}
                    className="select"
                    value={rayon}
                    onChange={(e) => changerRayon(e.target.value)}
                  >
                    {RAYONS_ZONE_M.map((r) => (
                      <option key={r} value={r}>
                        {libelleMetres(r, langue)}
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
                    {t.zones.autourDepart}
                  </button>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={() => ajouterZone('arrivee')}
                    disabled={zonesPleines}
                  >
                    {t.zones.autourArrivee}
                  </button>
                </div>
                {zonesPleines ? (
                  <p className="outil__etiquette">{remplir(t.zones.pleines, { max: ZONES_MAX })}</p>
                ) : null}
              </fieldset>
            ) : (
              <p className="outil__etiquette">{t.zones.sansFichier}</p>
            )}
            <p>
              <button type="button" className="link-inline" onClick={effacerReglages}>
                {t.zones.effacer}
              </button>
            </p>
          </div>
        </details>
      ) : null}

      <div className="zone-import">
        <label htmlFor={`${id}-fichier`}>
          <strong>{t.fichier.choisir}</strong>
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
          {choix === null ? `${t.fichier.choixDabord} ` : ''}
          {t.fichier.aide}
        </p>
      </div>

      <p role="status" className={annonce ? 'outil__etiquette' : 'visually-hidden'}>
        {annonce}
      </p>

      {lecture ? (
        <p className="outil__etiquette" role="status">
          {t.fichier.lecture}
        </p>
      ) : null}
      {erreur ? (
        <p className="form-status form-status--error" role="alert">
          {erreur}
        </p>
      ) : null}

      {fichier && choix === null ? <p className="callout">{t.fichier.choixRequis}</p> : null}

      {fichier && chiffres ? (
        <section aria-labelledby={`${id}-res`} className="outil">
          <h2 id={`${id}-res`} style={{ fontSize: 'var(--fs-xl)', margin: 0 }}>
            {remplir(t.resume.titre, { nom: fichier.nom })}
          </h2>

          {chiffres.positionsUtilisees ? null : (
            <p className="outil__etiquette">
              {choix === true
                ? t.resume.sansTrace
                : chiffres.distanceM !== null
                  ? t.resume.sansPositionsAvecTotaux
                  : t.resume.sansPositionsSansDistance}
            </p>
          )}

          <ul className="resume-grille">
            <li>
              <strong>{chiffres.distanceM !== null ? `${nf.format(chiffres.distanceM / 1000)} km` : '—'}</strong>
              <span>{t.resume.distance}</span>
            </li>
            <li>
              <strong>{chiffres.dureeS !== null ? formaterTemps(chiffres.dureeS) : '—'}</strong>
              <span>{t.resume.duree}</span>
            </li>
            <li>
              <strong>{chiffres.allureSKm ? formaterAllure(chiffres.allureSKm).replace(' /km', '') : '—'}</strong>
              <span>{t.resume.allure}</span>
            </li>
            <li>
              <strong>{chiffres.dPlusM !== null ? `+${nf0.format(chiffres.dPlusM)} m` : '—'}</strong>
              <span>{t.resume.dPlus}</span>
            </li>
            <li>
              <strong>{chiffres.dMoinsM !== null ? `−${nf0.format(chiffres.dMoinsM)} m` : '—'}</strong>
              <span>{t.resume.dMoins}</span>
            </li>
            <li>
              <strong>{chiffres.fcMoyenne ? `${nf0.format(chiffres.fcMoyenne)} bpm` : '—'}</strong>
              <span>{t.resume.fcMoyenne}</span>
            </li>
            <li>
              <strong>{chiffres.fcMax ? `${nf0.format(chiffres.fcMax)} bpm` : '—'}</strong>
              <span>{t.resume.fcMax}</span>
            </li>
            <li>
              <strong>{chiffres.cadenceMoyenne !== null ? nf0.format(chiffres.cadenceMoyenne) : '—'}</strong>
              <span>{t.resume.cadence}</span>
            </li>
          </ul>

          {fichier.tours.length > 0 ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="tours-legende">
              <table className="table">
                <caption id="tours-legende">{t.resume.tours.legende}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.resume.tours.tour}</th>
                    <th scope="col">{t.resume.distance}</th>
                    <th scope="col">{t.resume.duree}</th>
                    <th scope="col">{t.resume.tours.frequence}</th>
                    <th scope="col">{t.resume.tours.cadence}</th>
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
            <p className="outil__etiquette">{t.resume.tours.aucun}</p>
          )}

          {masque ? (
            chemin ? (
              <figure className="trace-figure">
                <svg
                  className="trace-svg"
                  viewBox="0 0 100 100"
                  role="img"
                  aria-label={remplir(t.resume.traceImage, { bilan })}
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
                <figcaption className="outil__etiquette">{remplir(t.resume.traceLegende, { bilan })}</figcaption>
              </figure>
            ) : (
              <p className="outil__etiquette">{remplir(t.resume.traceMasque, { bilan })}</p>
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
              <figcaption className="outil__etiquette">{t.resume.profilLegende}</figcaption>
            </figure>
          ) : null}

          {chiffres.kilometres.length > 0 ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="kilometres-legende">
              <table className="table">
                <caption id="kilometres-legende">{t.resume.tableau}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.resume.kilometre}</th>
                    <th scope="col">{t.resume.temps}</th>
                    <th scope="col">{t.resume.allureColonne}</th>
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

          <p className="outil__etiquette">{t.resume.avertissement}</p>

          <section aria-labelledby={`${id}-journal`} className="outil">
            <h3 id={`${id}-journal`} style={{ fontSize: 'var(--fs-lg)', margin: 0 }}>
              {t.journal.titre}
            </h3>
            {!connecte ? (
              <p className="callout">
                {texteRiche(t.journal.invitation, {
                  inscription: (contenu) => <Lien href="/compte/inscription">{contenu}</Lien>,
                  connexion: (contenu) => <Lien href="/compte/connexion?suite=/outils/import">{contenu}</Lien>,
                })}
              </p>
            ) : valeursJournal ? (
              <>
                <p className="outil__etiquette">{dessin === null ? t.journal.gardes : t.journal.gardesAvecDessin}</p>
                {avis === null ? null : <p className="callout">{t.journal.activite[avis]}</p>}
                {valeursManquantes ? <p className="callout">{t.journal.manquantes}</p> : null}
                {fichierAvecFrequence && Object.keys(frequences).length > 0 && accordSante ? (
                  <p className="outil__etiquette">
                    {remplir(t.journal.frequenceGardee, {
                      date: formaterJour(accordSante, langue),
                    })}{' '}
                    <Lien href="/mon-espace/confidentialite#sante-titre">{t.journal.gererAccord}</Lien>
                  </p>
                ) : null}
                {fichierAvecFrequence && !accordSante ? (
                  <p className="callout">
                    {texteRiche(t.journal.frequenceNonGardee, {
                      confidentialite: (contenu) => (
                        <Lien href="/mon-espace/confidentialite#sante-titre">{contenu}</Lien>
                      ),
                    })}
                  </p>
                ) : null}
                <FormulaireSortie
                  key={`${fichier.nom}-${fichier.points.length}-${String(choix)}`}
                  action={enregistrerImport}
                  valeurs={valeursJournal}
                  champsCaches={champsDuFichier(fichier, chiffres, frequences, dessin, fuseau)}
                  libelleBouton={t.journal.bouton}
                />
              </>
            ) : null}
          </section>
        </section>
      ) : null}
    </div>
  );
}
