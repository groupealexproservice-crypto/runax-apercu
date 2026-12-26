import type { Metadata } from 'next';
import { BoutonEffacerMemoire, FormulaireCoachIa } from '@/components/espace/FormulaireCoachIa';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { libelleChargeEtat, libelleScoreEtat } from '@/lib/science';
import { lireIntelligenceDe, memoireCoachDe } from '@/lib/serveur/intelligence';
import { exigerUsager } from '@/lib/serveur/vue';

export async function generateMetadata(): Promise<Metadata> {
  return { title: textesIntelligence[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/intelligence');
  const langue = await langueDeLaRequete();
  const t = textesIntelligence[langue];
  const instantane = await lireIntelligenceDe(usager.id);
  const memoire = await memoireCoachDe(usager.id);
  const score = instantane.score;
  const recuperation = instantane.recuperation;
  const prediction = instantane.prediction;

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
          <p className="small">{t.limites}</p>
          {instantane.stravaExclues > 0 ? <p>{remplir(t.strava, { n: instantane.stravaExclues })}</p> : null}

          <article className="seance-jour pile">
            <h2>{t.scoreTitre}</h2>
            <p data-testid="score-etat" data-etat={score.etat}>
              {libelleScoreEtat(score.valeur, score.etat, score.confiance, langue)}
            </p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.chargeTitre}</h2>
            <p data-testid="charge-etat" data-etat={instantane.charge7Etat}>
              {remplir(t.chargeTexte, {
                charge: libelleChargeEtat(instantane.charge7, instantane.charge7Etat, langue),
                etat: instantane.charge7Etat,
              })}
            </p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.recuperationTitre}</h2>
            <p>
              {recuperation.valeur === null
                ? t.recuperationVide
                : remplir(t.recuperationValeur, { n: recuperation.valeur, confiance: recuperation.confiance })}
            </p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.predictionTitre}</h2>
            <p>
              {prediction.estimeS === null || prediction.basS === null || prediction.hautS === null
                ? t.predictionVide
                : remplir(t.predictionValeur, {
                    estime: prediction.estimeS,
                    bas: prediction.basS,
                    haut: prediction.hautS,
                    confiance: prediction.confiance,
                  })}
            </p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.signauxTitre}</h2>
            {instantane.signaux.length === 0 ? (
              <p>{t.aucunSignal}</p>
            ) : (
              <ul>
                {instantane.signaux.map((signal) => (
                  <li key={signal.code}>{signal.texte}</li>
                ))}
              </ul>
            )}
          </article>

          <article className="seance-jour pile">
            <h2>{t.adaptationTitre}</h2>
            <p>{instantane.adaptation.texte}</p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.athleteTitre}</h2>
            <p>
              {remplir(t.athleteTexte, {
                n: instantane.athlete.seancesJournal,
                km: formaterKm(instantane.athlete.metresConnus, langue),
              })}
            </p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.hubTitre}</h2>
            <p>{remplir(t.hubTexte, { n: instantane.hub.seances, doublons: instantane.hub.doublons })}</p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.coachTitre}</h2>
            <p>{t.coachLead}</p>
            <p className="small">{t.fournisseur}</p>
            <FormulaireCoachIa />
          </article>

          <article className="seance-jour pile">
            <h2>{t.memoireTitre}</h2>
            {memoire.length === 0 ? (
              <p>{t.memoireVide}</p>
            ) : (
              <>
                <ul>
                  {memoire.map((echange) => (
                    <li key={echange.id}>
                      <strong>{echange.question}</strong>
                      <br />
                      {echange.reponse}
                    </li>
                  ))}
                </ul>
                <BoutonEffacerMemoire />
              </>
            )}
          </article>

          <p>
            <Lien href="/mon-espace/performance">{textesEspace[langue].menu.performance}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
