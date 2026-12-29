import type { CSSProperties } from 'react';
import { Lien } from '@/components/i18n/Langue';
import {
  formaterDureeSommeil,
  NIVEAUX_FATIGUE,
  NIVEAUX_SOMMEIL,
  type BilanRecuperation,
} from '@/lib/domain/recuperation';
import {
  PERIODES_RECUPERATION,
  REPONSES_POUR_MOYENNE,
  type MesureRecuperation,
  type MoyenneDeclaree,
  type TendanceRecuperation,
} from '@/lib/domain/tendance-recuperation';
import { bornesSansRedite, formaterDateLongue, premierDuMois } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRecuperation } from '@/lib/i18n/textes/recuperation';

/**
 * Bilans déclarés par la personne, dans le temps : moyennes par sept jours, puis un jour par ligne. Le nombre et le mot
 * sont toujours écrits ; le trait placé dessous n'est là que pour l'œil. Aucune couleur ne juge une réponse.
 */
interface Props {
  tendance: TendanceRecuperation;
  langue: Locale;
}

const QUESTIONS = ['fatigue', 'sommeilMin', 'qualiteSommeil'] as const satisfies readonly MesureRecuperation[];

/** Premier et dernier jour de la période, en toutes lettres. */
const bornesDe = ({ jours }: TendanceRecuperation, langue: Locale) =>
  bornesSansRedite(jours.at(-1)?.date ?? '', jours[0]?.date ?? '', langue);

/** « mar. 29 déc. » : l'année est dans la légende du tableau. Le jour et le mois ne se séparent pas en fin de ligne. */
function jourCourt(date: string, langue: Locale): string {
  const format = new Intl.DateTimeFormat(intlLocale[langue], {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
  return premierDuMois(format.format(new Date(`${date}T00:00:00Z`)), langue).replace(/ (?=\S+$)/, '\u00a0');
}

/** Une réponse avec les mots du formulaire : « 3 · modérée », « 7 h 30 ». */
function direReponse(question: MesureRecuperation, valeur: number, langue: Locale): string {
  if (question === 'sommeilMin') return formaterDureeSommeil(valeur, langue);
  const niveaux = question === 'fatigue' ? NIVEAUX_FATIGUE[langue] : NIVEAUX_SOMMEIL[langue];
  return `${valeur} · ${niveaux[valeur - 1] ?? ''}`;
}

function direMoyenne(question: MesureRecuperation, valeur: number, langue: Locale): string {
  if (question === 'sommeilMin') return formaterDureeSommeil(Math.round(valeur), langue);
  const decimale = new Intl.NumberFormat(intlLocale[langue], { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  return remplir(textesRecuperation[langue].moyennes.surCinq, { valeur: decimale.format(valeur) });
}

/** Un lien par période : le clavier et un navigateur sans script l'ouvrent aussi. */
export function ChoixPeriode({ tendance: { periode }, langue }: Props) {
  const t = textesRecuperation[langue];
  return (
    <nav className="btn-row" aria-label={t.periode}>
      {PERIODES_RECUPERATION.map((jours) => (
        <Lien
          key={jours}
          className="btn btn--ghost"
          href={`/mon-espace/recuperation?jours=${jours}`}
          aria-current={jours === periode ? 'page' : undefined}
        >
          {remplir(t.duree, { n: jours })}
        </Lien>
      ))}
    </nav>
  );
}

function Moyenne({ question, lue, langue }: { question: MesureRecuperation; lue: MoyenneDeclaree; langue: Locale }) {
  const t = textesRecuperation[langue].moyennes;
  if (lue.valeur === null) {
    return <span className="fine">{lue.reponses === 0 ? t.aucune : accorder(t.trop, lue.reponses, langue)}</span>;
  }
  return (
    <>
      <strong>{direMoyenne(question, lue.valeur, langue)}</strong>
      <br />
      <span className="fine">{accorder(t.reponses, lue.reponses, langue)}</span>
    </>
  );
}

function Moyennes({ tendance, langue }: Props) {
  const t = textesRecuperation[langue];
  const { semaines } = tendance;
  const possible = semaines.some(({ moyennes }) => QUESTIONS.some((question) => moyennes[question].valeur !== null));
  return (
    <section className="pile" aria-labelledby="moyennes">
      <h2 id="moyennes">{t.moyennes.titre}</h2>
      {possible ? (
        <>
          <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="moyennes-legende">
            <table className="table table--dates table--recuperation">
              <caption id="moyennes-legende">{remplir(t.moyennes.legende, bornesDe(tendance, langue))}</caption>
              <thead>
                <tr>
                  <th scope="col">{t.moyennes.semaine}</th>
                  {QUESTIONS.map((question) => (
                    <th key={question} scope="col">
                      {t.questions[question]}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {semaines.map(({ debut, fin, moyennes }) => (
                  <tr key={fin}>
                    <th scope="row">{remplir(t.bornes, bornesSansRedite(debut, fin, langue))}</th>
                    {QUESTIONS.map((question) => (
                      <td key={question}>
                        <Moyenne question={question} lue={moyennes[question]} langue={langue} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="small">{remplir(t.moyennes.regle, { n: REPONSES_POUR_MOYENNE })}</p>
        </>
      ) : (
        <p>{remplir(t.moyennes.impossible, { n: REPONSES_POUR_MOYENNE })}</p>
      )}
    </section>
  );
}

function Reponses({ bilan, plusLongue, langue }: { bilan: BilanRecuperation; plusLongue: number; langue: Locale }) {
  return QUESTIONS.map((question) => {
    const valeur = bilan[question];
    if (valeur === null) {
      return (
        <td key={question} className="fine">
          {textesEspace[langue].tableau.bilan.sansReponse}
        </td>
      );
    }
    const part = valeur / (question === 'sommeilMin' ? plusLongue : 5);
    return (
      <td key={question}>
        {direReponse(question, valeur, langue)}
        <span className="trait" aria-hidden="true">
          <span style={{ '--part': part } as CSSProperties} />
        </span>
      </td>
    );
  });
}

function JourParJour({ tendance, langue }: Props) {
  const t = textesRecuperation[langue];
  const { periode, jours, remplis } = tendance;
  const plusLongue = Math.max(1, ...jours.map(({ bilan }) => bilan?.sommeilMin ?? 0));
  const notes = jours.flatMap(({ date, bilan }) => (bilan?.note ? [{ date, note: bilan.note }] : []));
  return (
    <section className="pile" aria-labelledby="jours">
      <h2 id="jours">{t.jours.titre}</h2>
      <p>{remplir(accorder(t.jours.remplis, remplis, langue), { total: periode })}</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="jours-legende">
        <table className="table table--dates table--recuperation">
          <caption id="jours-legende">{remplir(t.jours.legende, bornesDe(tendance, langue))}</caption>
          <thead>
            <tr>
              <th scope="col">{t.jours.jour}</th>
              {QUESTIONS.map((question) => (
                <th key={question} scope="col">
                  {t.questions[question]}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {jours.map(({ date, bilan }) => (
              <tr key={date}>
                <th scope="row">
                  <time dateTime={date}>{jourCourt(date, langue)}</time>
                </th>
                {bilan ? (
                  <Reponses bilan={bilan} plusLongue={plusLongue} langue={langue} />
                ) : (
                  <td colSpan={QUESTIONS.length} className="fine">
                    {t.jours.aucun}
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">
        {t.jours.echelles} {t.jours.traits}
      </p>
      {notes.length > 0 ? (
        <details className="signalement">
          <summary>{accorder(t.notes, notes.length, langue)}</summary>
          <ul>
            {notes.map(({ date, note }) => (
              <li key={date}>
                <strong>{formaterDateLongue(date, langue)}</strong>
                <p className="texte-libre">{note}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

/** Sept jours : chaque jour, puis leur moyenne. Vingt-huit : les quatre moyennes, puis le détail. */
export function Bilans({ tendance, langue }: Props) {
  const moyennes = <Moyennes tendance={tendance} langue={langue} />;
  const jours = <JourParJour tendance={tendance} langue={langue} />;
  return tendance.semaines.length > 1 ? (
    <>
      {moyennes}
      {jours}
    </>
  ) : (
    <>
      {jours}
      {moyennes}
    </>
  );
}

/** Ce que la page ne dit pas, qui d'autre en voit quoi, et où retirer son accord. */
export function Savoir({ langue }: { langue: Locale }) {
  const t = textesRecuperation[langue].savoir;
  return (
    <section className="pile" aria-labelledby="savoir">
      <h2 id="savoir">{t.titre}</h2>
      <ul>
        {t.points.map((point) => (
          <li key={point}>{point}</li>
        ))}
      </ul>
      <p>
        <Lien href="/mon-espace/confidentialite">{t.reglages}</Lien>
      </p>
    </section>
  );
}
