import type { ReactNode } from 'react';
import { RepereDuJour } from '@/components/clubs/Sorties';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { Badge } from '@/components/ui/Badge';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import {
  joursRestants,
  libelleDistance,
  nomObjectif,
  prochaineCourse,
  resultatDe,
  type Objectif,
} from '@/lib/domain/objectifs';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import type { SortieJournal } from '@/lib/serveur/journal';
import { objectifsDe, type objectifsDeLaSortie } from '@/lib/serveur/objectifs';
import { RelierSortie } from './FormulairesObjectif';

export const adresseObjectif = (id: string) => `/mon-espace/objectifs/${id}`;

/** « Dans 62 jours », « Demain », « Aujourd’hui », « Il y a 3 jours ». */
export function compteARebours(jours: number, langue: Locale): string {
  const t = textesObjectifs[langue].compte;
  if (jours === 0) return t.jour;
  if (Math.abs(jours) === 1) return jours > 0 ? t.demain : t.hier;
  return remplir(jours > 0 ? t.avant : t.apres, { n: formaterEntier(Math.abs(jours), langue) });
}

/** Le compte à rebours et la date ; à une semaine ou plus, les semaines entières qui restent pour s’entraîner. */
export function Echeance({ objectif, langue, maintenant }: { objectif: Objectif; langue: Locale; maintenant: Date }) {
  const jours = joursRestants(objectif, maintenant);
  const semaines = Math.floor(jours / 7);
  return (
    <>
      <strong>{compteARebours(jours, langue)}</strong> · {formaterDateLongue(objectif.date, langue)}
      {semaines > 0 ? ` · ${accorder(textesObjectifs[langue].compte.semaines, semaines, langue)}` : null}
    </>
  );
}

/** Temps visé et son allure : « 45:00 · 4:30 /km ». */
export function tempsVise({ objectifS, distanceM }: Objectif): string | null {
  if (objectifS === null) return null;
  const allure = distanceM === null ? null : formaterAllure((objectifS * 1000) / distanceM);
  return [formaterTemps(objectifS), allure].filter(Boolean).join(' · ');
}

export function EtiquettesObjectif({
  objectif,
  suivie,
  langue,
}: {
  objectif: Objectif;
  suivie: boolean;
  langue: Locale;
}) {
  const t = textesObjectifs[langue];
  return (
    <p className="objectif__etiquettes">
      {objectif.nature === 'personnel' ? <Badge>{t.natures.personnel}</Badge> : null}
      <Badge variant={objectif.priorite === 'A' ? 'example' : 'neutral'}>{t.priorites[objectif.priorite]}</Badge>
      {suivie ? <Badge>{t.laboratoire.suivie}</Badge> : null}
    </p>
  );
}

export function ListeObjectifs({
  objectifs,
  sorties,
  laboratoireId,
  langue,
  maintenant,
  aVenir = false,
  complement,
}: {
  objectifs: readonly Objectif[];
  sorties: Readonly<Record<string, SortieJournal>>;
  laboratoireId: string | null;
  langue: Locale;
  maintenant: Date;
  /** Le premier d'une liste à venir est le prochain : son repère prend l'accent. */
  aVenir?: boolean;
  /** Ce que la page ajoute sous l'échéance de chaque objectif. */
  complement?: (objectif: Objectif) => ReactNode;
}) {
  const t = textesObjectifs[langue];
  return (
    <ul className={`objectifs${aVenir ? ' objectifs--a-venir' : ''}`}>
      {objectifs.map((objectif) => {
        const vise = tempsVise(objectif);
        const lu = objectif.etat === 'couru' ? resultatDe(objectif, sorties[objectif.sortieId ?? ''] ?? null) : null;
        const faits = [
          // Une course sans nom s'affiche déjà sous sa distance.
          objectif.titre !== '' && objectif.distanceM !== null
            ? { nom: t.fiche.distance, valeur: libelleDistance(objectif.distanceM, langue) }
            : null,
          vise === null ? null : { nom: t.fiche.tempsVise, valeur: vise },
          lu === null || lu.tempsS === null ? null : { nom: t.resultat.titre, valeur: formaterTemps(lu.tempsS) },
        ].filter((fait) => fait !== null);
        return (
          <li key={objectif.id} className="sortie-club">
            <RepereDuJour jour={objectif.date} langue={langue} />
            <div className="sortie-club__texte">
              <h3>
                <Lien href={adresseObjectif(objectif.id)}>{nomObjectif(objectif, langue)}</Lien>
              </h3>
              <p>
                {objectif.etat === 'prevu' ? (
                  <Echeance objectif={objectif} langue={langue} maintenant={maintenant} />
                ) : (
                  formaterDateLongue(objectif.date, langue)
                )}
              </p>
              {complement?.(objectif)}
              {faits.length > 0 ? (
                <dl className="carte-sortie__chiffres">
                  {faits.map((fait) => (
                    <div key={fait.nom}>
                      <dt>{fait.nom}</dt>
                      <dd>{fait.valeur}</dd>
                    </div>
                  ))}
                </dl>
              ) : null}
              <EtiquettesObjectif objectif={objectif} suivie={objectif.id === laboratoireId} langue={langue} />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Résultat noté : le temps, d'où il vient, et l'écart au temps visé quand les deux se comparent. */
export function LectureResultat({
  objectif,
  sortie,
  langue,
}: {
  objectif: Objectif;
  sortie: SortieJournal | null;
  langue: Locale;
}) {
  const t = textesObjectifs[langue].resultat;
  const { tempsS, source, allureSKm, ecartS, autreDistance } = resultatDe(objectif, sortie);
  const ecart = ecartS === null ? null : ecartS === 0 ? t.egal : ecartS < 0 ? t.plusVite : t.plusLent;
  return (
    <>
      {tempsS === null ? (
        <p>{t.sansTemps}</p>
      ) : (
        <div className="objectif__temps">
          <p className="chiffre chiffre--grand">{formaterTemps(tempsS)}</p>
          <p className="muted">
            {source === 'saisie' ? t.ecrit : t.lu}
            {allureSKm === null ? null : ` · ${t.allure} ${formaterAllure(allureSKm)}`}
          </p>
        </div>
      )}
      {ecart === null || ecartS === null ? null : (
        <p className="callout">{remplir(ecart, { ecart: formaterTemps(Math.abs(ecartS)) })}</p>
      )}
      {autreDistance && sortie && objectif.objectifS !== null && objectif.distanceM !== null ? (
        <p className="callout">
          {remplir(t.autreDistance, {
            sortie: formaterKm(sortie.distanceM, langue),
            objectif: formaterKm(objectif.distanceM, langue),
          })}
        </p>
      ) : null}
      {sortie ? (
        <p>
          <Lien href={`/mon-espace/sorties/${sortie.id}`}>{remplir(t.voirSortie, { titre: sortie.titre })}</Lien>
        </p>
      ) : null}
    </>
  );
}

/** Page d’une sortie : l’objectif dont elle est le résultat, ou la course prévue ce jour-là. Rien sans l’un ni l’autre. */
export function ObjectifDeSortie({
  sortieId,
  objectifs: { conclus, possibles },
  langue,
}: {
  sortieId: string;
  objectifs: Awaited<ReturnType<typeof objectifsDeLaSortie>>;
  langue: Locale;
}) {
  if (conclus.length === 0 && possibles.length === 0) return null;
  const t = textesObjectifs[langue].sortie;
  const nommer = (texte: string, objectif: Objectif) =>
    texteRiche(texte, { lien: () => <Lien href={adresseObjectif(objectif.id)}>{nomObjectif(objectif, langue)}</Lien> });
  return (
    <section aria-labelledby="objectif-titre" className="pile">
      <h2 id="objectif-titre">{t.titre}</h2>
      {conclus.map((objectif) => (
        <p key={objectif.id}>{nommer(t.resultatDe, objectif)}</p>
      ))}
      {possibles.map((objectif) => (
        <RelierSortie
          key={objectif.id}
          objectif={{ id: objectif.id, version: objectif.version }}
          sortieId={sortieId}
          question={nommer(t.proposition, objectif)}
        />
      ))}
    </section>
  );
}

/** Accueil de Mon espace : la prochaine course et son compte à rebours, ou de quoi en ajouter une. */
export async function CarteProchaineCourse({ usagerId, langue }: { usagerId: string; langue: Locale }) {
  const maintenant = new Date();
  const { objectifs } = await objectifsDe(usagerId);
  const course = prochaineCourse(objectifs, maintenant);
  const t = textesObjectifs[langue];
  const vise = course && tempsVise(course);
  return (
    <article className="seance-jour pile">
      <h2>{t.prochaine.titre}</h2>
      {course ? (
        <>
          <p>
            <Lien href={adresseObjectif(course.id)}>{nomObjectif(course, langue)}</Lien>
          </p>
          <p>
            <Echeance objectif={course} langue={langue} maintenant={maintenant} />
          </p>
          {vise ? (
            <p>
              {t.fiche.tempsVise} · {vise}
            </p>
          ) : null}
        </>
      ) : (
        <p>{t.prochaine.vide}</p>
      )}
      <div className="btn-row">
        <Lien
          className="btn btn--ghost"
          href={course || objectifs.length > 0 ? '/mon-espace/objectifs' : '/mon-espace/objectifs/nouveau'}
        >
          {course || objectifs.length > 0 ? t.prochaine.tous : t.prochaine.ajouter}
        </Lien>
      </div>
    </article>
  );
}
