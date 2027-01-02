import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { ContenuModule } from '@/components/academie/ContenuModule';
import { Correction } from '@/components/academie/Correction';
import { Quiz } from '@/components/academie/Quiz';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { ESSAIS_QUIZ_MAX, moduleDansLaLangue, moduleParId } from '@/lib/domain/academie';
import { formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import { textesCoureur } from '@/lib/i18n/textes/coureur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { quizPour } from '@/lib/serveur/academie';
import { exigerUsager } from '@/lib/serveur/vue';

interface Props {
  params: Promise<{ module: string }>;
  searchParams: Promise<{ essai?: string | string[] }>;
}

const ACADEMIE = '/mon-espace/academie';
const lireQuiz = cache(quizPour);

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const lecon = moduleParId((await params).module);
  const t = textesAcademie[langue].quiz;
  return {
    title: lecon ? remplir(t.metaTitre, { module: moduleDansLaLangue(lecon, langue).titre }) : t.kicker,
    robots: { index: false, follow: false },
  };
}

/**
 * Quiz d'un module. Un essai commencé se reprend ; sinon la dernière correction s'affiche, et « Refaire le quiz » ouvre
 * l'essai suivant par son numéro (« ?essai=2 ») : une fois corrigé, la même adresse montre sa correction.
 */
export default async function Page({ params, searchParams }: Props) {
  const { module: moduleId } = await params;
  const usager = await exigerUsager(moduleParId(moduleId) ? `${ACADEMIE}/${moduleId}` : ACADEMIE);
  const langue = await langueDeLaRequete();
  const page = await lireQuiz(usager.id, moduleId, langue);
  if (!page) notFound();
  const t = textesAcademie[langue];
  const { lecon, enCours, essai, corriges } = page;
  const date = (instant: string) => formaterJour(instant, langue);
  const demande = essai !== null && (await searchParams).essai === String(essai.numero);
  const aRemplir = enCours || corriges.length === 0 || demande ? essai : null;
  const lignes = corriges.map(({ numero, correctes, total, corrigeLe }) => ({
    numero,
    ligne: remplir(t.essais.ligne, { n: numero, date: date(corrigeLe), correctes, total }),
  }));
  if (enCours) {
    const { numero, commenceLe } = enCours;
    lignes.unshift({ numero, ligne: remplir(t.essais.enCours, { n: numero, date: date(commenceLe) }) });
  }

  return (
    <>
      <PageHero
        kicker={t.quiz.kicker}
        title={lecon.titre}
        lead={lecon.resume}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: ACADEMIE, label: textesCoureur[langue].academie.fil },
          { label: lecon.titre },
        ]}
      />
      <section id="quiz" className="sec sec--tight">
        <div className="wrap wrap--narrow pile">
          <details className="signalement">
            <summary>{t.quiz.relire}</summary>
            <ContenuModule lecon={lecon} langue={langue} />
          </details>
          {page.autorise ? null : <p className="callout">{t.refus.forfait}</p>}
          {page.propose ? null : (
            <p className="callout">
              {texteRiche(t.quiz.horsProfil, {
                lien: (contenu) => <Lien href="/mon-espace/onboarding">{contenu}</Lien>,
              })}
            </p>
          )}
          {page.propose && !essai ? <p className="callout">{remplir(t.quiz.limite, { n: ESSAIS_QUIZ_MAX })}</p> : null}
          {page.autorise ? (
            <Quiz
              moduleId={lecon.id}
              version={page.version}
              questions={page.questions}
              essai={aRemplir}
              avis={
                enCours && remplir(enCours.change ? t.quiz.change : t.quiz.reprise, { date: date(enCours.commenceLe) })
              }
              essais={lignes}
            >
              {aRemplir ? null : (
                <>
                  <Correction page={page} langue={langue} />
                  {essai ? (
                    <p>
                      <Lien className="btn btn--primary" href={`${ACADEMIE}/${lecon.id}?essai=${essai.numero}#quiz`}>
                        {t.quiz.refaire}
                      </Lien>
                    </p>
                  ) : null}
                </>
              )}
            </Quiz>
          ) : null}
          <p className="small">{t.quiz.prive}</p>
          <p>
            <Lien href={ACADEMIE}>{t.quiz.retour}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
