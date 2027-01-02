import type { CSSProperties, ReactNode } from 'react';
import { ImageRecap } from './ImageRecap';
import { dureeEnClair, joursEnClair, nomDeBarre, nomDePeriode, phraseDuRepere, sortiesEnClair } from './libelles';
import { periodeEnClair } from '@/components/campagnes/libelles';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { lundiDe } from '@/lib/domain/performance';
import type { Recap } from '@/lib/domain/recap';
import { ajouterJoursIso, formaterDateLongue } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesRecap } from '@/lib/i18n/textes/recap';
import type { RecapLu } from '@/lib/serveur/recap';

/** Pages d'un récap (docs/recap.md), dans l'ordre. Celle des repères n'existe que s'il y en a. */
export type NomDePage = 'total' | 'jours' | 'barres' | 'reperes' | 'comparaison' | 'image';

export function pagesDuRecap({ recap, challenges }: RecapLu): NomDePage[] {
  const reperes: NomDePage[] = recap.reperes.length + challenges.length > 0 ? ['reperes'] : [];
  return ['total', 'jours', 'barres', ...reperes, 'comparaison', 'image'];
}

interface Partie {
  recap: Recap;
  langue: Locale;
}

/** Le journal commence pendant la période : ce qui vient d'avant n'est pas zéro, il n'est pas connu. */
function Depuis({ date, langue }: { date: string | null; langue: Locale }) {
  if (date === null) return null;
  return <p className="small">{remplir(textesRecap[langue].depuis, { date: formaterDateLongue(date, langue) })}</p>;
}

function Total({ recap: { totaux, plusLongue, autres, regularite }, langue }: Partie) {
  const t = textesRecap[langue].total;
  return (
    <>
      <p className="recap__chiffre num">{remplir(t.km, { km: formaterKm(totaux.metres, langue) })}</p>
      <ul className="recap__faits">
        <li>{sortiesEnClair(totaux.sorties, langue)}</li>
        <li>{remplir(t.temps, { duree: dureeEnClair(totaux.dureeS, langue) })}</li>
        {totaux.denivele ? (
          <li>
            {remplir(accorder(t.denivele, totaux.denivele.sorties, langue), {
              m: formaterEntier(totaux.denivele.metres, langue),
            })}
          </li>
        ) : null}
        {plusLongue ? (
          <li>
            {texteRiche(
              remplir(totaux.sorties === 1 ? t.seule : t.plusLongue, {
                km: formaterKm(plusLongue.distanceM, langue),
                date: formaterDateLongue(plusLongue.date, langue),
              }),
              { lien: (contenu) => <Lien href={`/mon-espace/sorties/${plusLongue.id}`}>{contenu}</Lien> },
            )}
          </li>
        ) : null}
      </ul>
      {autres.seances > 0 ? (
        <p className="small">
          {remplir(accorder(t.autres, autres.seances, langue), { duree: dureeEnClair(autres.dureeS, langue) })}
        </p>
      ) : null}
      <Depuis date={regularite.depuis} langue={langue} />
    </>
  );
}

const SEPT = [0, 1, 2, 3, 4, 5, 6] as const;

/** Sept couloirs, du lundi au dimanche, et une colonne par semaine : un jour couru prend la couleur du tartan. */
function Couloirs({ recap, langue }: Partie) {
  const t = textesRecap[langue].jours;
  const { periode, joursCourus, jusquAu, regularite } = recap;
  const courus = new Set(joursCourus);
  const premierJour = regularite.depuis ?? periode.debut;
  const semaines: string[] = [];
  for (let lundi = lundiDe(periode.debut) ?? periode.debut; lundi <= periode.fin; lundi = ajouterJoursIso(lundi, 7)) {
    semaines.push(lundi);
  }
  const etat = (jour: string) => {
    if (jour < periode.debut || jour > periode.fin) return 'hors';
    if (courus.has(jour)) return 'couru';
    return jour > jusquAu || jour < premierJour ? 'attente' : 'repos';
  };
  const initialeDuMois = new Intl.DateTimeFormat(intlLocale[langue], { month: 'narrow', timeZone: 'UTC' });
  /** Un mois se repère à ses dates ; une année, à la première semaine de chaque mois. */
  const borne = (lundi: string) => {
    if (periode.genre === 'mois') return Number((lundi < periode.debut ? periode.debut : lundi).slice(8));
    const premier = SEPT.map((n) => ajouterJoursIso(lundi, n)).find((jour) => jour.endsWith('-01'));
    return premier && etat(premier) !== 'hors' ? initialeDuMois.format(new Date(`${premier}T00:00:00Z`)) : '';
  };
  const nombre = accorder(t.joursCourus, joursCourus.length, langue);
  const description =
    periode.genre === 'mois'
      ? remplir(accorder(t.dessin, joursCourus.length, langue), { jours: joursEnClair(joursCourus, langue) })
      : `${nombre}.`;
  return (
    <div
      className={`couloirs couloirs--${periode.genre}`}
      style={{ '--colonnes': semaines.length } as CSSProperties}
      role="img"
      aria-label={description}
    >
      {t.initiales.map((initiale, rang) => (
        <span key={rang} className="couloirs__nom">
          {initiale}
        </span>
      ))}
      <span />
      {semaines.map((lundi) => (
        <span key={lundi} className="couloirs__semaine">
          {SEPT.map((n) => (
            <span key={n} className={`couloirs__jour couloirs__jour--${etat(ajouterJoursIso(lundi, n))}`} />
          ))}
          <span className="couloirs__borne">{borne(lundi)}</span>
        </span>
      ))}
    </div>
  );
}

function Jours({ recap, langue }: Partie) {
  const t = textesRecap[langue].jours;
  const { regularite, joursCourus, enCours } = recap;
  return (
    <>
      <Couloirs recap={recap} langue={langue} />
      <p className="small">{t.legende}</p>
      <ul className="recap__faits">
        <li>{accorder(t.joursCourus, joursCourus.length, langue)}</li>
        {regularite.semaines > 0 ? (
          <li>
            {remplir(accorder(t.semaines, regularite.semaines, langue), {
              actives: formaterEntier(regularite.actives, langue),
            })}
          </li>
        ) : null}
      </ul>
      {enCours ? <p className="small">{t.enCours}</p> : null}
      <Depuis date={regularite.depuis} langue={langue} />
    </>
  );
}

function Barres({ recap: { barres, periode }, langue }: Partie) {
  const t = textesRecap[langue];
  const plusLongue = Math.max(...barres.map(({ metres }) => metres), 1);
  return (
    <ol className="recap__barres">
      {barres.map((barre) => (
        <li key={barre.debut}>
          <span>{nomDeBarre(barre, periode.genre, langue)}</span>
          <span className="recap__barre" aria-hidden="true">
            <span style={{ '--part': barre.metres / plusLongue } as CSSProperties} />
          </span>
          <span className="num">
            {barre.etat !== 'compte' ? (
              t.barres.etats[barre.etat]
            ) : (
              <>
                <strong>{remplir(t.total.km, { km: formaterKm(barre.metres, langue) })}</strong>{' '}
                {accorder(t.barres.sorties, barre.sorties, langue)}
              </>
            )}
          </span>
        </li>
      ))}
    </ol>
  );
}

function Reperes({ lu: { recap, challenges }, langue }: { lu: RecapLu; langue: Locale }) {
  const t = textesRecap[langue].reperes;
  return (
    <ul className="recap__reperes">
      {recap.reperes.map((repere) => (
        <li key={'distance' in repere ? `${repere.code}-${repere.distance}` : repere.code}>
          {phraseDuRepere(repere, langue)}
        </li>
      ))}
      {challenges.map(({ slug, titreFr, titreEn, semaines }) => (
        <li key={slug}>
          {remplir(accorder(t.challenge, semaines, langue), { titre: langue === 'en' ? titreEn : titreFr })}
        </li>
      ))}
    </ul>
  );
}

function Comparaison({ recap: { periode, jusquAu, totaux, comparaison }, langue }: Partie) {
  const t = textesRecap[langue].comparaison;
  if (!comparaison.possible) {
    return (
      <p>
        {remplir(t.impossible[periode.genre], {
          date: comparaison.depuis ? formaterDateLongue(comparaison.depuis, langue) : '',
        })}
      </p>
    );
  }
  const { avec, avant } = comparaison;
  const entier = (n: number) => formaterEntier(n, langue);
  const lignes: [string, string, string][] = [
    [t.lignes.km, formaterKm(totaux.metres, langue), formaterKm(avant.metres, langue)],
    [t.lignes.sorties, entier(totaux.sorties), entier(avant.sorties)],
    [t.lignes.jours, entier(totaux.jours), entier(avant.jours)],
    [t.lignes.temps, dureeEnClair(totaux.dureeS, langue), dureeEnClair(avant.dureeS, langue)],
  ];
  return (
    <>
      <div
        className="table-wrap"
        tabIndex={0}
        role="region"
        aria-label={remplir(t.titre, { periode: nomDePeriode(comparaison.avec, langue) })}
      >
        <table className="table table--recap">
          <thead>
            <tr>
              <th scope="col">{t.colonnes}</th>
              <th scope="col">{periodeEnClair({ debut: periode.debut, fin: jusquAu }, langue)}</th>
              <th scope="col">{periodeEnClair({ debut: avec.debut, fin: comparaison.jusquAu }, langue)}</th>
            </tr>
          </thead>
          <tbody>
            {lignes.map(([nom, ici, la]) => (
              <tr key={nom}>
                <th scope="row">{nom}</th>
                <td className="num">{ici}</td>
                <td className="num">{la}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="small">{t.note[periode.genre]}</p>
      <Depuis date={comparaison.depuis} langue={langue} />
    </>
  );
}

function VotreImage({
  lu: { partageable, horsImage },
  pseudo,
  langue,
}: {
  lu: RecapLu;
  pseudo: string;
  langue: Locale;
}) {
  const t = textesRecap[langue].image;
  if (partageable.totaux.sorties === 0) return <p>{t.aucune}</p>;
  return (
    <>
      <p>{t.lead}</p>
      {horsImage > 0 ? <p className="small">{accorder(t.horsImage, horsImage, langue)}</p> : null}
      <ImageRecap recap={partageable} pseudo={pseudo} />
    </>
  );
}

/** Titre d'une page : celle de la comparaison nomme la période d'avant. */
function titreDe(page: NomDePage, { periode, comparaison }: Recap, langue: Locale): string {
  const t = textesRecap[langue];
  if (page === 'barres') return t.barres.titre[periode.genre];
  if (page === 'comparaison') return remplir(t.comparaison.titre, { periode: nomDePeriode(comparaison.avec, langue) });
  return t[page].titre;
}

/** Une page du récap. Elle s'annonce quand elle change : le lien « Suivant » garde le focus. */
export function PageDuRecap({
  page,
  lu,
  pseudo,
  langue,
}: {
  page: NomDePage;
  lu: RecapLu;
  pseudo: string;
  langue: Locale;
}) {
  const { recap } = lu;
  const contenus: Record<NomDePage, () => ReactNode> = {
    total: () => <Total recap={recap} langue={langue} />,
    jours: () => <Jours recap={recap} langue={langue} />,
    barres: () => <Barres recap={recap} langue={langue} />,
    reperes: () => <Reperes lu={lu} langue={langue} />,
    comparaison: () => <Comparaison recap={recap} langue={langue} />,
    image: () => <VotreImage lu={lu} pseudo={pseudo} langue={langue} />,
  };
  return (
    <section className="recap__page pile" aria-labelledby="recap-page" aria-live="polite">
      <h2 id="recap-page">{titreDe(page, recap, langue)}</h2>
      {contenus[page]()}
    </section>
  );
}
