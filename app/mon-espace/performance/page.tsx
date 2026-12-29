import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { alertesFatigue, chargeCumulee, type ChargeCumulee } from '@/lib/domain/charge';
import { libelleChargeEtat } from '@/lib/science';
import { metresCourus, uneFois } from '@/lib/domain/comptage';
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
  type SeanceSuivie,
  type SemaineSuivie,
} from '@/lib/domain/fenetres';
import { libelleType } from '@/lib/domain/sorties';
import { formaterTemps } from '@/lib/domain/temps';
import { ajouterJoursIso, formaterDateLongue, premierDuMois } from '@/lib/domain/validation';
import { recordsDuJournal, recordsParDistance } from '@/lib/domain/records';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { textesZones } from '@/lib/i18n/textes/zones';
import { EtatVide } from '@/components/espace/EtatVide';
import { AtelierLab } from '@/components/performance/AtelierLab';
import { coachingDeAthlete } from '@/lib/serveur/coaching';
import { lireVuePerformanceDe } from '@/lib/serveur/performance-lab';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

type Textes = (typeof textesPerformance)['fr'];

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesPerformance[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

/** Nombre décimal dans la langue de la page : « 1,25 », « 1.25 ». */
function decimal(valeur: number, langue: Locale): string {
  return new Intl.NumberFormat(intlLocale[langue], { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(
    valeur,
  );
}

export default async function Page({ searchParams }: { searchParams: Promise<{ periode?: string }> }) {
  const usager = await exigerUsager('/mon-espace/performance');
  const langue = await langueDeLaRequete();
  const t = textesPerformance[langue];
  const km = (metres: number) => formaterKm(metres, langue);
  const entier = (valeur: number) => formaterEntier(valeur, langue);
  const { periode: periodeBrute } = await searchParams;
  const periode =
    periodeBrute === 'jour' || periodeBrute === 'mois' || periodeBrute === 'annee' ? periodeBrute : 'semaine';
  const { sorties, lab, moteurs, atelier, aujourdhui } = await lireVuePerformanceDe(usager.id);
  const { actifs } = await coachingDeAthlete(usager.id);
  const profil = await profilCoureurDe(usager.id);
  const semaines = semainesDe(sorties, aujourdhui);
  const bandes = repartitionIntensite(sorties, aujourdhui);
  const tendance = tendanceCharge(semaines);
  const semaineRecente = semaines.at(-1);
  const semaineAvant = semaines.at(-2);
  const cleTendance =
    tendance.code === 'insuffisant' &&
    semaineRecente?.chargeEtat === 'complete' &&
    semaineRecente.charge !== null &&
    semaineRecente.charge > 0 &&
    (semaineAvant?.chargeEtat === 'vide' || semaineAvant?.chargeEtat === 'indisponible')
      ? 'insuffisant-avant'
      : tendance.code;
  const volume = ecartVolume(profil?.volumeHebdoMin ?? null, sorties, aujourdhui);
  const monotonie = monotonieDe(sorties, aujourdhui);
  const acwr = acwrDe(sorties, aujourdhui);
  const metres7 = volumeMetres(sorties, aujourdhui, 7);
  const metres28 = volumeMetres(sorties, aujourdhui, 28);
  const alertes = alertesFatigue(sorties, aujourdhui);
  const maximum = Math.max(1, ...bandes.map((bande) => bande.seances));
  const horsFenetre = sorties.length > 0 && semaines.every((semaine) => semaine.seances === 0);
  const debutPeriode = semaines[0]?.debutExclus;
  const seulementFutures = horsFenetre && sorties.every((sortie) => sortie.date > aujourdhui);
  const seulementAnciennes =
    horsFenetre && debutPeriode !== undefined && sorties.every((sortie) => sortie.date <= debutPeriode);
  const records = recordsDuJournal(sorties);
  const recordsDistance = recordsParDistance(sorties, langue);
  const comptees = uneFois(sorties);
  const sortiesDuJour = comptees.filter((sortie) => sortie.date === aujourdhui);
  const metresDuJour = metresCourus(sortiesDuJour);
  const dureeDuJour = sortiesDuJour.reduce((somme, sortie) => somme + sortie.dureeS, 0);
  const parType = new Map<string, { seances: number; distanceM: number }>();
  for (const sortie of comptees) {
    const actuel = parType.get(sortie.type) ?? { seances: 0, distanceM: 0 };
    actuel.seances += 1;
    actuel.distanceM += metresCourus([sortie]);
    parType.set(sortie.type, actuel);
  }
  const chargeSur = (debutExclus: string, fin: string) =>
    chargeCumulee(comptees.filter((seance) => seance.date > debutExclus && seance.date <= fin));
  const ecart =
    volume.ecartMin === null ? '' : ` (${volume.ecartMin >= 0 ? '+' : '−'}${entier(Math.abs(volume.ecartMin))} min)`;

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {sorties.length === 0 ? (
            <>
              <EtatVide espace="analyse" texte={t.vide}>
                <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  {t.ajouterSortie}
                </Lien>
              </EtatVide>
              <div className="grid grid--3">
                <article className="card">
                  <h2 className="carte-titre">{t.chargeRpe}</h2>
                  <p>{t.historiqueEnCours}</p>
                </article>
                <article className="card">
                  <h2 className="carte-titre">{textesZones[langue].metaTitre}</h2>
                  <p>{t.zonesACalibrer}</p>
                </article>
                <article className="card">
                  <h2 className="carte-titre">{t.recordsDistance}</h2>
                  <p>{t.aucunRecordSaisi}</p>
                  <ul className="small">
                    {recordsDistance.map((record) => (
                      <li key={record.id}>{remplir(t.aucuneSortieDistance, { distance: record.label })}</li>
                    ))}
                  </ul>
                </article>
              </div>
            </>
          ) : (
            <>
              <nav className="btn-row choix-court" aria-label={t.periode}>
                {(['jour', 'semaine', 'mois', 'annee'] as const).map((cle) => (
                  <Lien
                    key={cle}
                    className="btn btn--ghost"
                    href={`/mon-espace/performance?periode=${cle}`}
                    aria-current={periode === cle ? 'page' : undefined}
                  >
                    {t.periodes[cle]}
                  </Lien>
                ))}
              </nav>
              {periode === 'jour' ? (
                <p>
                  {remplir(accorder(t.aujourdhui, sortiesDuJour.length, langue), {
                    km: km(metresDuJour),
                    min: entier(Math.round(dureeDuJour / 60)),
                  })}
                </p>
              ) : (
                <>
                  <h2>{periode === 'semaine' ? t.kmParJour : periode === 'mois' ? t.kmParSemaine : t.kmParMois}</h2>
                  <HistogrammeKm barres={barresKm(sorties, aujourdhui, periode, langue)} t={t} langue={langue} />
                </>
              )}
              <JaugeCharge
                charge={chargeSur(ajouterJoursIso(aujourdhui, -7), aujourdhui)}
                precedente={chargeSur(ajouterJoursIso(aujourdhui, -14), ajouterJoursIso(aujourdhui, -7))}
                t={t}
                langue={langue}
              />
              <p className="small">{t.reperes}</p>
              {alertes.length > 0 ? (
                <div className="callout callout--warn" role="status">
                  <p>
                    <strong>{t.chargeASurveiller}</strong>
                  </p>
                  <ul>
                    {alertes.map((alerte) => (
                      <li key={alerte.code}>
                        {remplir(t.alertes[alerte.code], {
                          seances: alerte.valeurs.seances ?? 0,
                          rpe: alerte.valeurs.rpe ?? 0,
                          recente: entier(alerte.valeurs.recente ?? 0),
                          precedente: entier(alerte.valeurs.precedente ?? 0),
                        })}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              <p>{t.tendance[cleTendance]}</p>
              <p>{remplir(t.distances, { km7: km(metres7), km28: km(metres28) })}</p>
              <p>{t.monotonie[monotonie.code]}</p>
              {monotonie.ok && monotonie.monotonie !== null && monotonie.contrainte !== null ? (
                <p>
                  {remplir(t.monotonieValeurs, {
                    monotonie: decimal(monotonie.monotonie, langue),
                    contrainte: entier(Math.round(monotonie.contrainte)),
                  })}
                </p>
              ) : null}
              <p>{t.acwr[acwr.code]}</p>
              {acwr.ok && acwr.valeur !== null ? (
                <p>{remplir(t.acwrValeur, { valeur: decimal(acwr.valeur, langue) })}</p>
              ) : null}
              <p>{t.zones}</p>
              <p>
                {volume.viseMin === null ? (
                  <>
                    {t.volumeAucun} <Lien href="/mon-espace/onboarding">{t.remplirProfil}</Lien>
                  </>
                ) : (
                  remplir(t.volumeDeclare, { vise: entier(volume.viseMin), fait: entier(volume.faitMin), ecart })
                )}
              </p>
              {horsFenetre ? (
                <p>
                  {remplir(
                    seulementFutures
                      ? t.horsFenetre.futures
                      : seulementAnciennes
                        ? t.horsFenetre.anciennes
                        : t.horsFenetre.aucune,
                    { n: SEMAINES_SUIVI },
                  )}
                </p>
              ) : null}
              <h2>{t.kmParFenetre}</h2>
              <Histogramme semaines={semaines} t={t} langue={langue} />
              <h2>{t.chargeRpe}</h2>
              <Courbe semaines={semaines} t={t} langue={langue} />
              <h2>{t.repartitionType}</h2>
              <ul>
                {[...parType.entries()].map(([type, total]) => (
                  <li key={type}>
                    {remplir(accorder(t.ligneType, total.seances, langue), {
                      type: libelleType(type, langue),
                      km: km(total.distanceM),
                    })}
                  </li>
                ))}
              </ul>
              <h2>{t.recordsJournal}</h2>
              {records.distance && records.duree ? (
                <ul>
                  <li>
                    {remplir(t.plusLongueDistance, {
                      km: km(records.distance.distanceM),
                      titre: records.distance.titre,
                    })}
                  </li>
                  <li>
                    {remplir(t.plusLongueDuree, {
                      temps: formaterTemps(records.duree.dureeS),
                      titre: records.duree.titre,
                    })}
                  </li>
                  <li>
                    {records.allure
                      ? remplir(t.allureRapide, {
                          allure: surSaLigne(records.allure.allure),
                          titre: records.allure.titre,
                        })
                      : t.aucuneAllure}
                  </li>
                </ul>
              ) : (
                <p>{t.journalVide}</p>
              )}
              <h2>{t.recordsDistance}</h2>
              <ul>
                {recordsDistance.map((record) => (
                  <li key={record.id}>
                    {record.sortie
                      ? remplir(t.recordDistance, {
                          distance: record.label,
                          temps: formaterTemps(record.sortie.dureeS),
                          allure: surSaLigne(record.sortie.allure),
                          titre: record.sortie.titre,
                        })
                      : remplir(t.recordAbsent, { distance: record.label })}
                  </li>
                ))}
              </ul>
              <h2 id="tableau-titre">{t.tableauLibelle}</h2>
              <p className="small">{t.tableauLegende}</p>
              {/* Région atteignable au clavier : un tableau plus large que l'écran se fait défiler avec les flèches. */}
              <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="tableau-titre">
                <table className="table table--dates" aria-labelledby="tableau-titre">
                  <thead>
                    <tr>
                      <th scope="col">{t.colonnes.fin}</th>
                      <th scope="col">{t.colonnes.seances}</th>
                      <th scope="col">{t.colonnes.distance}</th>
                      <th scope="col">{t.colonnes.duree}</th>
                      <th scope="col">{t.colonnes.charge}</th>
                      <th scope="col">{t.colonnes.sansEffort}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {semaines.map((semaine) => (
                      <tr key={semaine.fin}>
                        <th scope="row">{formaterDateLongue(semaine.fin, langue)}</th>
                        <td>{entier(semaine.seances)}</td>
                        <td>{km(semaine.distanceM)} km</td>
                        <td>{entier(Math.round(semaine.dureeS / 60))} min</td>
                        <td>{libelleChargeEtat(semaine.charge, semaine.chargeEtat, langue)}</td>
                        <td>{entier(semaine.sansRpe)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <h2>{t.intensite}</h2>
              <div className="bandes-intensite">
                {bandes.map((bande) => (
                  <div className="bande-intensite" key={bande.id}>
                    <span>{t.bandes[bande.id]}</span>
                    <span className="bande-intensite__piste" aria-hidden="true">
                      <span
                        className="bande-intensite__plein"
                        style={{ width: `${Math.round((bande.seances / maximum) * 100)}%` }}
                      />
                    </span>
                    <span>{remplir(accorder(t.ligneBande, bande.seances, langue), { km: km(bande.distanceM) })}</span>
                  </div>
                ))}
              </div>
              <div className="btn-row" style={{ marginTop: 'var(--sp-6)' }}>
                <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  {t.ajouterSortie}
                </Lien>
                <Lien className="btn btn--ghost" href="/mon-espace/sorties">
                  {t.ouvrirJournal}
                </Lien>
                <Lien className="btn btn--ghost" href="/mon-espace/recap">
                  {t.ouvrirRecaps}
                </Lien>
                <Lien className="btn btn--ghost" href="/mon-espace/sorties/direct">
                  {t.chronometre}
                </Lien>
              </div>
            </>
          )}
          <h2>{t.labTitre}</h2>
          <p>{t.labLead}</p>
          <p>
            {lab.semaine.precedentMetres === null
              ? remplir(t.labSemaineSansPrecedent, { km: km(lab.semaine.metres) })
              : remplir(t.labSemaine, { km: km(lab.semaine.metres), precedent: km(lab.semaine.precedentMetres) })}
          </p>
          <h3>{t.labSeances}</h3>
          {lab.seances.length === 0 ? (
            <p>{t.labAucuneSeance}</p>
          ) : (
            <ul>
              {lab.seances.map((seance) => (
                <li key={seance.id}>
                  {remplir(t.labSeance, {
                    date: formaterDateLongue(seance.date, langue),
                    km: km(seance.metres),
                    temps: formaterTemps(seance.dureeS),
                  })}
                  {seance.prevuS === null ? null : ` · ${remplir(t.labPrevu, { temps: formaterTemps(seance.prevuS) })}`}
                </li>
              ))}
            </ul>
          )}
          <p>{lab.avisCoach ? remplir(t.labAvis, { texte: lab.avisCoach.texte }) : t.labAucunAvis}</p>
          <p>
            {moteurs.prediction.estimeS === null ||
            moteurs.prediction.basS === null ||
            moteurs.prediction.hautS === null
              ? t.labPredictionAbsente
              : remplir(t.labPrediction, {
                  temps: formaterTemps(moteurs.prediction.estimeS),
                  bas: formaterTemps(moteurs.prediction.basS),
                  haut: formaterTemps(moteurs.prediction.hautS),
                })}
          </p>
          <h3>{t.labSignaux}</h3>
          {moteurs.signaux.length === 0 ? (
            <p>{t.labAucunSignal}</p>
          ) : (
            <ul>
              {moteurs.signaux.map((signal) => (
                <li key={signal.code}>{t.labSignal[signal.code]}</li>
              ))}
            </ul>
          )}
          <h3>{t.labMethodes}</h3>
          <ul>
            {moteurs.methodes.map((methode) => (
              <li key={methode.id}>{t.labMethode[methode.id as keyof typeof t.labMethode]}</li>
            ))}
          </ul>
          <AtelierLab
            aujourdhui={aujourdhui}
            prevus={atelier.prevus}
            course={atelier.course}
            tests={atelier.tests}
            selection={atelier.selection}
            sorties={comptees
              .filter((sortie) => sortie.origine !== 'strava')
              .map((sortie) => ({
                id: sortie.id,
                date: sortie.date,
                titre: sortie.titre,
                distanceM: sortie.distanceM,
              }))}
            suiviId={actifs[0]?.id ?? null}
          />
          <p>
            <Lien href="/mon-espace/zones">{textesZones[langue].lien}</Lien>
          </p>
          <p>
            <Lien href="/mon-espace/performance/strategie">{textesStrategie[langue].lien}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}

/** « 23 déc. », « Dec 23 » ; « déc. 26 », « Dec 26 » pour un mois. */
function jourCourt(date: string, langue: Locale): string {
  const format = new Intl.DateTimeFormat(intlLocale[langue], { day: 'numeric', month: 'short', timeZone: 'UTC' });
  return premierDuMois(format.format(new Date(`${date}T00:00:00Z`)), langue);
}

/** Une allure « 4:49 /km » ne se coupe pas en fin de ligne. */
const surSaLigne = (allure: string) => allure.replaceAll(' ', '\u00a0');

function moisCourt(prefixe: string, langue: Locale): string {
  return new Intl.DateTimeFormat(intlLocale[langue], { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(
    new Date(`${prefixe}-01T00:00:00Z`),
  );
}

function barresKm(
  sorties: SeanceSuivie[],
  aujourdhui: string,
  periode: 'semaine' | 'mois' | 'annee',
  langue: Locale,
): { cle: string; km: number }[] {
  if (periode === 'semaine') {
    return Array.from({ length: 7 }, (_, index) => {
      const date = ajouterJoursIso(aujourdhui, index - 6);
      const metres = metresCourus(sorties.filter((sortie) => sortie.date === date));
      return { cle: jourCourt(date, langue), km: metres / 1000 };
    });
  }
  if (periode === 'mois') {
    return Array.from({ length: 4 }, (_, index) => {
      const fin = ajouterJoursIso(aujourdhui, -7 * (3 - index));
      const debut = ajouterJoursIso(fin, -7);
      const metres = metresCourus(sorties.filter((sortie) => sortie.date > debut && sortie.date <= fin));
      return { cle: jourCourt(fin, langue), km: metres / 1000 };
    });
  }
  return Array.from({ length: 12 }, (_, index) => {
    const [annee, mois] = aujourdhui.split('-').map(Number);
    const total = (annee ?? 2026) * 12 + ((mois ?? 1) - 1) - (11 - index);
    const prefixe = `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
    const metres = metresCourus(
      sorties.filter((sortie) => sortie.date.startsWith(prefixe) && sortie.date <= aujourdhui),
    );
    return { cle: moisCourt(prefixe, langue), km: metres / 1000 };
  });
}

/** Équivalent texte d'un graphique, replié : chaque valeur se lit sans voir le dessin. */
function DonneesDuGraphique({ t, lignes }: { t: Textes; lignes: string[] }) {
  return (
    <details>
      <summary>{t.donneesGraphique}</summary>
      <ul>
        {lignes.map((ligne, index) => (
          <li key={`${index}-${ligne}`}>{ligne}</li>
        ))}
      </ul>
    </details>
  );
}

/**
 * Libellés sous un graphique. Au téléphone, le dessin rétrécit : ils s'écrivent plus grands, et un sur deux dès
 * sept libellés (app/styles/produit.css), pour que « 12 déc. » et « 19 déc. » ne se chevauchent pas.
 */
function Axe({ libelles, y }: { libelles: { x: number; texte: string; ancre?: 'middle' | 'end' }[]; y: number }) {
  return (
    <g className={libelles.length >= 7 ? 'axe axe--dense' : 'axe'}>
      {libelles.map(({ x, texte, ancre }) => (
        <text key={x} x={x} y={y} textAnchor={ancre}>
          {texte}
        </text>
      ))}
    </g>
  );
}

function HistogrammeKm({ barres, t, langue }: { barres: { cle: string; km: number }[]; t: Textes; langue: Locale }) {
  const largeur = 720;
  const hauteur = 220;
  const marge = 28;
  const maximum = Math.max(1, ...barres.map((barre) => barre.km));
  const largeurBarre = (largeur - marge * 2) / Math.max(barres.length, 1) - 8;
  const abscisse = (index: number) => marge + index * ((largeur - marge * 2) / barres.length);
  return (
    <>
      <svg
        className="histo"
        viewBox={`0 0 ${largeur} ${hauteur}`}
        width={largeur}
        height={hauteur}
        role="img"
        aria-label={remplir(t.histogrammeAria, { max: formaterKm(maximum * 1000, langue) })}
      >
        {barres.map((barre, index) => {
          const hauteurBarre = barre.km <= 0 ? 0 : Math.max(2, (barre.km / maximum) * (hauteur - marge * 2));
          const y = hauteur - marge - hauteurBarre;
          return (
            <rect key={barre.cle} x={abscisse(index)} y={y} width={Math.max(largeurBarre, 4)} height={hauteurBarre} />
          );
        })}
        <Axe libelles={barres.map((barre, index) => ({ x: abscisse(index), texte: barre.cle }))} y={hauteur - 8} />
      </svg>
      <DonneesDuGraphique
        t={t}
        lignes={barres.map((barre) =>
          remplir(t.barreTexte, { cle: barre.cle, km: formaterKm(barre.km * 1000, langue) }),
        )}
      />
    </>
  );
}

function JaugeCharge({
  charge,
  precedente,
  t,
  langue,
}: {
  charge: ChargeCumulee;
  precedente: ChargeCumulee;
  t: Textes;
  langue: Locale;
}) {
  const complete = charge.etat === 'complete' && precedente.etat === 'complete';
  const valeur = charge.valeur;
  const avant = precedente.valeur;
  const entier = (n: number) => formaterEntier(n, langue);
  return (
    <div className="pile">
      <p data-testid="charge-semaine" data-etat={charge.etat}>
        {remplir(t.chargeJauge, {
          charge: libelleChargeEtat(valeur, charge.etat, langue),
          precedente: libelleChargeEtat(avant, precedente.etat, langue),
        })}
      </p>
      {complete && valeur !== null && avant !== null ? (
        <div
          className="volume-piste"
          role="img"
          aria-label={remplir(t.chargeJaugeAria, {
            charge: entier(valeur),
            plafond: entier(Math.max(valeur, avant, 1)),
          })}
        >
          <span style={{ width: `${Math.round((valeur / Math.max(valeur, avant, 1)) * 100)}%` }} />
        </div>
      ) : null}
    </div>
  );
}

function Histogramme({ semaines, t, langue }: { semaines: SemaineSuivie[]; t: Textes; langue: Locale }) {
  const largeur = 720;
  const hauteur = 220;
  const marge = 28;
  const maximum = Math.max(1, ...semaines.map((semaine) => semaine.distanceM));
  const largeurBarre = (largeur - marge * 2) / Math.max(semaines.length, 1) - 8;
  const abscisse = (index: number) => marge + index * ((largeur - marge * 2) / semaines.length);
  return (
    <>
      <svg
        className="histo"
        viewBox={`0 0 ${largeur} ${hauteur}`}
        role="img"
        aria-label={remplir(t.kmParFenetreAria, { max: formaterKm(maximum, langue) })}
      >
        {semaines.map((semaine, index) => {
          const hauteurBarre = (semaine.distanceM / maximum) * (hauteur - marge * 2);
          const y = hauteur - marge - hauteurBarre;
          return (
            <rect key={semaine.fin} x={abscisse(index)} y={y} width={Math.max(largeurBarre, 4)} height={hauteurBarre} />
          );
        })}
        <Axe
          libelles={semaines.map((semaine, index) => ({ x: abscisse(index), texte: jourCourt(semaine.fin, langue) }))}
          y={hauteur - 8}
        />
      </svg>
      <DonneesDuGraphique
        t={t}
        lignes={semaines.map((semaine) =>
          remplir(t.barreTexte, {
            cle: formaterDateLongue(semaine.fin, langue),
            km: formaterKm(semaine.distanceM, langue),
          }),
        )}
      />
    </>
  );
}

function Courbe({ semaines, t, langue }: { semaines: SemaineSuivie[]; t: Textes; langue: Locale }) {
  const largeur = 720;
  const hauteur = 220;
  const marge = 28;
  const charges = semaines.flatMap((semaine) =>
    semaine.chargeEtat === 'complete' && semaine.charge !== null ? [semaine.charge] : [],
  );
  const maximum = Math.max(1, ...charges);
  const pas = semaines.length <= 1 ? 0 : (largeur - marge * 2) / (semaines.length - 1);
  const points = semaines.map((semaine, index) => {
    const x = marge + index * pas;
    const y =
      semaine.chargeEtat === 'complete' && semaine.charge !== null
        ? hauteur - marge - (semaine.charge / maximum) * (hauteur - marge * 2)
        : null;
    return { x, y, fin: semaine.fin };
  });
  return (
    <>
      {points.every((point) => point.y === null) ? (
        <p className="callout">{t.chargeRpeVide}</p>
      ) : (
        <svg className="courbe-charge" viewBox={`0 0 ${largeur} ${hauteur}`} role="img" aria-label={t.chargeRpeAria}>
          {points.map((point, index) => {
            const precedent = points[index - 1];
            return point.y !== null && precedent && precedent.y !== null ? (
              <polyline key={point.fin} points={`${precedent.x},${precedent.y} ${point.x},${point.y}`} />
            ) : null;
          })}
          {points.map((point) =>
            point.y === null ? null : <circle key={point.fin} cx={point.x} cy={point.y} r="3.5" fill="var(--accent)" />,
          )}
          <Axe
            libelles={points.map((point, index) => ({
              x: point.x,
              texte: jourCourt(point.fin, langue),
              ancre: index === 0 ? undefined : index === points.length - 1 ? 'end' : 'middle',
            }))}
            y={hauteur - 8}
          />
        </svg>
      )}
      <DonneesDuGraphique
        t={t}
        lignes={semaines.map((semaine) =>
          remplir(t.pointCourbe, {
            fin: formaterDateLongue(semaine.fin, langue),
            charge: libelleChargeEtat(semaine.charge, semaine.chargeEtat, langue),
          }),
        )}
      />
    </>
  );
}
