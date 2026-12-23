import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { alertesFatigue, chargeSeance } from '@/lib/domain/charge';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import {
  acwrDe,
  ecartVolume,
  monotonieDe,
  repartitionIntensite,
  SEMAINES_SUIVI,
  semainesDe,
  tendanceCharge,
  volumeMetres,
  ZONES_NON_CALIBREES,
  type SemaineSuivie,
} from '@/lib/domain/fenetres';
import { ajouterJoursIso, dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { recordsDuJournal, recordsParDistance } from '@/lib/domain/records';
import { journalDe } from '@/lib/serveur/journal';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Performance',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const usager = await exigerUsager('/mon-espace/performance');
  const { periode: periodeBrute } = await searchParams;
  const periode =
    periodeBrute === 'jour' || periodeBrute === 'mois' || periodeBrute === 'annee' ? periodeBrute : 'semaine';
  const sorties = await journalDe(usager.id);
  const profil = await profilCoureurDe(usager.id);
  const aujourdhui = dateDuJour(new Date());
  const seances = sorties.map((sortie) => ({
    date: sortie.date,
    distanceM: sortie.distanceM,
    dureeS: sortie.dureeS,
    rpe: sortie.rpe,
  }));
  const semaines = semainesDe(seances, aujourdhui);
  const bandes = repartitionIntensite(seances, aujourdhui);
  const tendance = tendanceCharge(semaines);
  const volume = ecartVolume(profil?.volumeHebdoMin ?? null, seances, aujourdhui);
  const monotonie = monotonieDe(seances, aujourdhui);
  const acwr = acwrDe(seances, aujourdhui);
  const metres7 = volumeMetres(seances, aujourdhui, 7);
  const metres28 = volumeMetres(seances, aujourdhui, 28);
  const alertes = alertesFatigue(
    seances.map((seance) => ({ date: seance.date, rpe: seance.rpe, dureeS: seance.dureeS })),
    aujourdhui,
  );
  const maximum = Math.max(1, ...bandes.map((bande) => bande.seances));
  const horsFenetre = sorties.length > 0 && semaines.every((semaine) => semaine.seances === 0);
  const debutPeriode = semaines[0]?.debutExclus;
  const seulementFutures = horsFenetre && sorties.every((sortie) => sortie.date > aujourdhui);
  const seulementAnciennes =
    horsFenetre && debutPeriode !== undefined && sorties.every((sortie) => sortie.date <= debutPeriode);
  const records = recordsDuJournal(sorties);
  const recordsDistance = recordsParDistance(sorties);
  const sortiesDuJour = sorties.filter((sortie) => sortie.date === aujourdhui);
  const metresDuJour = sortiesDuJour.reduce((somme, sortie) => somme + sortie.distanceM, 0);
  const dureeDuJour = sortiesDuJour.reduce((somme, sortie) => somme + sortie.dureeS, 0);
  const parType = new Map<string, { seances: number; distanceM: number }>();
  for (const sortie of sorties) {
    const actuel = parType.get(sortie.typeLibelle) ?? { seances: 0, distanceM: 0 };
    actuel.seances += 1;
    actuel.distanceM += sortie.distanceM;
    parType.set(sortie.typeLibelle, actuel);
  }

  return (
    <>
      <PageHero
        kicker="Performance"
        title="Votre journal, lu par période"
        lead="Distance, durée et charge viennent des séances que vous avez enregistrées. Rien n’est estimé."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Performance' },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {sorties.length === 0 ? (
            <>
              <p>
                Aucune donnée pour l’instant. Volume, charge RPE et zones apparaîtront dès votre première séance
                enregistrée.
              </p>
              <p>Zones à calibrer avec votre coach</p>
              <p>Historique en cours (28 j requis)</p>
              <p>Aucun record saisi</p>
              <ul>
                {recordsDistance.map((record) => (
                  <li key={record.id}>{record.label} : aucune sortie sur cette distance</li>
                ))}
              </ul>
              <p>
                <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  Ajouter une sortie
                </Link>
              </p>
            </>
          ) : (
            <>
              <nav className="btn-row" aria-label="Période">
                <Link
                  className="btn btn--ghost"
                  href="/mon-espace/performance?periode=jour"
                  aria-current={periode === 'jour' ? 'page' : undefined}
                >
                  Jour
                </Link>
                <Link
                  className="btn btn--ghost"
                  href="/mon-espace/performance?periode=semaine"
                  aria-current={periode === 'semaine' ? 'page' : undefined}
                >
                  Semaine
                </Link>
                <Link
                  className="btn btn--ghost"
                  href="/mon-espace/performance?periode=mois"
                  aria-current={periode === 'mois' ? 'page' : undefined}
                >
                  Mois
                </Link>
                <Link
                  className="btn btn--ghost"
                  href="/mon-espace/performance?periode=annee"
                  aria-current={periode === 'annee' ? 'page' : undefined}
                >
                  Année
                </Link>
              </nav>
              {periode === 'jour' ? (
                <p>
                  Aujourd’hui : {sortiesDuJour.length} sortie{sortiesDuJour.length > 1 ? 's' : ''},{' '}
                  {formaterKm(metresDuJour)} km, {formaterEntier(Math.round(dureeDuJour / 60))} min. Ces totaux viennent
                  uniquement du journal.
                </p>
              ) : (
                <>
                  <h2>
                    {periode === 'semaine'
                      ? 'Kilomètres par jour'
                      : periode === 'mois'
                        ? 'Kilomètres par semaine'
                        : 'Kilomètres par mois'}
                  </h2>
                  <HistogrammeKm barres={barresKm(sorties, aujourdhui, periode)} />
                </>
              )}
              <JaugeCharge
                charge={seances
                  .filter((seance) => seance.date > ajouterJoursIso(aujourdhui, -7) && seance.date <= aujourdhui)
                  .reduce((somme, seance) => somme + (chargeSeance(seance.rpe, seance.dureeS) ?? 0), 0)}
                precedente={seances
                  .filter(
                    (seance) =>
                      seance.date > ajouterJoursIso(aujourdhui, -14) && seance.date <= ajouterJoursIso(aujourdhui, -7),
                  )
                  .reduce((somme, seance) => somme + (chargeSeance(seance.rpe, seance.dureeS) ?? 0), 0)}
              />
              <p className="small">
                Repères indicatifs d’entraînement — ne remplacent pas un avis médical. Votre coach valide tout
                ajustement.
              </p>
              {alertes.length > 0 ? (
                <div className="callout callout--warn" role="status">
                  <p>
                    <strong>Charge à surveiller</strong>
                  </p>
                  <ul>
                    {alertes.map((alerte) => (
                      <li key={alerte.code}>{alerte.message}</li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <p>{tendance.message}</p>
              <p>
                Distance sur 7 jours : {formaterKm(metres7)} km. Sur 28 jours : {formaterKm(metres28)} km.
              </p>
              <p>{monotonie.message}</p>
              {monotonie.ok && monotonie.monotonie !== null && monotonie.contrainte !== null ? (
                <p>
                  Monotonie : {monotonie.monotonie.toFixed(2)}. Contrainte : {Math.round(monotonie.contrainte)}.
                </p>
              ) : null}
              <p>{acwr.message}</p>
              {acwr.ok && acwr.valeur !== null ? <p>Rapport : {acwr.valeur.toFixed(2)}.</p> : null}
              <p>{ZONES_NON_CALIBREES}. Les zones ne sont pas calculées tant que les seuils ne sont pas posés.</p>
              <p>
                {volume.viseMin === null ? (
                  <>
                    Aucun volume hebdomadaire n’est déclaré.{' '}
                    <Link href="/mon-espace/onboarding">Remplir le profil de coureur</Link>
                  </>
                ) : (
                  <>
                    Volume déclaré : {formaterEntier(volume.viseMin)} min. Séances des 7 derniers jours :{' '}
                    {formaterEntier(volume.faitMin)} min
                    {volume.ecartMin === null
                      ? ''
                      : ` (${volume.ecartMin >= 0 ? '+' : ''}${formaterEntier(volume.ecartMin)} min)`}
                    .
                  </>
                )}
              </p>
              {horsFenetre ? (
                <p>
                  {seulementFutures
                    ? 'Des séances sont datées après aujourd’hui. Elles n’entrent pas encore dans les fenêtres affichées. Les totaux sont à zéro.'
                    : seulementAnciennes
                      ? `Vos séances sont plus anciennes que les ${SEMAINES_SUIVI} fenêtres affichées. Les totaux sont à zéro.`
                      : `Aucune séance n’entre dans les ${SEMAINES_SUIVI} fenêtres affichées. Les totaux sont à zéro.`}
                </p>
              ) : null}
              <h2>Kilomètres par fenêtre de 7 jours</h2>
              <Histogramme semaines={semaines} />
              <h2>Charge RPE</h2>
              <Courbe semaines={semaines} />
              <h2>Répartition par type</h2>
              <ul>
                {[...parType.entries()].map(([type, total]) => (
                  <li key={type}>
                    {type} · {total.seances} · {formaterKm(total.distanceM)} km
                  </li>
                ))}
              </ul>
              <h2>Records du journal</h2>
              {records.distance && records.duree ? (
                <ul>
                  <li>
                    Plus longue distance : {formaterKm(records.distance.distanceM)} km, {records.distance.titre}
                  </li>
                  <li>
                    Plus longue durée : {Math.round(records.duree.dureeS / 60)} min, {records.duree.titre}
                  </li>
                  <li>
                    {records.allure
                      ? `Allure la plus rapide, à partir de 1 km : ${records.allure.allure}, ${records.allure.titre}`
                      : 'Aucune sortie d’au moins 1 km pour une allure record.'}
                  </li>
                </ul>
              ) : (
                <p>Aucun record : le journal est vide.</p>
              )}
              <h2>Records par distance</h2>
              <ul>
                {recordsDistance.map((record) => (
                  <li key={record.id}>
                    {record.label} :{' '}
                    {record.sortie
                      ? `${record.sortie.allure}, ${record.sortie.titre}`
                      : 'aucune sortie entre la distance et 2 % de plus'}
                  </li>
                ))}
              </ul>
              <div className="table-scroll">
                <table className="table-charge">
                  <caption>
                    Chaque ligne est une fenêtre de 7 jours. La charge est l’effort ressenti multiplié par les minutes.
                    Les séances sans effort restent dans la distance, pas dans la charge.
                  </caption>
                  <thead>
                    <tr>
                      <th scope="col">Fin de fenêtre</th>
                      <th scope="col">Séances</th>
                      <th scope="col">Distance</th>
                      <th scope="col">Durée</th>
                      <th scope="col">Charge</th>
                      <th scope="col">Sans effort</th>
                    </tr>
                  </thead>
                  <tbody>
                    {semaines.map((semaine) => (
                      <tr key={semaine.fin}>
                        <th scope="row">{formaterDateLongue(semaine.fin)}</th>
                        <td>{semaine.seances}</td>
                        <td>{formaterKm(semaine.distanceM)} km</td>
                        <td>{formaterEntier(Math.round(semaine.dureeS / 60))} min</td>
                        <td>{formaterEntier(semaine.charge)}</td>
                        <td>{semaine.sansRpe}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h2 className="h1-page" style={{ marginTop: 'var(--sp-7)', fontSize: 'var(--display-sm)' }}>
                Intensité sur la période
              </h2>
              <div className="bandes-intensite" style={{ marginTop: 'var(--sp-5)' }}>
                {bandes.map((bande) => (
                  <div className="bande-intensite" key={bande.id}>
                    <span>{bande.libelle}</span>
                    <span className="bande-intensite__piste">
                      <span
                        className="bande-intensite__plein"
                        style={{ width: `${Math.round((bande.seances / maximum) * 100)}%` }}
                      />
                    </span>
                    <span>
                      {bande.seances} · {formaterKm(bande.distanceM)} km
                    </span>
                  </div>
                ))}
              </div>
              <div className="btn-row" style={{ marginTop: 'var(--sp-6)' }}>
                <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  Ajouter une sortie
                </Link>
                <Link className="btn btn--ghost" href="/mon-espace/sorties">
                  Ouvrir le journal
                </Link>
                <Link className="btn btn--ghost" href="/mon-espace/sorties/direct">
                  Chronomètre et suivi
                </Link>
              </div>
            </>
          )}
        </div>
      </section>
    </>
  );
}

function barresKm(
  sorties: { date: string; distanceM: number }[],
  aujourdhui: string,
  periode: 'semaine' | 'mois' | 'annee' | 'jour',
): { cle: string; km: number }[] {
  if (periode === 'semaine') {
    return Array.from({ length: 7 }, (_, index) => {
      const date = ajouterJoursIso(aujourdhui, index - 6);
      const metres = sorties
        .filter((sortie) => sortie.date === date)
        .reduce((somme, sortie) => somme + sortie.distanceM, 0);
      return { cle: date.slice(5), km: metres / 1000 };
    });
  }
  if (periode === 'mois') {
    return Array.from({ length: 4 }, (_, index) => {
      const fin = ajouterJoursIso(aujourdhui, -7 * (3 - index));
      const debut = ajouterJoursIso(fin, -7);
      const metres = sorties
        .filter((sortie) => sortie.date > debut && sortie.date <= fin)
        .reduce((somme, sortie) => somme + sortie.distanceM, 0);
      return { cle: fin.slice(5), km: metres / 1000 };
    });
  }
  return Array.from({ length: 12 }, (_, index) => {
    const [annee, mois] = aujourdhui.split('-').map(Number);
    const total = (annee ?? 2026) * 12 + ((mois ?? 1) - 1) - (11 - index);
    const prefixe = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
    const metres = sorties
      .filter((sortie) => sortie.date.startsWith(prefixe) && sortie.date <= aujourdhui)
      .reduce((somme, sortie) => somme + sortie.distanceM, 0);
    return { cle: prefixe.slice(2), km: metres / 1000 };
  });
}

function HistogrammeKm({ barres }: { barres: { cle: string; km: number }[] }) {
  const largeur = 720;
  const hauteur = 220;
  const marge = 28;
  const maximum = Math.max(1, ...barres.map((barre) => barre.km));
  const largeurBarre = (largeur - marge * 2) / Math.max(barres.length, 1) - 8;
  return (
    <svg
      className="histo"
      viewBox={`0 0 ${largeur} ${hauteur}`}
      width={largeur}
      height={hauteur}
      role="img"
      aria-label={`Histogramme des kilomètres. Maximum ${maximum.toFixed(1)} km.`}
    >
      {barres.map((barre, index) => {
        const hauteurBarre = barre.km <= 0 ? 0 : Math.max(2, (barre.km / maximum) * (hauteur - marge * 2));
        const x = marge + index * ((largeur - marge * 2) / barres.length);
        const y = hauteur - marge - hauteurBarre;
        return (
          <g key={barre.cle}>
            <rect x={x} y={y} width={Math.max(largeurBarre, 4)} height={hauteurBarre} />
            <text x={x} y={hauteur - 8}>
              {barre.cle}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

function JaugeCharge({ charge, precedente }: { charge: number; precedente: number }) {
  const plafond = Math.max(charge, precedente, 1);
  return (
    <div>
      <p>
        Charge des 7 derniers jours : {charge}. Semaine précédente : {precedente}.
      </p>
      <div className="volume-piste" role="img" aria-label={`Charge ${charge} sur ${plafond}`}>
        <span style={{ width: `${Math.round((charge / plafond) * 100)}%` }} />
      </div>
    </div>
  );
}

function Histogramme({ semaines }: { semaines: SemaineSuivie[] }) {
  const largeur = 720;
  const hauteur = 220;
  const marge = 28;
  const maximum = Math.max(1, ...semaines.map((semaine) => semaine.distanceM));
  const largeurBarre = (largeur - marge * 2) / Math.max(semaines.length, 1) - 8;
  return (
    <svg
      className="histo"
      viewBox={`0 0 ${largeur} ${hauteur}`}
      role="img"
      aria-label="Histogramme des kilomètres par fenêtre de sept jours"
    >
      {semaines.map((semaine, index) => {
        const hauteurBarre = (semaine.distanceM / maximum) * (hauteur - marge * 2);
        const x = marge + index * ((largeur - marge * 2) / semaines.length);
        const y = hauteur - marge - hauteurBarre;
        return <rect key={semaine.fin} x={x} y={y} width={Math.max(largeurBarre, 4)} height={hauteurBarre} />;
      })}
    </svg>
  );
}

function Courbe({ semaines }: { semaines: SemaineSuivie[] }) {
  const largeur = 720;
  const hauteur = 220;
  const marge = 28;
  const maximum = Math.max(1, ...semaines.map((semaine) => semaine.charge));
  const pas = semaines.length <= 1 ? 0 : (largeur - marge * 2) / (semaines.length - 1);
  const points = semaines.map((semaine, index) => {
    const x = marge + index * pas;
    const y = hauteur - marge - (semaine.charge / maximum) * (hauteur - marge * 2);
    return { x, y, fin: semaine.fin };
  });
  return (
    <svg
      className="courbe-charge"
      viewBox={`0 0 ${largeur} ${hauteur}`}
      role="img"
      aria-label="Courbe de la charge sur les huit fenêtres de sept jours"
    >
      <polyline points={points.map((point) => `${point.x},${point.y}`).join(' ')} />
      {points.map((point) => (
        <circle key={point.fin} cx={point.x} cy={point.y} r="3.5" fill="var(--accent)" />
      ))}
    </svg>
  );
}
