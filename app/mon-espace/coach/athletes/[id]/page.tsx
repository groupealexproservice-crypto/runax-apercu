import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { DecisionAlerte } from '@/components/coaching/DecisionAlerte';
import { FormulaireProgramme } from '@/components/coaching/FormulaireProgramme';
import { PropositionAllure } from '@/components/coaching/PropositionAllure';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { MessageForm } from '@/components/ui/Champs';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero } from '@/components/ui/PageHero';
import { changerStatutProgrammeCoach } from '@/lib/actions/coaching';
import {
  avisCoaching,
  libelleActionProgramme,
  libelleStatutProgramme,
  statutsAccessibles,
} from '@/lib/domain/coaching';
import { alerteOuverte, libelleAlerte } from '@/lib/domain/pilotage';
import { planDansLaLangue } from '@/lib/domain/plans-enregistres';
import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import { dateDuJour, formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { espaceCoachPour } from '@/lib/serveur/coaching';
import { posteDe } from '@/lib/serveur/pilotage';
import { AvisLabCoach } from '@/components/performance/AvisLabCoach';
import { TestsLabCoach } from '@/components/performance/TestsLabCoach';
import {
  avisLabPourCoach,
  coursePourCoach,
  mesuresPourCoach,
  prevusDuJourPourCoach,
  profilPourCoach,
  selectionPourCoach,
  testsPourCoach,
} from '@/lib/serveur/performance-lab';
import { DISCIPLINES } from '@/lib/domain/onboarding';
import { lirePassagesStockes } from '@/lib/performance-lab/race';
import { coursesDuJourPourCoach } from '@/lib/serveur/journal';
import { plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesEspaceCoach[await langueDeLaRequete()].suivi.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avis?: string | string[] }>;
}) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/coach/athletes/${id}`);
  const suivi = await espaceCoachPour(usager.id, id);
  // Hors d'un suivi actif de ce coach, la page n'existe pas.
  if (!suivi) notFound();
  const langue = await langueDeLaRequete();
  const { espace, suivi: t, alertes: ta } = textesEspaceCoach[langue];
  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis, langue);
  const date = (instant: string) => formaterJour(instant, langue);
  const poste = await posteDe(suivi.athleteId);
  const ouvertes = poste.alertes.filter((alerte) => alerteOuverte(alerte.statut));
  const plans = await plansPourCoach(usager.id, id);
  const seancesLab = (await selectionPourCoach(usager.id, suivi.athleteId)) ?? [];
  const avisLab = await avisLabPourCoach(usager.id, suivi.athleteId);
  const testsLab = await testsPourCoach(usager.id, suivi.athleteId);
  const courseLab = await coursePourCoach(usager.id, suivi.athleteId);
  const profilLab = await profilPourCoach(usager.id, suivi.athleteId);
  const mesuresLab = await mesuresPourCoach(usager.id, suivi.athleteId);
  const prevusJourLab = await prevusDuJourPourCoach(usager.id, suivi.athleteId);
  const coursesJour = await coursesDuJourPourCoach(usager.id, suivi.athleteId);
  const disciplineLab = DISCIPLINES.find((item) => item.id === profilLab?.discipline);
  const passagesCourse = courseLab ? lirePassagesStockes(courseLab.passages) : [];
  const aujourdhui = dateDuJour(new Date());

  return (
    <>
      <PageHero
        kicker={espace}
        title={remplir(t.titre, { pseudo: suivi.athletePseudo })}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace/coach', label: espace },
          { label: suivi.athletePseudo },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-coaching" /> : null}
          <HealthNote />

          <h2 id="alertes-titre">{ta.titre}</h2>
          {ouvertes.length === 0 ? (
            <p>{ta.aucune}</p>
          ) : (
            <>
              <p className="small">{ta.explication}</p>
              <ul className="liste-simple">
                {ouvertes.map((alerte) => (
                  <li key={alerte.id} className="callout callout--warn">
                    <p>{libelleAlerte(alerte, langue)}</p>
                    <DecisionAlerte alerteId={alerte.id} />
                  </li>
                ))}
              </ul>
            </>
          )}

          <PropositionAllure
            affectationId={id}
            plans={plans.map((plan) => ({
              id: plan.id,
              titre: planDansLaLangue(plan, langue).titre,
              seances: plan.plan.seancesStructurees?.length ?? 0,
              proposition: plan.plan.proposition?.statut === 'proposee',
            }))}
          />

          <h2>{t.seancesLab}</h2>
          {seancesLab.length === 0 ? (
            <p>{t.aucuneSeanceLab}</p>
          ) : (
            <ul>
              {seancesLab.map((seance) => (
                <li key={seance.id}>
                  {remplir(t.ligneSeanceLab, {
                    date: date(seance.date),
                    km: formaterKm(seance.metres, langue),
                    temps: formaterTemps(seance.dureeS),
                  })}
                </li>
              ))}
            </ul>
          )}

          <h2>{t.coursesJour}</h2>
          <p>{t.coursesJourLead}</p>
          {coursesJour.length === 0 ? (
            <p>{t.aucuneCourseJour}</p>
          ) : (
            <ul>
              {coursesJour.map((course) => (
                <li key={course.id}>
                  {remplir(t.ligneCourseJour, {
                    titre: course.titre,
                    km: formaterKm(course.distanceM, langue),
                    temps: formaterTemps(course.dureeS),
                  })}
                </li>
              ))}
            </ul>
          )}

          <h2>{t.prevusJourLab}</h2>
          <p>{t.prevusJourLabLead}</p>
          {prevusJourLab.length === 0 ? (
            <p>{t.aucunPrevuJourLab}</p>
          ) : (
            <ul>
              {prevusJourLab.map((prevu) => (
                <li key={prevu.id}>
                  {prevu.distanceM === null
                    ? remplir(t.lignePrevuJourLabSansKm, { temps: formaterTemps(prevu.dureeS) })
                    : remplir(t.lignePrevuJourLab, {
                        temps: formaterTemps(prevu.dureeS),
                        km: formaterKm(prevu.distanceM, langue),
                      })}
                </li>
              ))}
            </ul>
          )}

          <h2>{t.profilLab}</h2>
          <p>{t.profilLabLead}</p>
          {profilLab && (profilLab.discipline || profilLab.objectif) ? (
            <p>
              {[
                disciplineLab
                  ? langue === 'en'
                    ? disciplineLab.libelleEn
                    : disciplineLab.libelle
                  : profilLab.discipline,
                profilLab.objectif,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          ) : (
            <p>{t.aucunProfilLab}</p>
          )}

          <h2>{t.mesuresLab}</h2>
          <p>{t.mesuresLabLead}</p>
          {mesuresLab.length === 0 ? (
            <p>{t.aucuneMesureLab}</p>
          ) : (
            <ul>
              {mesuresLab.map((mesure) => (
                <li key={mesure.id}>
                  {remplir(t.ligneMesureLab, {
                    date: formaterDateLongue(dateDuJour(new Date(mesure.mesureLe)), langue),
                    type: mesure.type === 'allure' ? (langue === 'en' ? 'Pace' : 'Allure') : mesure.type,
                    valeur: String(mesure.valeur),
                    unite: mesure.unite,
                  })}
                </li>
              ))}
            </ul>
          )}

          <h2>{t.courseLab}</h2>
          <p>{t.courseLabLead}</p>
          {courseLab ? (
            <>
              <p>
                {formaterDateLongue(courseLab.date, langue)} · {formaterKm(courseLab.distanceM, langue)} km
                {courseLab.objectifS === null ? null : ` · ${formaterTemps(courseLab.objectifS)}`}
              </p>
              {passagesCourse.length === 0 ? null : (
                <ul>
                  {passagesCourse.map((passage) => (
                    <li key={passage.km}>
                      {formaterKm(passage.km * 1000, langue)} km · {formaterTemps(passage.tempsCumule)}
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <p>{t.aucuneCourseLab}</p>
          )}

          <TestsLabCoach
            affectationId={id}
            tests={testsLab.map((test) => ({
              id: test.id,
              date: test.date,
              protocole: test.protocole,
              distanceM: test.distanceM,
              dureeS: test.dureeS,
              valideHumain: test.valideHumain,
            }))}
          />

          <AvisLabCoach
            affectationId={id}
            aujourdhui={aujourdhui}
            avis={avisLab.map((avis) => ({
              id: avis.id,
              texte: avis.texte,
              date: avis.date,
              statut: avis.statut,
            }))}
          />

          <h2>{t.nouveau}</h2>
          <FormulaireProgramme affectationId={id} />

          <h2>{t.programmes}</h2>
          {suivi.programmes.length === 0 ? (
            <p className="callout">{t.aucun}</p>
          ) : (
            <ul className="liste-sorties">
              {suivi.programmes.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {libelleStatutProgramme(p.statut, langue)} · {remplir(t.modifie, { date: date(p.modifieLe) })}
                      {p.publieLe ? ` · ${remplir(t.publie, { date: date(p.publieLe) })}` : ''}
                    </p>
                    {/* Le titre et le texte sont montrés tels que le coach les a écrits. */}
                    <h3 className="carte-sortie__titre">{p.titre}</h3>
                    <TexteMarkdown source={p.contenu} />
                    <div className="btn-row">
                      {statutsAccessibles(p.statut).map((statut) => (
                        <BoutonCoaching
                          key={statut}
                          action={changerStatutProgrammeCoach}
                          champs={{ affectationId: id, programmeId: p.id, statut, versionLue: p.modifieLe }}
                          libelle={libelleActionProgramme(statut, langue)}
                          variante={statut === 'publie' ? 'primaire' : 'secondaire'}
                        />
                      ))}
                    </div>
                    <details className="signalement">
                      <summary>{t.modifier}</summary>
                      <p className="small">{t.enDirect}</p>
                      <FormulaireProgramme
                        affectationId={id}
                        programme={{ id: p.id, titre: p.titre, contenu: p.contenu, version: p.modifieLe }}
                      />
                    </details>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
