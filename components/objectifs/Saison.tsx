import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { Lien } from '@/components/i18n/Langue';
import { nomObjectif, type Objectif } from '@/lib/domain/objectifs';
import { conflitsDeSaison, semaineDAvant } from '@/lib/domain/saison';
import { dateDuJour, formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesCalendrier } from '@/lib/i18n/textes/calendrier';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { textesSeances } from '@/lib/i18n/textes/seances';
import type { EntreeCalendrier } from '@/lib/serveur/calendrier';
import { adresseObjectif, ListeObjectifs } from './Objectifs';

type Seance = Extract<EntreeCalendrier, { type: 'plan' | 'repetitions' | 'seance' }>;
type Course = Extract<EntreeCalendrier, { type: 'course' | 'but' }>;

const estSeance = (e: EntreeCalendrier): e is Seance =>
  e.type === 'plan' || e.type === 'repetitions' || e.type === 'seance';
const estObjectif = (e: EntreeCalendrier): e is Course => e.type === 'course' || e.type === 'but';

/** Nom d'une séance : celui du plan, dans sa langue, ou ses répétitions. */
export function NomDeSeance({ seance, langue }: { seance: Seance; langue: Locale }) {
  if (seance.type === 'plan') {
    return <TexteDuPlan texte={seance.titre} langue={seance.plan.langue} languePage={langue} />;
  }
  if (seance.type === 'repetitions') {
    const { repetitions } = textesSeances[langue].seances;
    return <>{remplir(accorder(repetitions, seance.nombre, langue), { metres: seance.metres })}</>;
  }
  return <>{textesCalendrier[langue].seance}</>;
}

/** Ce qui se contredit autour des courses : le jour, ce qui s'y trouve et la règle. Rien sans conflit. */
export function AVerifier({ entrees, langue }: { entrees: readonly EntreeCalendrier[]; langue: Locale }) {
  const t = textesCalendrier[langue].verifier;
  const conflits = conflitsDeSaison(
    entrees.filter(estObjectif).filter((e) => e.type === 'course'),
    entrees.filter(estSeance),
  );
  if (conflits.length === 0) return null;
  return (
    <section className="pile" aria-labelledby="a-verifier">
      <h2 id="a-verifier">{t.titre}</h2>
      <ul className="saison__conflits">
        {conflits.map((conflit) => (
          <li key={`${conflit.regle}-${conflit.date}`} className="callout pile">
            <h3>{t.regles[conflit.regle].titre}</h3>
            <p>
              <time dateTime={conflit.date}>{formaterDateLongue(conflit.date, langue)}</time>
            </p>
            <ul>
              {conflit.regle === 'memeJour'
                ? null
                : conflit.seances.map((seance) => (
                    <li key={seance.id}>
                      {seance.type === 'seance' ? (
                        <NomDeSeance seance={seance} langue={langue} />
                      ) : (
                        <Lien href={`/mon-espace/plans/${seance.plan.id}`}>
                          <NomDeSeance seance={seance} langue={langue} />
                        </Lien>
                      )}
                    </li>
                  ))}
              {conflit.courses.map((course) => (
                <li key={course.id}>
                  <Lien href={adresseObjectif(course.id)}>{nomObjectif(course, langue)}</Lien> ·{' '}
                  {textesObjectifs[langue].priorites[course.priorite]}
                </li>
              ))}
            </ul>
            <p className="small">{t.regles[conflit.regle].texte}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Les objectifs à venir, du plus proche au plus lointain, avec ce qui est prévu la semaine d'avant chaque course. */
export function ObjectifsDeLaSaison({
  entrees,
  langue,
  maintenant,
}: {
  entrees: readonly EntreeCalendrier[];
  langue: Locale;
  maintenant: Date;
}) {
  const t = textesCalendrier[langue];
  const objectifs = entrees.filter(estObjectif);
  const seances = entrees.filter(estSeance);
  const avant = (objectif: Objectif) => {
    const semaine = objectif.nature === 'course' ? semaineDAvant(objectif.date, seances, dateDuJour(maintenant)) : null;
    if (!semaine) return null;
    const { debut, fin, entamee, dures } = semaine;
    const jour = (date: string) => formaterDateLongue(date, langue);
    return (
      <p>
        {entamee ? t.saison.dIci : remplir(t.saison.avant, { debut: jour(debut), fin: jour(fin) })}{' '}
        {semaine.seances.length === 0 ? t.saison.rien : accorder(t.saison.seances, semaine.seances.length, langue)}
        {dures > 0 ? `, ${accorder(t.saison.dures, dures, langue)}` : null}.
      </p>
    );
  };
  return (
    <section className="pile" aria-labelledby="saison">
      <h2 id="saison">{t.saison.titre}</h2>
      {objectifs.length === 0 ? (
        <p>{t.saison.aucun}</p>
      ) : (
        <ListeObjectifs
          objectifs={objectifs}
          sorties={{}}
          laboratoireId={null}
          langue={langue}
          maintenant={maintenant}
          aVenir
          complement={avant}
        />
      )}
      {objectifs.some((objectif) => objectif.nature === 'course') ? (
        <details className="signalement">
          <summary>{t.verifier.methode.titre}</summary>
          <div className="pile">
            <p>{t.verifier.methode.texte}</p>
            <p>{t.verifier.methode.limite}</p>
          </div>
        </details>
      ) : null}
    </section>
  );
}
