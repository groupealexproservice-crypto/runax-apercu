import type { Metadata } from 'next';
import { AccordRecuperation } from '@/components/compte/AccordRecuperation';
import { FormulaireBilan } from '@/components/espace/FormulaireBilan';
import { ChoixPeriode, JourParJour, Moyennes, Savoir } from '@/components/recuperation/Tendance';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero } from '@/components/ui/PageHero';
import { lirePeriode } from '@/lib/domain/tendance-recuperation';
import { formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRecuperation } from '@/lib/i18n/textes/recuperation';
import { lireTendance } from '@/lib/serveur/tendance-recuperation';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesRecuperation[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

/**
 * Récupération dans le temps : les bilans que la personne a déclarés, pour elle seule. L'accord est relu avec eux à
 * chaque ouverture (lib/serveur/tendance-recuperation.ts) : sans lui, la page ne montre que le texte de l'accord.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ jours?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace/recuperation');
  const langue = await langueDeLaRequete();
  const t = textesRecuperation[langue];
  const periode = lirePeriode((await searchParams).jours);
  const { accordeLe, gardes, lecture } = await lireTendance(usager.id, periode);
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {lecture ? (
            <div className="pile">
              {lecture.dernier ? <ChoixPeriode tendance={lecture.tendance} langue={langue} /> : null}
              {lecture.tendance.remplis > 0 ? null : (
                <p className="callout">
                  {lecture.dernier
                    ? remplir(t.vide.periode, { n: periode, date: formaterDateLongue(lecture.dernier, langue) })
                    : t.vide.jamais}
                </p>
              )}
              {lecture.duJour ? null : (
                <p>
                  <a className="btn btn--primary" href="#bilan-du-jour">
                    {t.noter}
                  </a>
                </p>
              )}
              {lecture.tendance.remplis > 0 ? (
                <>
                  <Moyennes tendance={lecture.tendance} langue={langue} />
                  <JourParJour tendance={lecture.tendance} langue={langue} />
                </>
              ) : null}
            </div>
          ) : null}
          {/* Même place avant et après l'accord : la réponse du formulaire reste affichée. */}
          <section className="pile" aria-labelledby="bilan-du-jour">
            <h2 id="bilan-du-jour">{lecture ? t.bilan : t.accord}</h2>
            {!lecture && gardes > 0 ? <p>{t.ancienTexte}</p> : null}
            <AccordRecuperation
              accordeLe={accordeLe ? formaterDateHeure(accordeLe, langue) : null}
              aJour={lecture !== null}
              bilansGardes={gardes}
              suite={<FormulaireBilan bilan={lecture?.duJour ?? null} />}
            />
          </section>
          <Savoir langue={langue} />
          <HealthNote />
        </div>
      </section>
    </>
  );
}
