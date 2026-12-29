import type { Metadata } from 'next';
import { FormulaireStrategie, Repartition } from '@/components/performance/StrategieCourse';
import { PageHero } from '@/components/ui/PageHero';
import { formaterTemps } from '@/lib/domain/temps';
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { textesStrategie } from '@/lib/i18n/textes/strategie';
import { adresseStrategie, lireStrategie } from '@/lib/performance-lab/strategie';
import { courseViseeDe } from '@/lib/serveur/performance-lab';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesStrategie[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  const saisie: Record<string, string | undefined> = {};
  for (const [nom, valeur] of Object.entries(await searchParams)) saisie[nom] = [valeur].flat()[0];
  const usager = await exigerUsager(adresseStrategie(saisie));
  const langue = await langueDeLaRequete();
  const t = textesStrategie[langue];
  const lecture = saisie.distance === undefined ? null : lireStrategie(saisie);
  const erreurs = lecture && 'erreurs' in lecture ? lecture.erreurs : {};

  // Avant tout calcul, la course visée du laboratoire remplit la distance et le temps, si elle est encore à venir.
  const visee = lecture ? null : await courseViseeDe(usager.id);
  let reprise: string | null = null;
  if (visee?.objectifS && visee.date >= dateDuJour(new Date())) {
    const km = String(visee.distanceM / 1000);
    saisie.distance = langue === 'fr' ? km.replace('.', ',') : km;
    saisie.temps = formaterTemps(visee.objectifS);
    reprise = remplir(t.form.reprise, { date: formaterDateLongue(visee.date, langue) });
  }
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.metaTitre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/performance', label: textesPerformance[langue].metaTitre },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {lecture ? (
            <div id="resultat">
              {'erreurs' in lecture ? (
                <p className="form-status form-status--error" role="alert">
                  {t.resultat.refuse}{' '}
                  <a href={`#strategie-${Object.keys(lecture.erreurs)[0]}`}>{t.resultat.premierChamp}</a>
                </p>
              ) : (
                <Repartition course={lecture} langue={langue} />
              )}
            </div>
          ) : null}
          <section aria-labelledby="strategie-form-titre" className="pile">
            <h2 id="strategie-form-titre">{t.form.titre}</h2>
            {reprise ? <p>{reprise}</p> : null}
            <FormulaireStrategie champs={saisie} erreurs={erreurs} langue={langue} />
          </section>
        </div>
      </section>
    </>
  );
}
