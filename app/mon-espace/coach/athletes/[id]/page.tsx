import type { Metadata } from 'next';
import { notFound, redirect } from 'next/navigation';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { CouvertureAlertes } from '@/components/coaching/CouvertureAlertes';
import { DecisionAlerte } from '@/components/coaching/DecisionAlerte';
import { FormulaireProgramme } from '@/components/coaching/FormulaireProgramme';
import { DemandeReference } from '@/components/coaching/DemandeReference';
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
import { planDansLaLangue, repereDuPlan } from '@/lib/domain/plans-enregistres';
import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import { dateDuJour, formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { espaceCoachPour } from '@/lib/serveur/coaching';
import { postePourCoach } from '@/lib/serveur/pilotage';
import { empreinteAcces } from '@/lib/serveur/acces-coach';
import { AvisLabCoach } from '@/components/performance/AvisLabCoach';
import { RapportsPartages } from '@/components/performance/RapportsPartages';
import { TestsLabCoach } from '@/components/performance/TestsLabCoach';
import { rapportsPourCoach } from '@/lib/serveur/lab-rapports';
import { avisLabPourCoach, coursePourCoach, selectionPourCoach, testsPourCoach } from '@/lib/serveur/performance-lab';
import { lirePassagesStockes } from '@/lib/performance-lab/race';
import { plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { referencePourCoach } from '@/lib/serveur/references-allure';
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
  const langue = await langueDeLaRequete();
  const { espace, suivi: t, alertes: ta } = textesEspaceCoach[langue];
  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis, langue);
  const date = (instant: string) => formaterJour(instant, langue);
  const aujourdhui = dateDuJour(new Date());
  // Une passe lit l'empreinte, puis les données. Si un partage, un accord ou le suivi change pendant
  // la requête, rien de cette passe n'est rendu : la page relit. Suivi fini, la page n'existe plus.
  const lire = async () => {
    const acces = await empreinteAcces(usager.id, id);
    const suivi = acces === null ? null : await espaceCoachPour(usager.id, id);
    if (!suivi) return null;
    const poste = await postePourCoach(usager.id, suivi.athleteId);
    if (!poste) return null;
    const ouvertes = poste.alertes.filter((alerte) => alerteOuverte(alerte.statut));
    const plans = await plansPourCoach(usager.id, id);
    const demandeReference = await referencePourCoach(usager.id, id);
    const seancesLab = (await selectionPourCoach(usager.id, suivi.athleteId)) ?? [];
    const avisLab = await avisLabPourCoach(usager.id, suivi.athleteId);
    const testsLab = await testsPourCoach(usager.id, suivi.athleteId);
    const courseLab = await coursePourCoach(usager.id, suivi.athleteId);
    const rapports = await rapportsPourCoach(usager.id, id);
    const passagesCourse = courseLab ? lirePassagesStockes(courseLab.passages) : [];
    const accesFinal = await empreinteAcces(usager.id, id);
    if (accesFinal === null) return null;
    return {
      suivi,
      ouvertes,
      plans,
      demandeReference,
      seancesLab,
      avisLab,
      testsLab,
      courseLab,
      rapports,
      passagesCourse,
      acces: accesFinal,
      stable: accesFinal === acces,
    };
  };
  let lu = await lire();
  // Un retrait unique peut tomber pendant la relecture : trois passes bornent la même réponse.
  for (let passe = 0; passe < 3 && lu && !lu.stable; passe++) lu = await lire();
  // Dernière garde, après les lectures parallèles de la mise en page : si l'empreinte a encore bougé, on relit.
  if (lu?.stable) {
    const encore = await empreinteAcces(usager.id, id);
    if (encore === null) lu = null;
    else if (encore !== lu.acces) {
      lu = await lire();
      for (let passe = 0; passe < 3 && lu && !lu.stable; passe++) lu = await lire();
    }
  }
  if (!lu) notFound();
  if (!lu.stable) redirect(await adresseDansLaLangue(`/mon-espace/coach/athletes/${encodeURIComponent(id)}`));
  const {
    suivi,
    ouvertes,
    plans,
    demandeReference,
    seancesLab,
    avisLab,
    testsLab,
    courseLab,
    rapports,
    passagesCourse,
  } = lu;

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

          <p className="small">
            {suivi.partages.length === 0
              ? t.avantSuivi
              : remplir(t.avantSuiviPartage, { liste: suivi.partages.map((c) => t.categories[c]).join(', ') })}
          </p>

          <h2 id="alertes-titre">{ta.titre}</h2>
          {ouvertes.length === 0 ? null : (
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

          <CouvertureAlertes vide={ouvertes.length === 0} debut={suivi.debut} aujourdhui={aujourdhui} langue={langue} />

          <DemandeReference affectationId={id} demande={demandeReference} />

          <PropositionAllure
            affectationId={id}
            plans={plans.map((plan) => ({
              id: plan.id,
              titre: planDansLaLangue(plan, langue).titre,
              seances: plan.plan.seancesStructurees?.length ?? 0,
              proposition: plan.plan.proposition?.statut === 'proposee',
              vu: repereDuPlan(plan.plan),
              ecarts: plan.ecarts,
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

          <RapportsPartages affectationId={id} rapports={rapports} langue={langue} />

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
          {suivi.programmesPrecedents > 0 ? (
            <p className="small">{accorder(t.precedents, suivi.programmesPrecedents, langue)}</p>
          ) : null}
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
