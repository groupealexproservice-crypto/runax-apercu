import { Lien } from '@/components/i18n/Langue';
import { adresseObjectif, ListeObjectifs } from '@/components/objectifs/Objectifs';
import type { ObjectifConclu, Passeport } from '@/lib/career/carriere';
import { direEcart, enumerer, precisions, sourceDuResultat } from '@/lib/career/libelles';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { nomObjectif } from '@/lib/domain/objectifs';
import { nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesCarriere } from '@/lib/i18n/textes/carriere';
import type { SortieJournal } from '@/lib/serveur/journal';

interface Props {
  passeport: Passeport<SortieJournal>;
  langue: Locale;
}

/** La sortie d'où vient un chiffre : son titre, qui l'ouvre, et sa date si la ligne ne la dit pas déjà. */
function Origine({ sortie, langue, dejaDite }: { sortie: SortieJournal; langue: Locale; dejaDite?: string }) {
  return (
    <>
      <Lien href={`/mon-espace/sorties/${sortie.id}`}>{sortie.titre}</Lien>
      {sortie.date === dejaDite ? null : ` · ${formaterDateLongue(sortie.date, langue)}`}
    </>
  );
}

/** Meilleur temps de chaque distance, avec la sortie qui le prouve. */
export function Marques({ passeport: { marques, sansMarque }, langue }: Props) {
  const t = textesCarriere[langue];
  return (
    <section className="pile" aria-labelledby="marques">
      <h2 id="marques">{t.marques.titre}</h2>
      {marques.length === 0 ? (
        <p>{t.marques.aucune}</p>
      ) : (
        <ul className="passeport__marques">
          {marques.map(({ distance, sortie }) => (
            <li key={distance} className="passeport__marque">
              <h3 className="carte-titre">{nomDeDistance(distance, langue)}</h3>
              <p className="chiffre chiffre--grand">{formaterTemps(sortie.dureeS)}</p>
              <p>{precisions(sortie, langue)}</p>
              <p>
                <Origine sortie={sortie} langue={langue} />
              </p>
              <p className="small">{t.source.journal[sortie.origine]}</p>
            </li>
          ))}
        </ul>
      )}
      {marques.length > 0 && sansMarque.length > 0 ? (
        <p>{remplir(t.marques.absentes, { distances: enumerer(sansMarque, langue) })}</p>
      ) : null}
      <p className="small">{t.marques.regle}</p>
    </section>
  );
}

export function CoursesTerminees({ passeport: { courses }, langue, maintenant }: Props & { maintenant: Date }) {
  const t = textesCarriere[langue];
  const lue = new Map(courses.map((course) => [course.objectif.id, course]));
  const provenance = ({ id }: { id: string }) => {
    const course = lue.get(id);
    if (!course) return null;
    return (
      <p>
        {sourceDuResultat(course, langue) ?? t.courses.sansTemps}
        {course.sortie ? (
          <>
            {' '}
            · <Origine sortie={course.sortie} langue={langue} dejaDite={course.objectif.date} />
          </>
        ) : null}
      </p>
    );
  };
  return (
    <section className="pile" aria-labelledby="courses">
      <h2 id="courses">{t.courses.titre}</h2>
      {courses.length === 0 ? (
        <>
          <p>{t.courses.aucune}</p>
          <p>
            <Lien href="/mon-espace/objectifs">{t.courses.noter}</Lien>
          </p>
        </>
      ) : (
        <ListeObjectifs
          objectifs={courses.map(({ objectif }) => objectif)}
          sorties={Object.fromEntries(courses.flatMap(({ sortie }) => (sortie ? [[sortie.id, sortie]] : [])))}
          laboratoireId={null}
          langue={langue}
          maintenant={maintenant}
          complement={provenance}
        />
      )}
    </section>
  );
}

export function ObjectifsAtteints({ passeport: { atteints }, langue }: Props) {
  const t = textesCarriere[langue];
  const detail = ({ objectif, resultat }: ObjectifConclu<SortieJournal>) =>
    [
      objectif.nature === 'personnel' ? t.atteints.but : null,
      formaterDateLongue(objectif.date, langue),
      resultat.tempsS === null ? null : formaterTemps(resultat.tempsS),
      resultat.ecartS === null
        ? null
        : resultat.ecartS === 0
          ? t.atteints.juste
          : remplir(t.atteints.avance, { ecart: formaterTemps(-resultat.ecartS) }),
    ]
      .filter(Boolean)
      .join(' · ');
  return (
    <section className="pile" aria-labelledby="atteints">
      <h2 id="atteints">{t.atteints.titre}</h2>
      {atteints.length === 0 ? (
        <p>{t.atteints.aucun}</p>
      ) : (
        <ul className="pile">
          {atteints.map((conclu) => (
            <li key={conclu.objectif.id}>
              <Lien href={adresseObjectif(conclu.objectif.id)}>{nomObjectif(conclu.objectif, langue)}</Lien> ·{' '}
              {detail(conclu)}
              <br />
              <span className="small">{sourceDuResultat(conclu, langue)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

/** Une année par ligne, de la plus récente à la plus ancienne. */
export function Saisons({ passeport: { saisons, depuis }, langue }: Props) {
  const t = textesCarriere[langue].saisons;
  const c = t.colonnes;
  return (
    <section className="pile" aria-labelledby="saisons">
      <h2 id="saisons">{t.titre}</h2>
      <p className="small">
        {t.regle} {depuis ? remplir(t.depuis, { date: formaterDateLongue(depuis, langue) }) : null}
      </p>
      <ul className="passeport__saisons">
        {saisons.map(({ annee, enCours, courues, coursesTerminees, objectifsAtteints }) => (
          <li key={annee} className="pile">
            <h3 className="carte-titre">
              {annee}
              {enCours ? `, ${t.enCours}` : null}
            </h3>
            {courues ? null : <p>{t.absent}</p>}
            <dl className="carte-sortie__chiffres">
              {[
                ...(courues
                  ? [
                      [c.sorties, formaterEntier(courues.sorties, langue)],
                      [c.km, formaterKm(courues.metres, langue)],
                      [c.temps, formaterTemps(courues.dureeS)],
                      [c.jours, formaterEntier(courues.jours, langue)],
                      [c.plusLongue, `${formaterKm(courues.plusLongue.distanceM, langue)} km`],
                    ]
                  : []),
                [c.courses, formaterEntier(coursesTerminees, langue)],
                [c.atteints, formaterEntier(objectifsAtteints, langue)],
              ].map(([nom, valeur]) => (
                <div key={nom}>
                  <dt>{nom}</dt>
                  <dd>{valeur}</dd>
                </div>
              ))}
            </dl>
            {courues ? (
              <p>
                <Lien href={`/mon-espace/recap/${annee}`}>{remplir(t.recap, { annee })}</Lien>
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

/** Le meilleur temps de chaque saison, distance par distance. */
export function Progression({ passeport: { progression }, langue }: Props) {
  const t = textesCarriere[langue].progression;
  const c = t.colonnes;
  return (
    <section className="pile" aria-labelledby="progression">
      <h2 id="progression">{t.titre}</h2>
      <p>{progression.length === 0 ? t.aucune : t.regle}</p>
      {progression.map(({ distance, saisons }) => (
        <div
          key={distance}
          className="table-wrap"
          tabIndex={0}
          role="region"
          aria-labelledby={`progression-${distance}`}
        >
          <table className="table table--dates">
            <caption id={`progression-${distance}`}>{nomDeDistance(distance, langue)}</caption>
            <thead>
              <tr>
                {[c.saison, c.temps, c.ecart, c.jour].map((nom) => (
                  <th key={nom} scope="col">
                    {nom}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {saisons.map(({ annee, sortie, ecartS }) => (
                <tr key={annee}>
                  <th scope="row">{annee}</th>
                  <td>{formaterTemps(sortie.dureeS)}</td>
                  <td>{ecartS === null ? t.premiere : direEcart(ecartS, langue)}</td>
                  <td>
                    <Lien href={`/mon-espace/sorties/${sortie.id}`}>{formaterDateLongue(sortie.date, langue)}</Lien>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ))}
    </section>
  );
}

/** D'où viennent les lignes, et ce que RUNAX ne peut pas dire. */
export function Sources({ langue }: { langue: Locale }) {
  const t = textesCarriere[langue].sources;
  return (
    <section className="pile" aria-labelledby="sources">
      <h2 id="sources">{t.titre}</h2>
      <ul>
        <li>{t.journal}</li>
        <li>{t.saisie}</li>
        <li>{t.officielle}</li>
      </ul>
      <p>
        <strong>{t.rien}</strong>
      </p>
    </section>
  );
}

/** Le document à télécharger, avec ce qu'il ne contient pas. */
export function Emporter({ horsDocument, adresse, langue }: { horsDocument: number; adresse: string; langue: Locale }) {
  const t = textesCarriere[langue].fichier;
  return (
    <section className="pile" aria-labelledby="emporter">
      <h2 id="emporter">{t.titre}</h2>
      <p>{t.texte}</p>
      {horsDocument > 0 ? <p className="callout">{accorder(t.strava, horsDocument, langue)}</p> : null}
      <div className="btn-row">
        <a className="btn btn--primary" href={adresse} download>
          {t.bouton}
        </a>
      </div>
    </section>
  );
}
