import type { Metadata } from 'next';
import { CarteChallengeEspace } from '@/components/campagnes/CarteChallengeEspace';
import { CarteClubsEspace } from '@/components/clubs/CarteClubsEspace';
import { CarteProchaineCourse } from '@/components/objectifs/Objectifs';
import { CartePartenaireEspace } from '@/components/partenaires/CartePartenaireEspace';
import { CarteRecapEspace } from '@/components/recap/CarteRecapEspace';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { BandeauSemaine } from '@/components/espace/BandeauSemaine';
import { HistogrammeSemaine } from '@/components/espace/HistogrammeSemaine';
import { AccordRecuperation } from '@/components/compte/AccordRecuperation';
import { FormulaireBilan } from '@/components/espace/FormulaireBilan';
import { NotificationsNonLues } from '@/components/espace/NotificationsNonLues';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { salutation } from '@/lib/domain/comptes';
import { metresCourus, uneFois } from '@/lib/domain/comptage';
import { lundiDeLaSemaine, seancesPlacees } from '@/lib/domain/calendrier-plan';
import { accordActif, accordEnCours } from '@/lib/domain/consentements';
import { semainesDe } from '@/lib/domain/fenetres';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { DISCIPLINES, NIVEAUX } from '@/lib/domain/onboarding';
import { planDansLaLangue, seancesDuJour } from '@/lib/domain/plans-enregistres';
import { etapePremierParcours } from '@/lib/domain/premier-parcours';
import { formaterDureeSommeil, libelleSommeil } from '@/lib/domain/recuperation';
import { tableauAthlete } from '@/lib/domain/tableau-athlete';
import { formaterTemps } from '@/lib/domain/temps';
import { ajouterJoursIso, dateDuJour, formaterDateHeure, formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCalendrier } from '@/lib/i18n/textes/calendrier';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { lireLab } from '@/lib/performance-lab/lecture';
import { coachingDeAthlete, estCoach, programmesPubliesPour } from '@/lib/serveur/coaching';
import { profilDe } from '@/lib/serveur/comptes';
import { consentementsDe } from '@/lib/serveur/consentements';
import { journalDe } from '@/lib/serveur/journal';
import { decisionsPourAuteur } from '@/lib/serveur/moderation';
import { posteDe } from '@/lib/serveur/pilotage';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { bilansDe } from '@/lib/serveur/recuperation';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].tableau;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

/**
 * Aujourd'hui : la semaine en cours, la séance du jour, le programme publié par un coach, le volume et le bilan de
 * récupération. Rien n'est inventé : sans séance datée, la page le dit, et elle ne parle d'un coach qu'à une personne
 * suivie. Le titre ne montre que le prénom, s'il est donné ; jamais le pseudo.
 */
export default async function Page() {
  const usager = await exigerUsager('/mon-espace');
  const langue = await langueDeLaRequete();
  const t = textesEspace[langue].tableau;
  const calendrier = textesCalendrier[langue];
  const aujourdhui = dateDuJour(new Date());

  const sorties = await journalDe(usager.id);
  const profil = await profilDe(usager.id);
  const coach = await estCoach(usager.id);
  const enVigueur = (await decisionsPourAuteur(usager.id, langue)).filter((x) => x.etat === 'en-vigueur');
  const plans = await plansDe(usager.id);
  const { actifs } = await coachingDeAthlete(usager.id);
  const programme = (await programmesPubliesPour(usager.id))[0];
  const coureur = await profilCoureurDe(usager.id);
  const { synthese } = await posteDe(usager.id);
  const bilans = await bilansDe(usager.id);
  const accords = await consentementsDe(usager.id);
  const accordRecuperation = accordActif(accords, 'recuperation');
  const accordAJour = accordEnCours(accords, 'recuperation') !== null;

  const masques = enVigueur.filter((x) => x.contenu.type !== 'membre').length;
  const surProfil = enVigueur.length - masques;
  const distanceTotaleM = metresCourus(sorties);
  const comptees = uneFois(sorties);
  // Partagée dès que l'un de ses enregistrements l'est : une sortie que les membres voient ne passe pas pour privée.
  const partagees = new Set(sorties.filter((s) => s.partage === 'membres').map((s) => s.doublonDe ?? s.id)).size;
  const derniere = comptees[0];
  const duJour = comptees.filter((s) => s.date === aujourdhui);
  const premiereDuJour = duJour[0];
  const planDuJour = plans.find((enregistre) =>
    enregistre.plan.seancesStructurees?.some((s) => s.status === 'planned' && s.localDay === aujourdhui),
  );
  const montre = planDuJour ? planDansLaLangue(planDuJour, langue) : null;
  const placees = seancesDuJour(plans, aujourdhui, langue);
  const metresDuJour = metresCourus(duJour);
  const semaine = semainesDe(sorties, aujourdhui, 1)[0];
  const lundi = lundiDeLaSemaine(aujourdhui) ?? aujourdhui;
  const joursSemaine = textesEspace[langue].tableau.semaine.jours.map((lettre, index) => {
    const date = ajouterJoursIso(lundi, index);
    return { date, lettre, metres: metresCourus(comptees.filter((sortie) => sortie.date === date)) };
  });
  const minutes = Math.round((semaine?.dureeCourseS ?? 0) / 60);
  const vise = coureur?.volumeHebdoMin ?? null;
  const bilanDuJour = bilans.find((bilan) => bilan.date === aujourdhui) ?? null;
  const lab = await lireLab();
  const tableau = tableauAthlete({
    sorties,
    plans: plans.map((enregistre) => {
      const montrePlan = planDansLaLangue(enregistre, langue);
      return {
        id: enregistre.id,
        titre: montrePlan.titre,
        seances: [
          ...(enregistre.plan.seancesStructurees ?? []),
          ...seancesPlacees(enregistre.plan).map(({ date }) => ({ status: 'planned' as const, localDay: date })),
        ],
      };
    }),
    profil: coureur
      ? {
          discipline: coureur.discipline,
          objectif: coureur.objectif,
          niveau: coureur.niveau,
          volumeHebdoMin: coureur.volumeHebdoMin,
          disponibilites: coureur.disponibilites,
          historique: coureur.historique,
        }
      : null,
    course: lab.course,
    aujourdhui,
  });
  // Trois états dérivés des lectures déjà réalisées ; aucun nouvel accès, rien à écrire.
  const enregistrements = { profil: tableau.profil !== null, sortie: sorties.length > 0, plan: plans.length > 0 };
  const premierParcours = etapePremierParcours(enregistrements);
  const profilPrioritaire = premierParcours === 'profil';
  // Ni plan, ni coach, ni sortie : les premiers pas disent déjà quoi faire, et l'action reste sur le premier écran.
  const premiersPasSeuls =
    plans.length === 0 && actifs.length === 0 && (premierParcours === 'profil' || premierParcours === 'sortie');
  const journalSansSuite =
    tableau.profil === null && tableau.course === null && plans.length === 0 && sorties.length === 0;
  const disciplineLibelle =
    DISCIPLINES.find((item) => item.id === tableau.profil?.discipline)?.[langue === 'en' ? 'libelleEn' : 'libelle'] ??
    tableau.profil?.discipline;
  const niveauLibelle =
    NIVEAUX.find((item) => item.id === tableau.profil?.niveau)?.[langue === 'en' ? 'libelleEn' : 'libelle'] ??
    tableau.profil?.niveau;
  const progressionTexte =
    tableau.progression.code === 'hausse'
      ? t.suivi.progressionHausse
      : tableau.progression.code === 'baisse'
        ? t.suivi.progressionBaisse
        : tableau.progression.code === 'stable'
          ? t.suivi.progressionStable
          : t.suivi.progressionInsuffisante;

  return (
    <>
      <PageHero
        kicker={t.metaTitre}
        title={salutation(profil?.prenom, langue)}
        lead={formaterDateLongue(aujourdhui, langue)}
        crumbs={[{ href: '/', label: getT(langue)('nav.home') }, { label: textesEspace[langue].fil.espace }]}
      />
      <section className="sec">
        <div className="wrap pile runax-dashboard">
          {profil && profil.courrielVerifieLe === null ? (
            <p className="callout callout--warn" role="note">
              <strong>{t.confirmerFort}</strong> {t.confirmerSuite}{' '}
              <Lien href="/mon-espace/securite">{t.nouveauLien}</Lien>
            </p>
          ) : null}
          {enVigueur.length > 0 ? (
            <p className="callout callout--warn" role="note">
              {masques > 0 ? (
                <>
                  <strong>{accorder(t.masques, masques, langue)}</strong> {t.parEquipe}{' '}
                </>
              ) : null}
              {surProfil > 0 ? (
                <>
                  <strong>{accorder(t.mesures, surProfil, langue)}</strong> {t.parDecision}{' '}
                </>
              ) : null}
              <Lien href="/mon-espace/moderation">{accorder(t.lireDecisions, enVigueur.length, langue)}</Lien>
            </p>
          ) : null}

          <NotificationsNonLues usagerId={usager.id} langue={langue} />
          <BandeauSemaine aujourdhui={aujourdhui} datesCourues={sorties.map((s) => s.date)} langue={langue} />

          <div className="pile runax-aujourdhui-grille">
            <div className="pile">
              <article className="seance-jour pile runax-seance-principale">
                <h2>{t.seance.titre}</h2>
                {premierParcours === 'profil' || premierParcours === 'sortie' ? (
                  <div className="pile" data-testid="premier-parcours" data-etape={premierParcours}>
                    <h3 className="carte-titre">{t.premierParcours.titre}</h3>
                    <ol className="premiers-pas">
                      <li className={enregistrements.profil ? 'est-faite' : undefined}>
                        {enregistrements.profil ? t.premierParcours.profilEnregistre : t.premierParcours.profilAbsent}
                      </li>
                      <li className={enregistrements.sortie ? 'est-faite' : undefined}>
                        {enregistrements.sortie ? t.premierParcours.sortieEnregistree : t.premierParcours.sortieAbsente}
                      </li>
                      <li className={enregistrements.plan ? 'est-faite' : undefined}>
                        {enregistrements.plan ? t.premierParcours.planEnregistre : t.premierParcours.planFacultatif}
                      </li>
                    </ol>
                  </div>
                ) : premierParcours === 'plan-facultatif' ? (
                  <p className="small" data-testid="premier-parcours" data-etape={premierParcours}>
                    {t.premierParcours.apresDeuxEtapes}
                  </p>
                ) : null}
                {premiereDuJour ? (
                  <p>
                    <Lien href={`/mon-espace/sorties/${premiereDuJour.id}`}>{premiereDuJour.titre}</Lien>
                    <br />
                    {metresDuJour > 0
                      ? remplir(t.seance.dejaCourue, { km: formaterKm(metresDuJour, langue) })
                      : t.seance.dejaBouge}
                  </p>
                ) : null}
                {planDuJour && montre ? (
                  <p>
                    {texteRiche(t.seance.prevue, {
                      lien: () => (
                        <Lien href={`/mon-espace/plans/${planDuJour.id}`}>
                          <TexteDuPlan texte={montre.titre} langue={montre.langue} languePage={langue} />
                        </Lien>
                      ),
                    })}
                  </p>
                ) : null}
                {placees.map((placee) => (
                  <p key={placee.id}>
                    <strong>
                      <TexteDuPlan texte={placee.seance.titre} langue={placee.langue} languePage={langue} />
                    </strong>{' '}
                    · {remplir(calendrier.minutes, { n: placee.seance.dureeMin })} ·{' '}
                    <Lien href={`/mon-espace/plans/${placee.id}`}>
                      <TexteDuPlan texte={placee.titre} langue={placee.langue} languePage={langue} />
                    </Lien>
                  </p>
                ))}
                {!premiereDuJour && !planDuJour && placees.length === 0 && !premiersPasSeuls ? (
                  <>
                    <p>
                      <strong>{t.seance.aucune}</strong>
                    </p>
                    <p>
                      {actifs.length > 0
                        ? t.seance.suivi
                        : plans.some(({ plan }) => plan.debut)
                          ? calendrier.jourSansSeance
                          : plans.length > 0
                            ? t.seance.planSansDate
                            : t.seance.libre}
                    </p>
                  </>
                ) : null}
                <div className="btn-row" data-testid="actions-jour">
                  {profilPrioritaire ? (
                    <Lien className="btn btn--primary" href="/mon-espace/onboarding">
                      {t.premierParcours.profilAction}
                    </Lien>
                  ) : null}
                  <Lien
                    className={profilPrioritaire ? 'btn btn--ghost' : 'btn btn--primary'}
                    href="/mon-espace/sorties/nouvelle"
                  >
                    {t.ajouter}
                  </Lien>
                  <Lien className="btn btn--ghost" href="/outils/import">
                    {t.importer}
                  </Lien>
                  <Lien className="btn btn--ghost" href="/mon-espace/plans">
                    {t.plans}
                  </Lien>
                  <Lien className="btn btn--ghost" href="/mon-espace/coaching">
                    {t.coaching}
                  </Lien>
                  <Lien className="btn btn--ghost" href="/mon-espace/intelligence">
                    {textesEspace[langue].menu.intelligence}
                  </Lien>
                  {coach ? (
                    <Lien className="btn btn--ghost" href="/mon-espace/coach">
                      {t.coach}
                    </Lien>
                  ) : null}
                </div>
              </article>

              <CarteProchaineCourse usagerId={usager.id} langue={langue} />

              {programme ? (
                <article className="seance-jour pile">
                  <p className="kicker">{t.programme.titre}</p>
                  <h2>{programme.titre}</h2>
                  <p className="small">{remplir(t.programme.texte, { pseudo: programme.coachPseudo })}</p>
                  <TexteMarkdown source={programme.contenu} />
                </article>
              ) : null}
            </div>
            <div className="pile">
              <article className="seance-jour pile">
                <h2>{t.volume.titre}</h2>
                <p className="chiffre chiffre--grand">{formaterKm(semaine?.distanceM ?? 0, langue)} km</p>
                {vise !== null && vise > 0 ? (
                  <div className="volume-piste" aria-hidden="true">
                    <span style={{ width: `${Math.min(100, Math.round((minutes / vise) * 100))}%` }} />
                  </div>
                ) : null}
                {sorties.length === 0 ? (
                  <p className="small">
                    {vise !== null && vise > 0 ? `${remplir(t.volume.avecObjectif, { minutes, vise })} ` : null}
                    {t.volume.vide}
                  </p>
                ) : (
                  <p className="small">
                    {vise !== null && vise > 0
                      ? remplir(t.volume.avecObjectif, { minutes, vise })
                      : remplir(t.volume.sansObjectif, { minutes })}{' '}
                    {accorder(t.volume.courses, semaine?.courses ?? 0, langue)}{' '}
                    {synthese.suffisant && synthese.charge !== null
                      ? remplir(t.volume.synthese, {
                          n: synthese.seancesRpe,
                          charge: formaterEntier(synthese.charge, langue),
                        })
                      : t.volume.insuffisant}{' '}
                    <Lien href="/mon-espace/pilotage">{t.volume.lien}</Lien>
                  </p>
                )}
              </article>

              <HistogrammeSemaine jours={joursSemaine} langue={langue} titre={t.semaineKm} vide={t.semaineKmVide} />

              <article className="seance-jour pile">
                <h2>{t.suivi.titre}</h2>
                {journalSansSuite ? <p>{t.suivi.vide}</p> : null}
                {tableau.profil && disciplineLibelle && niveauLibelle ? (
                  <p>{remplir(t.suivi.profil, { discipline: disciplineLibelle, niveau: niveauLibelle })}</p>
                ) : null}
                {tableau.profil ? (
                  <p>
                    {tableau.profil.objectif
                      ? remplir(t.suivi.objectif, { objectif: tableau.profil.objectif })
                      : t.suivi.sansObjectif}
                  </p>
                ) : null}
                {tableau.profil && tableau.profil.volumeHebdoMin > 0 ? (
                  <p>{remplir(t.suivi.volumeDeclare, { minutes: tableau.profil.volumeHebdoMin })}</p>
                ) : null}
                {tableau.profil?.disponibilites ? (
                  <p>{remplir(t.suivi.disponibilites, { texte: tableau.profil.disponibilites })}</p>
                ) : null}
                {tableau.profil?.historique ? (
                  <p>{remplir(t.suivi.historique, { texte: tableau.profil.historique })}</p>
                ) : null}
                {!profilPrioritaire ? (
                  <p className="small">
                    <Lien href="/mon-espace/onboarding">{t.suivi.lienProfil}</Lien>
                  </p>
                ) : null}
                {tableau.course ? (
                  <p>
                    {remplir(t.suivi.course, {
                      date: formaterDateLongue(tableau.course.date, langue),
                      km: formaterKm(tableau.course.distanceM, langue),
                    })}
                  </p>
                ) : null}
                {tableau.prochaine ? (
                  <p>
                    {remplir(t.suivi.prochaine, {
                      date: formaterDateLongue(tableau.prochaine.jour, langue),
                      titre: tableau.prochaine.titrePlan,
                    })}{' '}
                    <Lien href={`/mon-espace/plans/${tableau.prochaine.planId}`}>{t.suivi.prochaineLien}</Lien>
                  </p>
                ) : plans.length > 0 ? (
                  <p>{t.suivi.sansProchaine}</p>
                ) : null}
                {sorties.length > 0 ? (
                  <>
                    <p>
                      {remplir(t.suivi.mois, {
                        km: formaterKm(tableau.mois.metres, langue),
                        date: formaterDateLongue(tableau.mois.debut, langue),
                        minutes: Math.round(tableau.mois.dureeS / 60),
                        courses: accorder(t.volume.courses, tableau.mois.courses, langue),
                      })}
                    </p>
                    <p>
                      {tableau.progression.precedentMetres === null
                        ? progressionTexte
                        : remplir(progressionTexte, {
                            km: formaterKm(tableau.progression.metres, langue),
                            precedent: formaterKm(tableau.progression.precedentMetres, langue),
                          })}
                    </p>
                    <h3>{t.suivi.records}</h3>
                    {tableau.records.distance || tableau.records.duree || tableau.records.allure ? (
                      <ul>
                        {tableau.records.distance ? (
                          <li>
                            {remplir(t.suivi.recordDistance, {
                              titre: tableau.records.distance.titre,
                              km: formaterKm(tableau.records.distance.distanceM, langue),
                            })}
                          </li>
                        ) : null}
                        {tableau.records.duree ? (
                          <li>
                            {remplir(t.suivi.recordDuree, {
                              titre: tableau.records.duree.titre,
                              duree: formaterTemps(tableau.records.duree.dureeS),
                            })}
                          </li>
                        ) : null}
                        {tableau.records.allure ? (
                          <li>
                            {remplir(t.suivi.recordAllure, {
                              titre: tableau.records.allure.titre,
                              allure: tableau.records.allure.allure,
                            })}
                          </li>
                        ) : null}
                      </ul>
                    ) : (
                      <p>{t.suivi.sansRecord}</p>
                    )}
                    <p className="small">{t.suivi.reperes}</p>
                  </>
                ) : journalSansSuite ? null : (
                  <p>{t.suivi.sansSortie}</p>
                )}
                <p className="small">
                  <Lien href="/mon-espace/performance">{t.suivi.lienPerformance}</Lien>
                </p>
              </article>
            </div>
          </div>

          <div className="pile runax-aujourdhui-communaute">
            <CarteRecapEspace usagerId={usager.id} langue={langue} />
            <CarteChallengeEspace usagerId={usager.id} langue={langue} />
            <CarteClubsEspace usagerId={usager.id} langue={langue} />
            <CartePartenaireEspace usagerId={usager.id} langue={langue} />
          </div>

          <div className="pile runax-aujourdhui-grille">
            <article className="seance-jour pile">
              <h2>{t.bilan.titre}</h2>
              {bilanDuJour ? (
                <ul>
                  {bilanDuJour.fatigue !== null ? (
                    <li>{remplir(t.bilan.fatigueNotee, { n: bilanDuJour.fatigue })}</li>
                  ) : null}
                  {bilanDuJour.qualiteSommeil !== null ? (
                    <li>{remplir(t.bilan.qualiteNotee, { n: bilanDuJour.qualiteSommeil })}</li>
                  ) : null}
                  {bilanDuJour.sommeilMin !== null ? (
                    <li>
                      {remplir(t.bilan.dureeNotee, { duree: formaterDureeSommeil(bilanDuJour.sommeilMin, langue) })}
                    </li>
                  ) : null}
                  {bilanDuJour.note !== null ? <li className="texte-libre">{bilanDuJour.note}</li> : null}
                </ul>
              ) : null}
              <AccordRecuperation
                accordeLe={accordRecuperation ? formaterDateHeure(accordRecuperation.accordeLe, langue) : null}
                aJour={accordAJour}
                bilansGardes={bilans.length}
                suite={<FormulaireBilan bilan={bilanDuJour} />}
              />
              <p className="small">
                {remplir(t.bilan.resumeSommeil, { texte: libelleSommeil(bilans, aujourdhui, langue) })}
              </p>
              <p className="small">{t.bilan.reperes}</p>
              {accordRecuperation ? (
                <p className="small">
                  <Lien href="/mon-espace/recuperation">{t.bilan.lienRecuperation}</Lien>
                </p>
              ) : null}
            </article>
            <div className="grid grid--3 runax-aujourdhui-indicateurs">
              <article className="card">
                <h2 className="carte-titre">{t.sorties}</h2>
                <p className="num">{comptees.length}</p>
                <p className="small">{accorder(t.partagees, partagees, langue)}</p>
              </article>
              <article className="card">
                <h2 className="carte-titre">{t.distance}</h2>
                <p className="num">{formaterKm(distanceTotaleM, langue)} km</p>
              </article>
              <article className="card">
                <h2 className="carte-titre">{t.derniere}</h2>
                {derniere ? (
                  <>
                    <p>
                      <Lien href={`/mon-espace/sorties/${derniere.id}`}>{derniere.titre}</Lien>
                    </p>
                    <p className="small">{formaterDateLongue(derniere.date, langue)}</p>
                  </>
                ) : (
                  <p>{t.aucune}</p>
                )}
              </article>
            </div>
          </div>
          <p className="small">{t.communaute}</p>
        </div>
      </section>
    </>
  );
}
