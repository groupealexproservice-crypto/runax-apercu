/**
 * Cinq fiches de la page Intelligence : score, estimation de course, adaptation, athlète numérique et hub. Chacune montre
 * la valeur ou la raison de son absence, ce qu'elle a lu, sa limite, puis sa méthode repliée. Rien n'est calculé ici.
 */
import { Lien } from '@/components/i18n/Langue';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { libelleDiscipline } from '@/lib/domain/onboarding';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { ajouterJoursIso, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { libelleProtocole } from '@/lib/i18n/textes/performance';
import type { InstantaneIntelligence } from '@/lib/intelligence/moteur';
import { libelleConfiance, libelleScoreEtat } from '@/lib/science';
import { Explication } from './Explication';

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

export function FicheScore({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { score } = lu;
  const composante = (valeur: number | null) => (valeur === null ? t.scoreComposanteAbsente : surCent(valeur));
  const poids = score.ponderation;
  return (
    <article className="seance-jour pile">
      <h2>{t.scoreTitre}</h2>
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
      <p className="small">{t.scoreLimite}</p>
      <Explication
        titre={t.details.score}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          {
            nom: t.noms.periode,
            valeur: remplir(accorder(t.periodeCourses, score.seances28, langue), vingtHuitJours(lu, langue)),
          },
          {
            nom: t.noms.methode,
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

export function FichePrediction({ lu, langue }: Fiche) {
  const t = textesIntelligence[langue];
  const { prediction } = lu;
  const { estimeS, basS, hautS, distanceCibleM, effort, marge } = prediction;
  const estimee = estimeS !== null && basS !== null && hautS !== null && distanceCibleM !== null;
  // La formule elle-même est déjà dite par la méthode.
  const raisons = prediction.explications.filter((raison) => raison.code !== 'prediction-riegel');
  return (
    <article className="seance-jour pile">
      <h2>{t.predictionTitre}</h2>
      {estimee ? (
        <p data-testid="prediction">
          {remplir(t.predictionValeur, {
            distance: formaterKm(distanceCibleM, langue),
            estime: formaterTemps(estimeS),
            bas: formaterTemps(basS),
            haut: formaterTemps(hautS),
            confiance: libelleConfiance(prediction.confiance, langue),
          })}
        </p>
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
      {estimee && effort !== null ? (
        <p className="small">
          {lu.sourcePrediction === 'test-valide' ? t.predictionSourceTest : t.predictionSourceJournal}{' '}
          {remplir(t.predictionEffort, {
            distance: formaterKm(effort.distanceM, langue),
            temps: formaterTemps(effort.dureeS),
            date: formaterDateLongue(effort.date, langue),
          })}
        </p>
      ) : null}
      <p className="small">{t.predictionAbsents}</p>
      <Explication
        titre={t.details.prediction}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          { nom: t.noms.methode, valeur: remplir(t.predictionMethode, { version: prediction.version }) },
          ...(marge === null
            ? []
            : [{ nom: t.noms.incertitude, valeur: remplir(t.predictionMarge, { marge: surCent(marge) }) }]),
          { nom: t.noms.hypotheses, valeur: langue === 'en' ? prediction.hypothesesEn : prediction.hypotheses },
          ...(estimee && raisons.length > 0
            ? [{ nom: t.noms.raisons, valeur: raisons.map((raison) => raison[langue]) }]
            : []),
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
  return (
    <article className="seance-jour pile">
      <h2>{t.adaptationTitre}</h2>
      <p data-testid="adaptation" data-code={adaptation.code}>
        {langue === 'en' ? adaptation.texteEn : adaptation.texte}
      </p>
      <p className="small">{t.adaptationRien}</p>
      <Explication
        titre={t.details.adaptation}
        faits={[
          {
            nom: t.noms.derniereCourse,
            valeur:
              joursSansSeance === null
                ? t.adaptationCourseAbsente
                : joursSansSeance === 0
                  ? t.adaptationCourseDuJour
                  : accorder(t.adaptationJours, joursSansSeance, langue),
          },
          {
            nom: t.noms.charge,
            valeur: remplir(t.adaptationCharges, {
              recente: charge(chargeRecente),
              precedente: charge(chargePrecedente),
            }),
          },
          ...(seancesManquees === null
            ? []
            : [{ nom: t.noms.prevues, valeur: accorder(t.adaptationPrevues, seancesManquees, langue) }]),
          {
            nom: t.noms.fatigue,
            valeur:
              fatigueDeclaree === null
                ? t.adaptationFatigueAbsente
                : remplir(t.adaptationFatigue, { n: fatigueDeclaree }),
          },
          { nom: t.noms.methode, valeur: remplir(t.adaptationMethode, { version: adaptation.version }) },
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
  return (
    <article className="seance-jour pile">
      <h2>{t.athleteTitre}</h2>
      {athlete.seancesJournal === 0 ? (
        <p>{t.athleteVide}</p>
      ) : (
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
      {niveau ? <p>{niveau[langue]}</p> : null}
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
      <p className="small">{t.athleteLimite}</p>
      <p className="small">{t.athleteAbsents}</p>
      <Explication
        titre={t.details.athlete}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          { nom: t.noms.periode, valeur: remplir(t.periodeDates, vingtHuitJours(lu, langue)) },
          { nom: t.noms.methode, valeur: remplir(t.athleteMethode, { version: athlete.version }) },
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
      <p className="small">{t.hubAbsents}</p>
      <Explication
        titre={t.details.hub}
        faits={[
          { nom: t.noms.source, valeur: t.sourceJournal },
          { nom: t.noms.methode, valeur: remplir(t.hubMethode, { version: hub.version }) },
        ]}
      />
    </article>
  );
}
