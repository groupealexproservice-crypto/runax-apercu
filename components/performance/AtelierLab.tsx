'use client';

import { useActionState, useId } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte, ChampZone, MessageForm } from '@/components/ui/Champs';
import {
  enregistrerCourseAthlete,
  enregistrerPrevuAthlete,
  enregistrerProfilAthlete,
  enregistrerSelectionAthlete,
  enregistrerTestAthlete,
} from '@/lib/actions/performance-lab';
import { formaterKm } from '@/lib/domain/formats';
import { DISCIPLINES, OBJECTIF_MAX } from '@/lib/domain/onboarding';
import { DISTANCES_COURSE_LAB } from '@/lib/domain/saisie-lab';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { MesuresLab, type MesureLabVue } from '@/components/performance/MesuresLab';
import { PROTOCOLES_TEST } from '@/lib/performance-lab/essais';
import { comparerResultat, lirePassagesStockes } from '@/lib/performance-lab/race';

export interface SortiePartageable {
  id: string;
  date: string;
  titre: string;
  distanceM: number;
}

export function AtelierLab({
  aujourdhui,
  profil,
  prevus,
  course,
  tests,
  mesures,
  selection,
  sorties,
  suiviActif,
}: {
  aujourdhui: string;
  profil: { discipline: string | null; objectif: string | null } | null;
  prevus: { id: string; date: string; dureeS: number; distanceM: number | null }[];
  course: {
    date: string;
    distanceM: number;
    objectifS: number | null;
    resultatS: number | null;
    passages: object | null;
  } | null;
  tests: {
    id: string;
    date: string;
    protocole: string;
    distanceM: number;
    dureeS: number;
    valideHumain: boolean;
  }[];
  mesures: MesureLabVue[];
  selection: readonly string[];
  sorties: SortiePartageable[];
  suiviActif: boolean;
}) {
  const langue = useLangue();
  const t = textesPerformance[langue].atelier;
  const id = useId();
  const [etatProfil, actionProfil, profilEnCours] = useActionState(enregistrerProfilAthlete, {});
  const [etatPrevu, actionPrevu, prevuEnCours] = useActionState(enregistrerPrevuAthlete, {});
  const [etatCourse, actionCourse, courseEnCours] = useActionState(enregistrerCourseAthlete, {});
  const [etatTest, actionTest, testEnCours] = useActionState(enregistrerTestAthlete, {});
  const [etatPartage, actionPartage, partageEnCours] = useActionState(enregistrerSelectionAthlete, {});
  const eProfil = etatProfil.erreurs ?? {};
  const ePrevu = etatPrevu.erreurs ?? {};
  const eCourse = etatCourse.erreurs ?? {};
  const eTest = etatTest.erreurs ?? {};
  const disciplines = [
    { valeur: '', libelle: t.disciplineVide },
    ...DISCIPLINES.map((discipline) => ({
      valeur: discipline.id,
      libelle: langue === 'en' ? discipline.libelleEn : discipline.libelle,
    })),
  ];
  const distances = [
    { valeur: String(DISTANCES_COURSE_LAB[0]), libelle: t.distancesCourse.dix },
    { valeur: String(DISTANCES_COURSE_LAB[1]), libelle: t.distancesCourse.semi },
    { valeur: String(DISTANCES_COURSE_LAB[2]), libelle: t.distancesCourse.marathon },
  ];

  return (
    <div className="pile">
      <h2>{t.titre}</h2>
      <p>{t.lead}</p>

      <section className="panel pile" aria-labelledby={`${id}-profil`}>
        <h3 id={`${id}-profil`}>{t.profilTitre}</h3>
        <p>{t.profilLead}</p>
        {profil && (profil.discipline || profil.objectif) ? (
          <p>{ligneProfilAffichee(t, profil, langue)}</p>
        ) : (
          <p>{t.aucunProfil}</p>
        )}
        <form action={actionProfil} className="form" noValidate>
          <ChampChoix
            id={`${id}-profil-discipline`}
            nom="discipline"
            label={t.discipline}
            defaut={etatProfil.valeurs?.discipline ?? profil?.discipline ?? ''}
            options={disciplines}
            erreur={eProfil.discipline}
          />
          <ChampTexte
            id={`${id}-profil-objectif`}
            nom="objectif"
            label={t.objectifLab}
            indice={t.objectifIndice}
            defaut={etatProfil.valeurs?.objectif ?? profil?.objectif ?? undefined}
            erreur={eProfil.objectif}
            maxLength={OBJECTIF_MAX}
            autoComplete="off"
          />
          <button type="submit" className="btn btn--primary" disabled={profilEnCours}>
            {t.enregistrerProfil}
          </button>
          <MessageForm etat={etatProfil} id={`${id}-profil-message`} />
        </form>
      </section>

      <section className="panel pile" aria-labelledby={`${id}-prevu`}>
        <h3 id={`${id}-prevu`}>{t.prevuTitre}</h3>
        {prevus.length === 0 ? (
          <p>{t.aucunPrevu}</p>
        ) : (
          <ul>
            {prevus.map((prevu) => (
              <li key={prevu.id}>
                {prevu.distanceM === null
                  ? remplir(t.lignePrevuSansKm, {
                      date: formaterDateLongue(prevu.date, langue),
                      temps: formaterTemps(prevu.dureeS),
                    })
                  : remplir(t.lignePrevu, {
                      date: formaterDateLongue(prevu.date, langue),
                      temps: formaterTemps(prevu.dureeS),
                      km: formaterKm(prevu.distanceM, langue),
                    })}
              </li>
            ))}
          </ul>
        )}
        <form action={actionPrevu} className="form" noValidate>
          <ChampTexte
            id={`${id}-prevu-date`}
            nom="date"
            type="date"
            label={t.date}
            requis
            defaut={etatPrevu.valeurs?.date ?? aujourdhui}
            erreur={ePrevu.date}
          />
          <ChampTexte
            id={`${id}-prevu-duree`}
            nom="duree"
            label={t.duree}
            requis
            defaut={etatPrevu.valeurs?.duree}
            erreur={ePrevu.duree}
            autoComplete="off"
          />
          <ChampTexte
            id={`${id}-prevu-km`}
            nom="km"
            label={t.km}
            indice={t.kmIndice}
            defaut={etatPrevu.valeurs?.km}
            erreur={ePrevu.km}
            inputMode="decimal"
            autoComplete="off"
          />
          <button type="submit" className="btn btn--primary" disabled={prevuEnCours}>
            {t.enregistrerPrevu}
          </button>
          <MessageForm etat={etatPrevu} id={`${id}-prevu-message`} />
        </form>
      </section>

      <section className="panel pile" aria-labelledby={`${id}-course`}>
        <h3 id={`${id}-course`}>{t.courseTitre}</h3>
        {course ? (
          <p>
            {remplir(t.ligneCourse, {
              date: formaterDateLongue(course.date, langue),
              km: formaterKm(course.distanceM, langue),
            })}
            {course.objectifS === null
              ? null
              : ` · ${remplir(t.courseObjectif, { temps: formaterTemps(course.objectifS) })}`}
            {course.resultatS === null
              ? null
              : ` · ${remplir(t.courseResultat, { temps: formaterTemps(course.resultatS) })}`}
          </p>
        ) : (
          <p>{t.aucuneCourse}</p>
        )}
        <form action={actionCourse} className="form" noValidate>
          <ChampTexte
            id={`${id}-course-date`}
            nom="date"
            type="date"
            label={t.date}
            requis
            defaut={etatCourse.valeurs?.date ?? course?.date ?? aujourdhui}
            erreur={eCourse.date}
          />
          <ChampChoix
            id={`${id}-course-distance`}
            nom="distance"
            label={t.distance}
            requis
            defaut={
              etatCourse.valeurs?.distance ?? (course ? String(course.distanceM) : String(DISTANCES_COURSE_LAB[0]))
            }
            options={distances}
            erreur={eCourse.distance}
          />
          <ChampTexte
            id={`${id}-course-objectif`}
            nom="objectif"
            label={t.objectif}
            defaut={etatCourse.valeurs?.objectif ?? (course?.objectifS ? formaterTemps(course.objectifS) : undefined)}
            erreur={eCourse.objectif}
            autoComplete="off"
          />
          <ChampTexte
            id={`${id}-course-resultat`}
            nom="resultat"
            label={t.resultat}
            defaut={etatCourse.valeurs?.resultat ?? (course?.resultatS ? formaterTemps(course.resultatS) : undefined)}
            erreur={eCourse.resultat}
            autoComplete="off"
          />
          <button type="submit" className="btn btn--primary" disabled={courseEnCours}>
            {t.enregistrerCourse}
          </button>
          <MessageForm etat={etatCourse} id={`${id}-course-message`} />
        </form>
        {course ? <PassagesCourse course={course} t={t} langue={langue} /> : null}
      </section>

      <MesuresLab aujourdhui={aujourdhui} mesures={mesures} />

      <section className="panel pile" aria-labelledby={`${id}-test`}>
        <h3 id={`${id}-test`}>{t.testTitre}</h3>
        {tests.length === 0 ? (
          <p>{t.aucunTest}</p>
        ) : (
          <ul>
            {tests.map((test) => (
              <li key={test.id}>
                {ligneTestAffichee(
                  t,
                  formaterDateLongue(test.date, langue),
                  t.protocoles[test.protocole as keyof typeof t.protocoles] ?? test.protocole,
                  formaterKm(test.distanceM, langue),
                  formaterTemps(test.dureeS),
                )}{' '}
                {test.valideHumain ? t.testValide : t.testNonValide}
              </li>
            ))}
          </ul>
        )}
        <form action={actionTest} className="form" noValidate>
          <ChampChoix
            id={`${id}-test-protocole`}
            nom="protocole"
            label={t.protocole}
            requis
            defaut={etatTest.valeurs?.protocole ?? '10km'}
            options={PROTOCOLES_TEST.map((protocole) => ({ valeur: protocole, libelle: t.protocoles[protocole] }))}
            erreur={eTest.protocole}
          />
          <ChampTexte
            id={`${id}-test-date`}
            nom="date"
            type="date"
            label={t.date}
            requis
            defaut={etatTest.valeurs?.date ?? aujourdhui}
            erreur={eTest.date}
          />
          <ChampTexte
            id={`${id}-test-km`}
            nom="km"
            label={t.kmTest}
            requis
            defaut={etatTest.valeurs?.km}
            erreur={eTest.km}
            inputMode="decimal"
            autoComplete="off"
          />
          <ChampTexte
            id={`${id}-test-duree`}
            nom="duree"
            label={t.dureeTest}
            requis
            defaut={etatTest.valeurs?.duree}
            erreur={eTest.duree}
            autoComplete="off"
          />
          <ChampZone
            id={`${id}-test-contexte`}
            nom="contexte"
            label={t.contexte}
            defaut={etatTest.valeurs?.contexte}
            maxLength={500}
          />
          <button type="submit" className="btn btn--primary" disabled={testEnCours}>
            {t.enregistrerTest}
          </button>
          <MessageForm etat={etatTest} id={`${id}-test-message`} />
        </form>
      </section>

      <section className="panel pile" aria-labelledby={`${id}-partage`}>
        <h3 id={`${id}-partage`}>{t.partageTitre}</h3>
        <p>{t.partageLead}</p>
        {!suiviActif ? (
          <p>{t.sansCoach}</p>
        ) : sorties.length === 0 ? (
          <p>{t.aucunPartage}</p>
        ) : (
          <form action={actionPartage} className="form">
            <ul className="liste-simple">
              {sorties.map((sortie) => (
                <li key={sortie.id}>
                  <label>
                    <input
                      type="checkbox"
                      name="sortieId"
                      value={sortie.id}
                      defaultChecked={selection.includes(sortie.id)}
                    />{' '}
                    {formaterDateLongue(sortie.date, langue)} · {sortie.titre} · {formaterKm(sortie.distanceM, langue)}{' '}
                    km
                  </label>
                </li>
              ))}
            </ul>
            <button type="submit" className="btn btn--primary" disabled={partageEnCours}>
              {t.enregistrerPartage}
            </button>
            <MessageForm etat={etatPartage} id={`${id}-partage-message`} />
          </form>
        )}
      </section>
    </div>
  );
}

function PassagesCourse({
  course,
  t,
  langue,
}: {
  course: {
    date: string;
    distanceM: number;
    objectifS: number | null;
    resultatS: number | null;
    passages: object | null;
  };
  t: (typeof textesPerformance)['fr']['atelier'];
  langue: Locale;
}) {
  const passages = lirePassagesStockes(course.passages);
  const comparaison = comparerResultat(course);
  const legende = useId();
  return (
    <div className="pile">
      <h4 id={legende}>{t.passagesTitre}</h4>
      <p>{t.passagesLead}</p>
      {comparaison.deltaS === null ? null : (
        <p>
          {comparaison.deltaS === 0
            ? t.resultatEgal
            : comparaison.deltaS > 0
              ? remplir(t.resultatPlusLent, { delta: formaterTemps(comparaison.deltaS) })
              : remplir(t.resultatPlusRapide, { delta: formaterTemps(-comparaison.deltaS) })}
        </p>
      )}
      {passages.length === 0 ? (
        <p>{t.sansPassages}</p>
      ) : (
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={legende}>
          <table className="table table--dates">
            <caption className="visually-hidden">{t.passagesTitre}</caption>
            <thead>
              <tr>
                <th scope="col">{t.passagesKm}</th>
                <th scope="col">{t.passagesTemps}</th>
              </tr>
            </thead>
            <tbody>
              {passages.map((passage) => (
                <tr key={passage.km}>
                  <th scope="row">{formaterKm(passage.km * 1000, langue)}</th>
                  <td>{formaterTemps(passage.tempsCumule)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

function ligneProfilAffichee(
  t: (typeof textesPerformance)['fr']['atelier'],
  profil: { discipline: string | null; objectif: string | null },
  langue: Locale,
): string {
  const discipline = DISCIPLINES.find((item) => item.id === profil.discipline);
  const libelle = discipline ? (langue === 'en' ? discipline.libelleEn : discipline.libelle) : profil.discipline;
  if (libelle && profil.objectif) return remplir(t.ligneProfil, { discipline: libelle, objectif: profil.objectif });
  if (libelle) return remplir(t.ligneProfilSansObjectif, { discipline: libelle });
  return remplir(t.ligneProfilSansDiscipline, { objectif: profil.objectif ?? '' });
}

/** Évite « 10 km · 10 km » quand le protocole dit déjà la distance. */
function ligneTestAffichee(
  t: (typeof textesPerformance)['fr']['atelier'],
  date: string,
  protocole: string,
  km: string,
  temps: string,
): string {
  const distance = protocole.replaceAll('\u00a0', ' ') === `${km} km` ? '' : ` · ${km} km`;
  return `${date} · ${protocole}${distance} · ${temps}`;
}
