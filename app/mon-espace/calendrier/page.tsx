import type { Metadata } from 'next';
import { AVerifier, NomDeSeance, ObjectifsDeLaSaison } from '@/components/objectifs/Saison';
import { adresseObjectif } from '@/components/objectifs/Objectifs';
import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import { nomDuFuseau } from '@/lib/domain/fuseaux';
import { libelleDistance, nomObjectif } from '@/lib/domain/objectifs';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCalendrier } from '@/lib/i18n/textes/calendrier';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesObjectifs } from '@/lib/i18n/textes/objectifs';
import { textesSeances } from '@/lib/i18n/textes/seances';
import { calendrierDe, type EntreeCalendrier } from '@/lib/serveur/calendrier';
import { programmesPubliesPour } from '@/lib/serveur/coaching';
import { exigerUsager } from '@/lib/serveur/vue';

/** Jours montrés d'emblée ; un plan de plusieurs mois se déplie ensuite. */
const JOURS_OUVERTS = 14;

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesCalendrier[await langueDeLaRequete()].metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/calendrier');
  const langue = await langueDeLaRequete();
  const t = textesCalendrier[langue];
  const maintenant = new Date();
  const entrees = await calendrierDe(usager.id, { maintenant }, langue);
  const programmes = await programmesPubliesPour(usager.id);
  const jours = [...new Set(entrees.map((e) => e.date))];
  const suite = jours.slice(JOURS_OUVERTS);
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau calendrier-bureau">
          <AVerifier entrees={entrees} langue={langue} />
          <ObjectifsDeLaSaison entrees={entrees} langue={langue} maintenant={maintenant} />
          <div className="calendrier-bureau__grille">
            <section className="pile calendrier-bureau__jours" aria-labelledby="jour-par-jour">
              <h2 id="jour-par-jour">{t.jours.titre}</h2>
              {jours.length === 0 ? (
                <div className="etat-vide">
                  <p>
                    <strong>{t.vide}</strong>
                  </p>
                </div>
              ) : null}
              <Jours jours={jours.slice(0, JOURS_OUVERTS)} entrees={entrees} langue={langue} />
              {suite.length > 0 ? (
                <details className="signalement">
                  <summary>{accorder(t.jours.suite, suite.length, langue)}</summary>
                  <div className="pile">
                    <Jours jours={suite} entrees={entrees} langue={langue} />
                  </div>
                </details>
              ) : null}
            </section>
            <aside className="pile calendrier-bureau__cote">
              {programmes.length > 0 ? (
                <section className="pile" aria-labelledby="programme">
                  <h2 id="programme">{t.programme.titre}</h2>
                  <ul>
                    {programmes.map((programme) => (
                      <li key={programme.id}>{programme.titre}</li>
                    ))}
                  </ul>
                  <p>
                    {t.programme.texte} <Lien href="/mon-espace/coaching">{t.programme.lien}</Lien>
                  </p>
                </section>
              ) : null}
              <h2>{t.liens}</h2>
              <div className="btn-row">
                <Lien className="btn btn--primary" href="/mon-espace/objectifs/nouveau">
                  {t.objectifNeuf}
                </Lien>
                <Lien className="btn btn--ghost" href="/mon-espace/plans">
                  {t.plans}
                </Lien>
                <Lien className="btn btn--ghost" href="/mon-espace/performance">
                  {t.laboratoire}
                </Lien>
                <Lien className="btn btn--ghost" href="/communaute/evenements">
                  {t.evenements}
                </Lien>
                <Lien className="btn btn--ghost" href="/clubs">
                  {t.clubs}
                </Lien>
              </div>
              <p className="small">{t.note}</p>
            </aside>
          </div>
        </div>
      </section>
    </>
  );
}

interface Rendu {
  entrees: readonly EntreeCalendrier[];
  langue: Locale;
}

function Jours({ jours, entrees, langue }: Rendu & { jours: readonly string[] }) {
  return jours.map((jour) => (
    <section key={jour} className="pile" aria-labelledby={`jour-${jour}`}>
      <h3 id={`jour-${jour}`} className="carte-titre">
        <time dateTime={jour}>{formaterDateLongue(jour, langue)}</time>
      </h3>
      <ul>
        {entrees
          .filter((e) => e.date === jour)
          .map((e) => (
            <li key={`${e.type}-${e.id}`}>
              <Entree entree={e} langue={langue} />
            </li>
          ))}
      </ul>
    </section>
  ));
}

function Entree({ entree, langue }: { entree: EntreeCalendrier; langue: Locale }) {
  const t = textesCalendrier[langue];
  const suite = (...faits: (string | null)[]) => faits.filter(Boolean).join(' · ');
  if (entree.type === 'course' || entree.type === 'but') {
    const { titre, distanceM, objectifS, priorite } = entree;
    return (
      <>
        {titre === '' ? null : (
          <>
            <strong>{t[entree.type]}</strong> ·{' '}
          </>
        )}
        <Lien href={adresseObjectif(entree.id)}>{nomObjectif(entree, langue)}</Lien> ·{' '}
        {suite(
          // Une course sans nom s'affiche déjà sous sa distance.
          titre !== '' && distanceM !== null ? libelleDistance(distanceM, langue) : null,
          objectifS === null ? null : remplir(t.objectif, { temps: formaterTemps(objectifS) }),
          textesObjectifs[langue].priorites[priorite],
        )}
      </>
    );
  }
  if (entree.type === 'seance') {
    const { dureeS, distanceM } = entree;
    const distance = distanceM === null ? null : remplir(t.courseLigne, { km: formaterKm(distanceM, langue) });
    return (
      <>
        <strong>{t.seance}</strong> · {suite(formaterTemps(dureeS), distance)}
      </>
    );
  }
  if (entree.type === 'plan' || entree.type === 'repetitions') {
    const { plan, dure } = entree;
    const mesure =
      entree.type === 'plan'
        ? remplir(t.minutes, { n: entree.dureeMin })
        : remplir(textesSeances[langue].seances.cible, { allure: formaterAllure(entree.allureSecKm) });
    return (
      <>
        <strong>
          <NomDeSeance seance={entree} langue={langue} />
        </strong>{' '}
        · {suite(mesure, dure ? t.dure : null)} ·{' '}
        <Lien href={`/mon-espace/plans/${plan.id}`}>
          <TexteDuPlan texte={plan.titre} langue={plan.langue} languePage={langue} />
        </Lien>
      </>
    );
  }
  const heure =
    entree.heure === null ? null : remplir(t.heure, { heure: entree.heure, ville: nomDuFuseau(entree.fuseau, langue) });
  const nature = entree.club === null ? t.evenement : remplir(t.sortieClub, { club: entree.club });
  return (
    <>
      <Lien href={entree.href}>{entree.titre}</Lien> · {suite(nature, entree.lieu, heure)}
      {entree.annule ? (
        <>
          {' '}
          <Badge variant="confirm">{t.annule}</Badge>
        </>
      ) : entree.peutEtre ? (
        <> · {t.peutEtre}</>
      ) : null}
    </>
  );
}
