import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { BoutonDeGeste } from '@/components/ui/BoutonDeGeste';
import { PageHero } from '@/components/ui/PageHero';
import { placerMonPlan } from '@/lib/actions/plans';
import { calendrierDuPlan, lundiDeLaSemaine, lundiDePlacement } from '@/lib/domain/calendrier-plan';
import { formaterKm } from '@/lib/domain/formats';
import { seancesRepetitionsPourCalendrier } from '@/lib/domain/lecture-seance-repetitions';
import { planDansLaLangue } from '@/lib/domain/plans-enregistres';
import { comparerSeance, libelleComparaison } from '@/lib/domain/prevu-realise';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { dateDuJour, formaterDateLongue, premierDuMois } from '@/lib/domain/validation';
import { intlLocale, type Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { textesPlans } from '@/lib/i18n/textes/plans';
import { textesSeances } from '@/lib/i18n/textes/seances';
import { journalDe } from '@/lib/serveur/journal';
import { planDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesMesPlans[await langueDeLaRequete()].calendrier;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

/** Date au format AAAA-MM-JJ, affichée en UTC : le fuseau du serveur ne décale pas le jour. */
function jourLisible(texte: string, langue: Locale): string {
  const format = new Intl.DateTimeFormat(intlLocale[langue], {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  });
  return premierDuMois(format.format(new Date(`${texte}T00:00:00Z`)), langue);
}

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ debut?: string | string[] }>;
}

export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const { debut } = await searchParams;
  const usager = await exigerUsager(`/mon-espace/plans/${id}/calendrier`);
  const langue = await langueDeLaRequete();
  const t = textesMesPlans[langue];
  const affichage = textesPlans[langue].affichage;
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();
  const montre = planDansLaLangue(enregistre, langue);
  const journal = await journalDe(usager.id);
  const maintenant = new Date();
  const aujourdhui = dateDuJour(maintenant);

  // Sans date demandée, un plan déjà placé se montre à sa place.
  const place = enregistre.plan.debut ?? null;
  const saisie = typeof debut === 'string' ? debut : (place ?? '');
  const lundi = saisie === '' ? null : lundiDeLaSemaine(saisie);
  const semaines = lundi !== null ? calendrierDuPlan(montre.plan, lundi) : null;
  const placement = lundiDePlacement(saisie, maintenant);
  const repetitions = seancesRepetitionsPourCalendrier(enregistre.plan.seancesStructurees ?? [], journal);
  const textesRepetitions = textesSeances[langue].seances;

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.calendrier.titre}
        lead={<TexteDuPlan texte={montre.titre} langue={montre.langue} languePage={langue} />}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/plans', label: t.fil.plans },
          { href: `/mon-espace/plans/${enregistre.id}`, label: t.fil.plan },
          { label: t.fil.calendrier },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>
            <Badge variant="example">{affichage.badge}</Badge>
          </p>
          {montre.langue === langue ? null : (
            <p className="callout" role="note">
              {t.plan.telQuEnregistre}
            </p>
          )}
          <form method="get" className="form">
            <label className="field">
              <span>{t.calendrier.debut}</span>
              <input className="input" type="date" name="debut" defaultValue={saisie} />
            </label>
            <p className="field__hint">{t.calendrier.aide}</p>
            <div className="btn-row">
              <button type="submit" className="btn btn--primary">
                {t.calendrier.afficher}
              </button>
            </div>
          </form>

          {saisie !== '' && lundi === null ? (
            <p className="form-status form-status--error" role="alert">
              {t.calendrier.dateInvalide}
            </p>
          ) : null}

          <section className="pile" aria-labelledby="au-calendrier">
            <h2 id="au-calendrier">{t.place.titre}</h2>
            <p>{place === null ? t.place.non : remplir(t.place.oui, { date: jourLisible(place, langue) })}</p>
            <div className="btn-row">
              {placement !== null && placement !== place ? (
                <BoutonDeGeste
                  action={placerMonPlan}
                  champs={{ planId: enregistre.id, debut: placement }}
                  className="btn btn--primary"
                >
                  {remplir(place === null ? t.place.placer : t.place.deplacer, {
                    date: jourLisible(placement, langue),
                  })}
                </BoutonDeGeste>
              ) : null}
              {place === null ? null : (
                <>
                  <Lien className="btn btn--ghost" href="/mon-espace/calendrier">
                    {t.place.voir}
                  </Lien>
                  <BoutonDeGeste action={placerMonPlan} champs={{ planId: enregistre.id }} className="btn btn--ghost">
                    {t.place.retirer}
                  </BoutonDeGeste>
                </>
              )}
            </div>
          </section>

          {semaines && lundi !== null ? (
            <>
              <p>{remplir(t.calendrier.premiereSemaine, { date: jourLisible(lundi, langue) })}</p>
              {semaines.map((semaine) => (
                <article key={semaine.numero} className="plan-semaine">
                  <h2>
                    {remplir(affichage.semaine, { n: semaine.numero })}
                    {semaine.allegee ? ` · ${affichage.allegee}` : ''}
                  </h2>
                  <p>
                    {remplir(t.calendrier.periode, {
                      debut: jourLisible(semaine.debut, langue),
                      fin: jourLisible(semaine.fin, langue),
                    })}
                  </p>
                  <ol>
                    {semaine.seances.map((seance) => {
                      const { etat, dureeRealiseeS, distanceRealiseeM } = comparerSeance(seance, journal, aujourdhui);
                      return (
                        <li key={seance.date}>
                          <time dateTime={seance.date}>{jourLisible(seance.date, langue)}</time>
                          {t.calendrier.avantSeance}
                          <TexteDuPlan texte={seance.titre} langue={montre.langue} languePage={langue} /> ·{' '}
                          {remplir(affichage.duree, { duree: seance.dureeMin })} · {libelleComparaison(etat, langue)}
                          {dureeRealiseeS !== null && distanceRealiseeM !== null
                            ? ` · ${remplir(t.calendrier.realise, {
                                duree: formaterTemps(dureeRealiseeS),
                                km: formaterKm(distanceRealiseeM, langue),
                              })}`
                            : ''}
                        </li>
                      );
                    })}
                  </ol>
                </article>
              ))}
            </>
          ) : null}

          {repetitions.length === 0 ? null : (
            <section className="pile" aria-labelledby="repetitions-calendrier">
              <h2 id="repetitions-calendrier">{textesRepetitions.titre}</h2>
              <ul className="liste-simple">
                {repetitions.map((seance) => (
                  <li key={`${seance.localDay}-${seance.index}`}>
                    <p>
                      <strong>{formaterDateLongue(seance.localDay, langue)}</strong> ·{' '}
                      {seance.status === 'planned' ? textesRepetitions.prevue : textesRepetitions.realisee} ·{' '}
                      {remplir(accorder(textesRepetitions.repetitions, seance.nombre, langue), {
                        metres: seance.metres,
                      })}{' '}
                      · {remplir(textesRepetitions.cible, { allure: formaterAllure(seance.allureSecKm) })}
                    </p>
                    {seance.journal.etat === 'insuffisante' ? <p>{textesRepetitions.journalInsuffisant}</p> : null}
                    {seance.journal.etat === 'partielle' ? (
                      <p>
                        {remplir(textesRepetitions.journalPartiel, {
                          km: formaterKm(seance.journal.distanceM, langue),
                          duree: formaterTemps(seance.journal.dureeS),
                        })}
                      </p>
                    ) : null}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="btn-row">
            <Lien className="btn btn--ghost" href={`/mon-espace/plans/${enregistre.id}`}>
              {t.calendrier.retour}
            </Lien>
          </div>
        </div>
      </section>
    </>
  );
}
