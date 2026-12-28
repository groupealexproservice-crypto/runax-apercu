import type { Metadata } from 'next';
import { BoutonEffacerMemoire, FormulaireCoachIa } from '@/components/espace/FormulaireCoachIa';
import { Lien } from '@/components/i18n/Langue';
import {
  FicheAdaptation,
  FicheAthlete,
  FicheHub,
  FichePrediction,
  FicheScore,
} from '@/components/performance/FichesMoteurs';
import { PageHero } from '@/components/ui/PageHero';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { libelleChargeEtat, libelleConfiance, libelleEtat } from '@/lib/science';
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
  const recuperation = instantane.recuperation;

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
          <p className="small">{t.inacheve}</p>
          <p className="small">{remplir(t.jourLu, { date: formaterDateLongue(instantane.aujourdhui, langue) })}</p>
          {instantane.stravaExclues > 0 ? <p>{remplir(t.strava, { n: instantane.stravaExclues })}</p> : null}

          <FicheScore lu={instantane} langue={langue} />

          <article className="seance-jour pile">
            <h2>{t.chargeTitre}</h2>
            <p data-testid="charge-etat" data-etat={instantane.charge7Etat}>
              {remplir(t.chargeTexte, {
                charge: libelleChargeEtat(instantane.charge7, instantane.charge7Etat, langue),
                etat: libelleEtat(instantane.charge7Etat, langue),
              })}
            </p>
          </article>

          <article className="seance-jour pile">
            <h2>{t.recuperationTitre}</h2>
            <p>
              {recuperation.valeur === null
                ? recuperation.facteurs.includes('bilan-sans-mesure')
                  ? t.recuperationSansMesure
                  : t.recuperationVide
                : remplir(t.recuperationValeur, {
                    n: recuperation.valeur,
                    confiance: libelleConfiance(recuperation.confiance, langue),
                  })}
            </p>
            {recuperation.valeur === null || recuperation.dateBilan === null ? null : (
              <p className="small">
                {remplir(t.recuperationDateBilan, { date: formaterDateLongue(recuperation.dateBilan, langue) })}
              </p>
            )}
            {recuperation.facteurs.length === 0 ? null : (
              <p className="small">
                {remplir(t.recuperationFacteurs, {
                  facteurs: recuperation.explications.map((facteur) => facteur[langue]).join(' '),
                })}
              </p>
            )}
          </article>

          <FichePrediction lu={instantane} langue={langue} />

          <article className="seance-jour pile">
            <h2>{t.signauxTitre}</h2>
            {instantane.signaux.length === 0 ? (
              <p>{t.aucunSignal}</p>
            ) : (
              <ul>
                {instantane.signaux.map((signal) => (
                  <li key={signal.code}>{signal.explication[langue]}</li>
                ))}
              </ul>
            )}
            {instantane.allureComparable === null ? <p className="small">{t.allureIndisponible}</p> : null}
          </article>

          <FicheAdaptation lu={instantane} langue={langue} />
          <FicheAthlete lu={instantane} langue={langue} />
          <FicheHub lu={instantane} langue={langue} />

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
            <Lien href="/mon-espace/performance">{textesEspace[langue].menu.analyse}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
