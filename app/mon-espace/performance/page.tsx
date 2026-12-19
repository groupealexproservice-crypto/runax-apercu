import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { alertesFatigue } from '@/lib/domain/charge';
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
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { journalDe } from '@/lib/serveur/journal';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Performance',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/performance');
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

  return (
    <>
      <PageHero
        kicker="Performance"
        title="Huit semaines, lues dans votre journal"
        lead="Distance, durée et charge viennent des séances que vous avez enregistrées. Rien n’est estimé."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Performance' },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          {sorties.length === 0 ? (
            <>
              <p>Aucune séance dans le journal. La courbe apparaîtra après la première sortie enregistrée.</p>
              <p>
                <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  Ajouter une sortie
                </Link>
              </p>
            </>
          ) : (
            <>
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
              <Courbe semaines={semaines} />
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
              </div>
            </>
          )}
        </div>
      </section>
    </>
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
        <circle key={point.fin} cx={point.x} cy={point.y} r="3.5" fill="#ff6038" />
      ))}
    </svg>
  );
}
