'use client';

import { useId, useState } from 'react';
import { parserFit } from '@/lib/domain/fit';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { parserGpx, parserTcx, resumer, type ResumeSortie } from '@/lib/domain/traces';

interface Resultat {
  nom: string;
  resume: ResumeSortie | null;
  dureeSessionS: number | null;
  distanceSessionM: number | null;
  nbPoints: number;
}

const nf = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 2 });
const nf0 = new Intl.NumberFormat('fr-CA', { maximumFractionDigits: 0 });

function profilSvg(resume: ResumeSortie): { chemin: string; description: string } | null {
  const profil = resume.profil;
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
  const description = `Profil d'altitude sur ${nf.format(distanceMax / 1000)} km, entre ${nf0.format(min)} et ${nf0.format(max)} m, dénivelé positif ${nf0.format(resume.dPlusM)} m.`;
  return { chemin, description };
}

export function ImportSortie() {
  const idFichier = useId();
  const [resultat, setResultat] = useState<Resultat | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);
  const [lecture, setLecture] = useState(false);

  const charger = async (fichier: File | undefined) => {
    if (!fichier) return;
    setLecture(true);
    setErreur(null);
    setResultat(null);
    try {
      const nom = fichier.name.toLowerCase();
      if (nom.endsWith('.fit')) {
        const brut = await fichier.arrayBuffer();
        const { points, session } = parserFit(new Uint8Array(brut));
        const resume = points.length >= 2 ? resumer(points) : null;
        setResultat({
          nom: fichier.name,
          resume,
          dureeSessionS: session.dureeS ?? null,
          distanceSessionM: session.distanceM ?? null,
          nbPoints: points.length,
        });
      } else if (nom.endsWith('.gpx') || nom.endsWith('.tcx')) {
        const texte = await fichier.text();
        const points = nom.endsWith('.gpx') ? parserGpx(texte) : parserTcx(texte);
        if (points.length < 2) throw new Error('trop peu de points');
        setResultat({
          nom: fichier.name,
          resume: resumer(points),
          dureeSessionS: null,
          distanceSessionM: null,
          nbPoints: points.length,
        });
      } else {
        throw new Error('extension non prise en charge');
      }
    } catch {
      setErreur(
        "Ce fichier n'a pas pu être lu. Vérifiez qu'il s'agit d'un export GPX, TCX ou FIT, non chiffré, qui contient une trace avec au moins deux points.",
      );
    } finally {
      setLecture(false);
    }
  };

  const resume = resultat?.resume ?? null;
  const profil = resume ? profilSvg(resume) : null;

  return (
    <div className="outil">
      <div className="zone-import">
        <label htmlFor={idFichier}>
          <strong>Choisir un fichier GPX, TCX ou FIT</strong>
        </label>
        <input
          id={idFichier}
          type="file"
          accept=".gpx,.tcx,.fit,application/gpx+xml,application/vnd.garmin.tcx+xml,application/octet-stream"
          onChange={(e) => void charger(e.target.files?.[0])}
          disabled={lecture}
        />
        <p className="outil__etiquette">
          Le fichier est analysé dans votre navigateur. Il n&apos;est pas envoyé à RUNAX et rien n&apos;est conservé sur
          votre compte.
        </p>
      </div>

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

      {resultat ? (
        <section aria-labelledby={`${idFichier}-res`} className="outil">
          <h2 id={`${idFichier}-res`} style={{ fontSize: 'var(--fs-xl)', margin: 0 }}>
            Résumé de {resultat.nom}
          </h2>

          <ul className="resume-grille">
            <li>
              <strong>
                {resume
                  ? nf.format(resume.distanceM / 1000)
                  : resultat.distanceSessionM
                    ? nf.format(resultat.distanceSessionM / 1000)
                    : '—'}{' '}
                km
              </strong>
              <span>Distance</span>
            </li>
            <li>
              <strong>{formaterTemps(resume?.dureeS ?? resultat.dureeSessionS ?? Number.NaN)}</strong>
              <span>Durée</span>
            </li>
            <li>
              <strong>{resume?.allureSKm ? formaterAllure(resume.allureSKm).replace(' /km', '') : '—'}</strong>
              <span>Allure moyenne /km</span>
            </li>
            <li>
              <strong>{resume ? `+${nf0.format(resume.dPlusM)} m` : '—'}</strong>
              <span>Dénivelé positif</span>
            </li>
            <li>
              <strong>{resume ? `−${nf0.format(resume.dMoinsM)} m` : '—'}</strong>
              <span>Dénivelé négatif</span>
            </li>
            <li>
              <strong>{resume?.fcMoyenne ? `${nf0.format(resume.fcMoyenne)} bpm` : '—'}</strong>
              <span>Fréquence cardiaque moyenne</span>
            </li>
          </ul>

          {resultat.nbPoints === 0 ? (
            <p className="outil__etiquette">
              Ce fichier ne contient pas de trace GPS : seuls les totaux de la séance sont affichés.
            </p>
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

          {resume && resume.kilometres.length > 0 ? (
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
                  {resume.kilometres.map((k) => (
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
            Le résumé reflète l&apos;enregistrement GPS : un signal faible ou une pause mal enregistrée le modifient. Il
            ne remplace pas une mesure officielle.
          </p>
        </section>
      ) : null}
    </div>
  );
}
