/**
 * Les huit fiches de la page Intelligence. Chacune montre la valeur ou la raison de son absence, ce qu'elle a lu, sa limite,
 * puis sa méthode repliée. Rien n'est calculé ici, et rien n'y est jugé : le mot « observé », « estimé » ou « recommandé »
 * au-dessus d'un chiffre vient du contrat des moteurs (lib/intelligence/contrat.ts).
 */
import { Lien } from '@/components/i18n/Langue';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { libelleDiscipline } from '@/lib/domain/onboarding';
import { libelleTerrain, type TerrainSortie } from '@/lib/domain/sorties';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { ajouterJoursIso, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { libelleProtocole } from '@/lib/i18n/textes/performance';
import { typographierPour } from '@/lib/i18n/typographie';
import { sortieDe, type CleSortie, type IdMoteur } from '@/lib/intelligence/contrat';
import type { InstantaneIntelligence } from '@/lib/intelligence/moteur';
import { libelleChargeEtat, libelleConfiance, libelleEtat, libelleScoreEtat } from '@/lib/science';
import { Chiffres, Explication, type NatureDite } from './Explication';
import { ExplicationConflitTest, ListeRaisons } from './RaisonsConfiance';

interface Fiche {
  lu: InstantaneIntelligence;
  langue: Locale;
}

/** Les 28 jours lus finissent le jour de la lecture. */
const vingtHuitJours = (lu: InstantaneIntelligence, langue: Locale) => ({
  debut: formaterDateLongue(ajouterJoursIso(lu.aujourdhui, -27), langue),
  fin: formaterDateLongue(lu.aujourdhui, langue),
});

const surCent = (part: number) => Math.round(part * 100);

/** Ce qu'est une valeur d'un moteur, dans la langue de la page. */
function nature<Id extends IdMoteur>(langue: Locale, id: Id, cle: CleSortie<Id>): NatureDite {
  const code = sortieDe(id, cle).nature;
  return { code, mot: textesIntelligence[langue].natures[code].mot };
}
const regle = (langue: Locale): NatureDite => ({ code: 'regle', mot: textesIntelligence[langue].natures.regle.mot });

/** Ce que veulent dire ces mots, une fois pour la page. */
export function LegendeNatures({ langue }: { langue: Locale }) {
  const { naturesTitre, natures } = textesIntelligence[langue];
  const { observee, estimee, recommandation, regle: fixe } = natures;
  return (
    <Explication
      titre={naturesTitre}
      faits={[observee, estimee, recommandation, fixe].map(({ mot, sens }) => ({ nom: mot, valeur: sens }))}
    />
  );
}

export function SortiesStravaExclues({ lu, langue }: Fiche) {
  if (lu.stravaExclues === 0) return null;
  return (
    <Chiffres nature={nature(langue, 'intelligence', 'stravaExclues')}>
      <p>{remplir(textesIntelligence[langue].strava, { n: lu.stravaExclues })}</p>
    </Chiffres>
  );
}

export function FicheScore({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { score } = lu;
  const composante = (valeur: number | null) => (valeur === null ? t.scoreComposanteAbsente : surCent(valeur));
  const poids = score.ponderation;
  return (
    <article className="seance-jour pile">
      <h2>{t.scoreTitre}</h2>
      <Chiffres nature={score.valeur === null ? null : nature(langue, 'performance-score', 'valeur')}>
        <p data-testid="score-etat" data-etat={score.etat}>
          {libelleScoreEtat(score.valeur, score.etat, score.confiance, langue)}
        </p>
        <p className="small">
          {score.valeur === null
            ? t.scoreManque
            : remplir(t.scoreComposantes, {
                regularite: composante(score.composantes.regularite),
                progression: composante(score.composantes.progression),
                performance: composante(score.composantes.performance),
                endurance: composante(score.composantes.endurance),
                qualite: composante(score.composantes.qualite),
                tolerance: composante(score.composantes.tolerance),
              })}
        </p>
      </Chiffres>
      <p className="small">{t.scoreLimite}</p>
      <Explication
        titre={t.details.score}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          {
            nom: t.noms.periode,
            valeur: remplir(accorder(t.periodeCourses, score.seances28, langue), vingtHuitJours(lu, langue)),
            nature: nature(langue, 'performance-score', 'seances28'),
          },
          {
            nom: t.noms.methode,
            nature: regle(langue),
            valeur: remplir(t.scoreMethode, {
              version: score.version,
              regularite: surCent(poids.regularite),
              progression: surCent(poids.progression),
              performance: surCent(poids.performance),
              endurance: surCent(poids.endurance),
              qualite: surCent(poids.qualite),
              tolerance: surCent(poids.tolerance),
            }),
          },
          { nom: t.noms.raisons, valeur: score.explications.map((raison) => raison[langue]) },
        ]}
      />
    </article>
  );
}

export function FicheCharge({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  return (
    <article className="seance-jour pile">
      <h2>{t.chargeTitre}</h2>
      <Chiffres nature={lu.charge7 === null ? null : nature(langue, 'intelligence', 'charge7')}>
        <p data-testid="charge-etat" data-etat={lu.charge7Etat}>
          {remplir(t.chargeTexte, {
            charge: libelleChargeEtat(lu.charge7, lu.charge7Etat, langue),
            etat: libelleEtat(lu.charge7Etat, langue),
          })}
        </p>
      </Chiffres>
    </article>
  );
}

export function FicheRecuperation({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { recuperation } = lu;
  const { valeur, dateBilan } = recuperation;
  return (
    <article className="seance-jour pile">
      <h2>{t.recuperationTitre}</h2>
      {valeur === null ? (
        <p>{recuperation.facteurs.includes('bilan-sans-mesure') ? t.recuperationSansMesure : t.recuperationVide}</p>
      ) : (
        <Chiffres nature={nature(langue, 'recovery-index', 'valeur')}>
          <p>
            {remplir(t.recuperationValeur, { n: valeur, confiance: libelleConfiance(recuperation.confiance, langue) })}
          </p>
        </Chiffres>
      )}
      {valeur === null || dateBilan === null ? null : (
        <Chiffres nature={nature(langue, 'recovery-index', 'dateBilan')}>
          <p className="small">{remplir(t.recuperationDateBilan, { date: formaterDateLongue(dateBilan, langue) })}</p>
        </Chiffres>
      )}
      {recuperation.facteurs.length === 0 ? null : (
        <p className="small">
          {remplir(t.recuperationFacteurs, {
            facteurs: recuperation.explications.map((facteur) => facteur[langue]).join(' '),
          })}
        </p>
      )}
    </article>
  );
}

export function FicheSignaux({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  return (
    <article className="seance-jour pile">
      <h2>{t.signauxTitre}</h2>
      {lu.signaux.length === 0 ? (
        <p>{t.aucunSignal}</p>
      ) : (
        lu.signaux.map((signal) => (
          <Chiffres key={signal.code} nature={nature(langue, 'risk-monitor', signal.code)}>
            <p data-testid="signal">{signal.explication[langue]}</p>
          </Chiffres>
        ))
      )}
      {lu.signauxNonCalcules.length === 0 ? null : (
        <Explication
          titre={t.signauxNonVerifies}
          faits={lu.signauxNonCalcules.map(({ code, motif }) => ({
            nom: typographierPour(langue, sortieDe('risk-monitor', code).nom[langue]),
            valeur: motif[langue],
          }))}
        />
      )}
    </article>
  );
}

export function FichePrediction({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { prediction } = lu;
  const { estimeS, basS, hautS, distanceCibleM, effort, marge } = prediction;
  const estimee = estimeS !== null && basS !== null && hautS !== null && distanceCibleM !== null;
  const terrain = (note: TerrainSortie | undefined) =>
    note === undefined ? t.terrainInconnu : libelleTerrain(note, langue).toLowerCase();
  return (
    <article className="seance-jour pile">
      <h2>{t.predictionTitre}</h2>
      {estimee ? (
        <Chiffres nature={nature(langue, 'race-predictor', 'estimeS')}>
          <p data-testid="prediction">
            {remplir(t.predictionValeur, {
              distance: formaterKm(distanceCibleM, langue),
              estime: formaterTemps(estimeS),
              bas: formaterTemps(basS),
              haut: formaterTemps(hautS),
              confiance: libelleConfiance(prediction.confiance, langue),
            })}
          </p>
          <ListeRaisons prediction={prediction} langue={langue} />
        </Chiffres>
      ) : (
        <p data-testid="prediction">{distanceCibleM === null ? t.predictionSansCible : t.predictionSansEffort}</p>
      )}
      {estimee ? null : distanceCibleM === null ? (
        <p>
          <Lien className="link" href="/mon-espace/performance">
            {t.predictionLienCible}
          </Lien>
        </p>
      ) : (
        <p className="small">{t.predictionManque}</p>
      )}
      {distanceCibleM === null && !prediction.conflitTest ? null : (
        <Chiffres nature={nature(langue, 'race-predictor', 'distanceCibleM')}>
          {distanceCibleM === null ? null : (
            <p className="small">{remplir(t.predictionCible, { distance: formaterKm(distanceCibleM, langue) })}</p>
          )}
          {estimee && effort !== null ? (
            <p className="small">
              {[
                lu.sourcePrediction === 'test-valide' ? t.predictionSourceTest : t.predictionSourceJournal,
                remplir(t.predictionEffort, {
                  distance: formaterKm(effort.distanceM, langue),
                  temps: formaterTemps(effort.dureeS),
                  date: formaterDateLongue(effort.date, langue),
                }),
                ...(effort.deniveleM === undefined ? [] : [remplir(t.predictionDenivele, { n: effort.deniveleM })]),
              ].join(' ')}
            </p>
          ) : null}
          {effort?.terrain === undefined && prediction.terrainVise === undefined ? null : (
            <p className="small">
              {remplir(t.predictionTerrains, {
                effort: terrain(effort?.terrain),
                vise: terrain(prediction.terrainVise),
              })}
            </p>
          )}
          <ExplicationConflitTest conflit={prediction.conflitTest} langue={langue} />
        </Chiffres>
      )}
      <p className="small">{t.predictionAbsents}</p>
      <Explication
        titre={t.details.prediction}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          {
            nom: t.noms.methode,
            valeur: remplir(t.predictionMethode, { version: prediction.version }),
            nature: regle(langue),
          },
          ...(marge === null
            ? []
            : [
                {
                  nom: t.noms.incertitude,
                  valeur: remplir(t.predictionMarge, { marge: surCent(marge) }),
                  nature: nature(langue, 'race-predictor', 'marge'),
                },
              ]),
          { nom: t.noms.hypotheses, valeur: langue === 'en' ? prediction.hypothesesEn : prediction.hypotheses },
        ]}
      />
    </article>
  );
}

export function FicheAdaptation({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { adaptation } = lu;
  const { joursSansSeance, chargeRecente, chargePrecedente, seancesManquees, fatigueDeclaree } = adaptation.base;
  const charge = (valeur: number | null) =>
    valeur === null ? t.adaptationChargeInconnue : formaterEntier(valeur, langue);
  const propose = adaptation.code !== 'aucune' && adaptation.code !== 'indisponible';
  return (
    <article className="seance-jour pile">
      <h2>{t.adaptationTitre}</h2>
      <Chiffres nature={propose ? nature(langue, 'adaptive-training', 'code') : null}>
        <p data-testid="adaptation" data-code={adaptation.code}>
          {langue === 'en' ? adaptation.texteEn : adaptation.texte}
        </p>
      </Chiffres>
      <p className="small">{t.adaptationRien}</p>
      <Explication
        titre={t.details.adaptation}
        faits={[
          ...(adaptation.explications.length === 0
            ? []
            : [{ nom: t.noms.raisons, valeur: adaptation.explications.map((raison) => raison[langue]) }]),
          {
            nom: t.noms.derniereCourse,
            nature: joursSansSeance === null ? null : nature(langue, 'adaptive-training', 'base.joursSansSeance'),
            valeur:
              joursSansSeance === null
                ? t.adaptationCourseAbsente
                : joursSansSeance === 0
                  ? t.adaptationCourseDuJour
                  : accorder(t.adaptationJours, joursSansSeance, langue),
          },
          {
            nom: t.noms.charge,
            nature:
              chargeRecente === null && chargePrecedente === null
                ? null
                : nature(langue, 'adaptive-training', 'base.chargeRecente'),
            valeur: remplir(t.adaptationCharges, {
              recente: charge(chargeRecente),
              precedente: charge(chargePrecedente),
            }),
          },
          ...(seancesManquees === null
            ? []
            : [
                {
                  nom: t.noms.prevues,
                  valeur: accorder(t.adaptationPrevues, seancesManquees, langue),
                  nature: nature(langue, 'adaptive-training', 'base.seancesManquees'),
                },
              ]),
          {
            nom: t.noms.fatigue,
            nature: fatigueDeclaree === null ? null : nature(langue, 'adaptive-training', 'base.fatigueDeclaree'),
            valeur:
              fatigueDeclaree === null
                ? t.adaptationFatigueAbsente
                : remplir(t.adaptationFatigue, { n: fatigueDeclaree }),
          },
          {
            nom: t.noms.methode,
            valeur: remplir(t.adaptationMethode, { version: adaptation.version }),
            nature: regle(langue),
          },
        ]}
      />
    </article>
  );
}

export function FicheAthlete({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { athlete } = lu;
  const niveau = athlete.explications.find((raison) => raison.code === `niveau-${athlete.niveau}`);
  const test = athlete.dernierTestValide;
  const connu = athlete.seancesJournal > 0 || athlete.discipline !== null || athlete.objectif !== null || test !== null;
  return (
    <article className="seance-jour pile">
      <h2>{t.athleteTitre}</h2>
      {athlete.seancesJournal === 0 ? <p>{t.athleteVide}</p> : null}
      <Chiffres nature={connu || athlete.conflitTest ? nature(langue, 'digital-athlete', 'seancesJournal') : null}>
        {athlete.seancesJournal === 0 ? null : (
          <>
            <p>
              {remplir(accorder(t.athleteTexte, athlete.seancesJournal, langue), {
                km: formaterKm(athlete.metresConnus, langue),
              })}
            </p>
            <p>
              {remplir(t.athleteVolumes, {
                km7: formaterKm(athlete.metres7, langue),
                km28: formaterKm(athlete.metres28, langue),
                allure:
                  athlete.allureMedianeSKm === null ? t.athleteAllureAbsente : formaterAllure(athlete.allureMedianeSKm),
              })}
            </p>
          </>
        )}
        <p className="small">
          {remplir(t.athleteProfil, {
            discipline: athlete.discipline ? libelleDiscipline(athlete.discipline, langue) : '—',
            objectif: athlete.objectif ?? '—',
          })}
        </p>
        <p className="small">
          {test
            ? remplir(t.athleteTest, {
                protocole: libelleProtocole(test.protocole, langue),
                date: formaterDateLongue(test.date, langue),
              })
            : t.athleteSansTest}
        </p>
        <ExplicationConflitTest conflit={athlete.conflitTest} langue={langue} />
      </Chiffres>
      {niveau ? (
        <Chiffres nature={athlete.niveau === 'indetermine' ? null : nature(langue, 'digital-athlete', 'niveau')}>
          <p>{niveau[langue]}</p>
        </Chiffres>
      ) : null}
      <p className="small">{t.athleteLimite}</p>
      <p className="small">{t.athleteAbsents}</p>
      <Explication
        titre={t.details.athlete}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          { nom: t.noms.periode, valeur: remplir(t.periodeDates, vingtHuitJours(lu, langue)), nature: regle(langue) },
          {
            nom: t.noms.methode,
            valeur: remplir(t.athleteMethode, { version: athlete.version }),
            nature: regle(langue),
          },
        ]}
      />
    </article>
  );
}

export function FicheHub({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { hub } = lu;
  return (
    <article className="seance-jour pile">
      <h2>{t.hubTitre}</h2>
      <Chiffres nature={nature(langue, 'data-hub', 'seances')}>
        <p>{remplir(accorder(t.hubTexte, hub.seances, langue), { doublons: hub.doublons })}</p>
        <p>
          {hub.seancesRetenues === 0
            ? t.hubVide
            : hub.metres === null || hub.dureeS === null
              ? t.hubTotalInconnu
              : remplir(t.hubTotal, { km: formaterKm(hub.metres, langue), duree: formaterTemps(hub.dureeS) })}
        </p>
        {hub.premiere === null || hub.derniere === null ? null : (
          <p>
            {remplir(t.hubDates, {
              premiere: formaterDateLongue(hub.premiere, langue),
              derniere: formaterDateLongue(hub.derniere, langue),
            })}
          </p>
        )}
        <p className="small">{remplir(t.hubSources, hub.sources)}</p>
      </Chiffres>
      <p className="small">{t.hubAbsents}</p>
      <Explication
        titre={t.details.hub}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          { nom: t.noms.methode, valeur: remplir(t.hubMethode, { version: hub.version }), nature: regle(langue) },
        ]}
      />
    </article>
  );
}
