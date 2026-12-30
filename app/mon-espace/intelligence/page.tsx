import type { Metadata } from 'next';
import { BoutonEffacerMemoire, FormulaireCoachIa } from '@/components/espace/FormulaireCoachIa';
import { Lien } from '@/components/i18n/Langue';
import {
  FicheAdaptation,
  FicheAthlete,
  FicheCharge,
  FicheHub,
  FichePrediction,
  FicheRecuperation,
  FicheScore,
  FicheSignaux,
  LegendeNatures,
  SortiesStravaExclues,
} from '@/components/performance/FichesMoteurs';
import { PageHero } from '@/components/ui/PageHero';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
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
          <LegendeNatures langue={langue} />
          <SortiesStravaExclues lu={instantane} langue={langue} />

          <FicheScore lu={instantane} langue={langue} />
          <FicheCharge lu={instantane} langue={langue} />
          <FicheRecuperation lu={instantane} langue={langue} />
          <FichePrediction lu={instantane} langue={langue} />
          <FicheSignaux lu={instantane} langue={langue} />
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
