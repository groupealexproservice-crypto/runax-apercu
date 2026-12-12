import { useId, useRef, useState } from 'preact/hooks';
import { formaterDuree } from '@/domain/allures';
import {
  detecterFormat,
  lireTrace,
  resumer,
  TAILLE_MAX_OCTETS,
  type Resume,
} from '@/domain/traces/analyse';
import { ErreurTrace, type FormatTrace } from '@/domain/traces/types';
import { dateLocale, estDateIso } from '@/domain/dates';
import { ajouterSortie } from '@/ilots/donnees';
import { nouvelIdentifiant } from '@/ilots/plan/stockage';

const exemples: { format: FormatTrace; fichier: string }[] = [
  { format: 'gpx', fichier: '/exemples/exemple-sortie.gpx' },
  { format: 'tcx', fichier: '/exemples/exemple-sortie.tcx' },
  { format: 'fit', fichier: '/exemples/exemple-sortie.fit' },
];

const km = (m: number) =>
  new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 2, minimumFractionDigits: 2 }).format(
    m / 1000,
  );
const metres = (m: number) =>
  new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 }).format(m);

interface Charge {
  nom: string;
  format: FormatTrace;
  exemple: boolean;
  resume: Resume;
}

function Profil({ resume }: { resume: Resume }) {
  const p = resume.profil;
  if (p.length < 2) return null;
  const alt = p.map((x) => x.altitudeM);
  const min = Math.min(...alt);
  const max = Math.max(...alt);
  const plage = Math.max(10, max - min);
  const L = 600;
  const H = 160;
  const x = (d: number) => (d / resume.distanceM) * L;
  const y = (a: number) => H - 8 - ((a - min) / plage) * (H - 24);
  const ligne = p
    .map(
      (pt, i) =>
        `${i === 0 ? 'M' : 'L'}${x(pt.distanceM).toFixed(1)} ${y(pt.altitudeM).toFixed(1)}`,
    )
    .join(' ');
  return (
    <figure class="profil">
      <svg
        viewBox={`0 0 ${L} ${H}`}
        role="img"
        aria-labelledby="profil-titre"
        preserveAspectRatio="none"
      >
        <title id="profil-titre">
          Profil d'altitude : de {metres(min)} m à {metres(max)} m sur {km(resume.distanceM)} km
        </title>
        <path d={`${ligne} L${L} ${H} L0 ${H} Z`} class="profil__aire" />
        <path d={ligne} class="profil__ligne" />
      </svg>
      <figcaption>
        Altitude de {metres(min)} m à {metres(max)} m
      </figcaption>
    </figure>
  );
}

function AjouterProgression({ charge, progression }: { charge: Charge; progression: string }) {
  const id = useId();
  const r = charge.resume;
  const dateTrace = r.debut !== null ? dateLocale(new Date(r.debut)) : null;
  const [date, setDate] = useState(dateTrace ?? dateLocale(new Date()));
  const [etat, setEtat] = useState<'attente' | 'ajoutee' | 'echec'>('attente');

  if (charge.exemple)
    return (
      <p class="aide">
        Un fichier d’exemple ne s’ajoute pas à votre progression : importez une de vos sorties.
      </p>
    );

  const ajouter = () => {
    if (!estDateIso(date)) return;
    const ok = ajouterSortie({
      id: nouvelIdentifiant(),
      date,
      distanceM: Math.round(r.distanceM),
      dureeS: r.dureeS !== null ? Math.round(r.dureeS) : null,
      denivelePositifM: r.denivelePositifM !== null ? Math.round(r.denivelePositifM) : null,
    });
    setEtat(ok ? 'ajoutee' : 'echec');
  };

  return (
    <div class="ajout-progression">
      <h3>Garder ce résumé ?</h3>
      <p class="aide">
        Seuls la date, la distance, la durée et le dénivelé positif sont gardés, sur cet appareil.
        Les coordonnées GPS ne sont jamais conservées.
      </p>
      {dateTrace === null && (
        <div class="champ">
          <label for={`${id}-date`}>Date de la sortie</label>
          <input
            id={`${id}-date`}
            type="date"
            value={date}
            onInput={(e) => setDate(e.currentTarget.value)}
          />
        </div>
      )}
      {etat === 'ajoutee' ? (
        <p role="status">
          Résumé ajouté. <a href={progression}>Voir ma progression</a>
        </p>
      ) : (
        <>
          <button type="button" class="bouton bouton--discret" onClick={ajouter}>
            Ajouter à ma progression
          </button>
          <p class="aide" role="status">
            {etat === 'echec' ? 'L’enregistrement sur cet appareil a échoué.' : ''}
          </p>
        </>
      )}
    </div>
  );
}

export default function ImportTrace({ progression }: { progression: string }) {
  const id = useId();
  const champ = useRef<HTMLInputElement>(null);
  const [charge, setCharge] = useState<Charge | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [enCours, setEnCours] = useState(false);
  const [survol, setSurvol] = useState(false);

  const analyser = async (nom: string, donnees: ArrayBuffer, exemple = false) => {
    setErreur(null);
    try {
      if (donnees.byteLength > TAILLE_MAX_OCTETS)
        throw new ErreurTrace('Fichier trop volumineux (25 Mo au plus).');
      const format = detecterFormat(nom, new Uint8Array(donnees.slice(0, 512)));
      if (!format)
        throw new ErreurTrace('Format non reconnu. Utilisez un fichier GPX, TCX ou FIT.');
      const resume = resumer(lireTrace(format, donnees));
      setCharge({ nom, format, exemple, resume });
    } catch (e) {
      setCharge(null);
      setErreur(e instanceof ErreurTrace ? e.message : 'Ce fichier n’a pas pu être lu.');
    } finally {
      setEnCours(false);
    }
  };

  const ouvrirFichier = async (fichier: File | undefined) => {
    if (!fichier) return;
    setEnCours(true);
    await analyser(fichier.name, await fichier.arrayBuffer());
  };

  const chargerExemple = async (url: string) => {
    setEnCours(true);
    try {
      const r = await fetch(url);
      await analyser(url.split('/').pop() ?? url, await r.arrayBuffer(), true);
    } catch {
      setEnCours(false);
      setErreur('L’exemple n’a pas pu être chargé.');
    }
  };

  const r = charge?.resume;

  return (
    <div class="outil-import">
      <div
        class={`depot${survol ? ' depot--survol' : ''}`}
        onDragOver={(e) => {
          e.preventDefault();
          setSurvol(true);
        }}
        onDragLeave={() => setSurvol(false)}
        onDrop={(e) => {
          e.preventDefault();
          setSurvol(false);
          void ouvrirFichier(e.dataTransfer?.files[0]);
        }}
      >
        <p class="depot__titre">Déposez un fichier GPX, TCX ou FIT</p>
        <p class="aide">Le fichier est lu sur votre appareil. Rien n’est envoyé ni conservé.</p>
        <button
          type="button"
          class="bouton bouton--principal"
          onClick={() => champ.current?.click()}
        >
          Choisir un fichier
        </button>
        <input
          ref={champ}
          id={`${id}-fichier`}
          hidden
          data-fichier-trace
          type="file"
          accept=".gpx,.tcx,.fit,application/gpx+xml,application/vnd.garmin.tcx+xml,application/octet-stream"
          onChange={(e) => {
            void ouvrirFichier(e.currentTarget.files?.[0]);
            e.currentTarget.value = '';
          }}
        />
      </div>

      <div class="exemples">
        <p>Pas de fichier sous la main ? Essayez un fichier d'exemple :</p>
        <ul role="list">
          {exemples.map((x) => (
            <li key={x.format}>
              <button
                type="button"
                class="bouton bouton--discret"
                onClick={() => void chargerExemple(x.fichier)}
              >
                Exemple {x.format.toUpperCase()}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div aria-live="polite" class="etat-import">
        {enCours && <p>Lecture du fichier…</p>}
        {erreur && (
          <p class="erreur" role="alert">
            {erreur}
          </p>
        )}
      </div>

      {r && charge && (
        <section class="resume" aria-labelledby={`${id}-resume`}>
          <div class="resume__tete">
            <h2 id={`${id}-resume`}>Résumé de la sortie</h2>
            {charge.exemple && <span class="etiquette-exemple">Exemple</span>}
          </div>
          <p class="aide">
            {charge.nom}, format {charge.format.toUpperCase()}, {r.points} points.
            {charge.exemple && ' Trace synthétique, elle ne représente la sortie de personne.'}
          </p>
          <dl class="mesures">
            <div>
              <dt>Distance</dt>
              <dd class="chiffres">
                {km(r.distanceM)} <span class="unite">km</span>
              </dd>
            </div>
            <div>
              <dt>Durée</dt>
              <dd class="chiffres">{r.dureeS !== null ? formaterDuree(r.dureeS) : '–'}</dd>
            </div>
            <div>
              <dt>Allure moyenne</dt>
              <dd class="chiffres">
                {r.allureMoyenneS !== null ? formaterDuree(r.allureMoyenneS) : '–'}{' '}
                <span class="unite">/km</span>
              </dd>
            </div>
            <div>
              <dt>Dénivelé positif</dt>
              <dd class="chiffres">
                {r.denivelePositifM !== null ? metres(r.denivelePositifM) : '–'}{' '}
                <span class="unite">m</span>
              </dd>
            </div>
            <div>
              <dt>Dénivelé négatif</dt>
              <dd class="chiffres">
                {r.deniveleNegatifM !== null ? metres(r.deniveleNegatifM) : '–'}{' '}
                <span class="unite">m</span>
              </dd>
            </div>
          </dl>

          <Profil resume={r} />

          {r.tranches.length > 0 && (
            <div class="tableau" tabIndex={0} role="region" aria-label="Découpage par kilomètre">
              <table>
                <caption>Découpage par kilomètre</caption>
                <thead>
                  <tr>
                    <th scope="col">Km</th>
                    <th scope="col">Durée</th>
                    <th scope="col">Allure</th>
                  </tr>
                </thead>
                <tbody>
                  {r.tranches.map((t) => (
                    <tr key={t.numero}>
                      <th scope="row">
                        {t.distanceM < 1000 ? `${t.numero} (${metres(t.distanceM)} m)` : t.numero}
                      </th>
                      <td class="chiffres">{formaterDuree(t.dureeS)}</td>
                      <td class="chiffres">{formaterDuree(t.allureS)} /km</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <AjouterProgression
            key={charge.nom + r.distanceM}
            charge={charge}
            progression={progression}
          />
        </section>
      )}
    </div>
  );
}
