import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TraceSvg } from '@/components/espace/TraceSvg';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { FormulairePartage } from '@/components/journal/FormulairePartage';
import { PageHero } from '@/components/ui/PageHero';
import { supprimerMaSortie, supprimerTraceSortie } from '@/lib/actions/journal';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { passagesConcordants } from '@/lib/domain/passages';
import { recordsDuJournal, recordsParDistance } from '@/lib/domain/records';
import { libelleType, peutPartager } from '@/lib/domain/sorties';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { journalDe, sortiePourLecteur } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].sortie;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

/** Records que cette sortie détient dans le journal de la personne. Une première sortie, seule, n'en bat aucun. */
async function recordsDe(usagerId: string, sortieId: string, langue: Locale): Promise<string[]> {
  const journal = await journalDe(usagerId);
  const fiche = journal.find((s) => s.id === sortieId);
  if (!fiche || journal.length < 2) return [];
  const t = textesEspace[langue].sortie.records;
  const records = recordsDuJournal(journal);
  return [
    records.distance === fiche ? t.distance : null,
    records.duree === fiche ? t.duree : null,
    records.allure === fiche ? t.allure : null,
    ...recordsParDistance(journal, langue)
      .filter((record) => record.sortie === fiche)
      .map((record) => record.label),
  ].filter((texte) => texte !== null);
}

/**
 * Une sortie du journal. Sa ou son coach et l'équipe, pour une sortie partagée ou signalée, la lisent aussi
 * (sortiePourLecteur), sans la fréquence cardiaque, le ressenti ni les notes : le serveur les retire. Le partage, la
 * modification et la suppression restent à la personne.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/sorties/${id}`);
  const lue = await sortiePourLecteur(usager, id);
  if (!lue) notFound();
  const { sortie, proprietaire } = lue;
  const langue = await langueDeLaRequete();
  const textes = textesEspace[langue];
  const t = textes.sortie;
  const tr = getT(langue);
  const km = formaterKm(sortie.distanceM, langue);
  const passages = passagesConcordants(sortie.passages, sortie.distanceM, sortie.dureeS);
  const tours = sortie.tours?.items ?? [];
  const records = proprietaire ? await recordsDe(usager.id, sortie.id, langue) : [];
  const origine =
    sortie.origine === 'fichier'
      ? t.origineFichier
      : sortie.traceGps || sortie.traceMasquee
        ? t.origineSuivi
        : t.origineSaisie;

  return (
    <>
      <PageHero
        kicker={libelleType(sortie.type, langue)}
        title={sortie.titre}
        lead={`${formaterDateLongue(sortie.date, langue)} · ${km} km · ${formaterTemps(sortie.dureeS)}`}
        crumbs={[
          { href: '/', label: tr('nav.home') },
          { href: '/mon-espace', label: textes.fil.espace },
          ...(proprietaire ? [{ href: '/mon-espace/sorties', label: textes.fil.journal }] : []),
          { label: sortie.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <ul className="resume-grille">
            <li>
              <strong>{km} km</strong>
              <span>{t.distance}</span>
            </li>
            <li>
              <strong>{formaterTemps(sortie.dureeS)}</strong>
              <span>{t.duree}</span>
            </li>
            <li>
              <strong>{sortie.allure}</strong>
              <span>{t.allure}</span>
            </li>
            <li>
              <strong>{sortie.deniveleM === null ? '—' : `+${sortie.deniveleM} m`}</strong>
              <span>{t.denivele}</span>
            </li>
            <li>
              <strong>{sortie.rpe === null ? '—' : `${sortie.rpe}/10`}</strong>
              <span>{t.effort}</span>
            </li>
            <li>
              <strong>{sortie.charge === null ? '—' : formaterEntier(sortie.charge, langue)}</strong>
              <span>{t.charge}</span>
            </li>
            {sortie.fcMoyenne !== null ? (
              <li>
                <strong>{sortie.fcMoyenne} bpm</strong>
                <span>{t.fcMoyenne}</span>
              </li>
            ) : null}
            {sortie.fcMax !== null ? (
              <li>
                <strong>{sortie.fcMax} bpm</strong>
                <span>{t.fcMax}</span>
              </li>
            ) : null}
            {sortie.cadenceMoyenne !== null ? (
              <li>
                <strong>{sortie.cadenceMoyenne}</strong>
                <span>{t.cadence}</span>
              </li>
            ) : null}
            <li>
              <strong>{sortie.nbBravos}</strong>
              <span>{t.bravos}</span>
            </li>
            <li>
              <strong>{sortie.nbCommentaires}</strong>
              <span>{t.commentaires}</span>
            </li>
          </ul>

          {sortie.traceGps ? (
            <TraceSvg trace={sortie.traceGps} titre={tr('run.route', { title: sortie.titre })} />
          ) : null}
          {sortie.traceMasquee ? <p>{tr('run.routeHidden')}</p> : null}
          {proprietaire && sortie.traceGps ? (
            <form action={supprimerTraceSortie}>
              <input type="hidden" name="sortieId" value={sortie.id} />
              <button className="btn btn--ghost" type="submit">
                {t.supprimerTrace}
              </button>
            </form>
          ) : null}

          {records.length > 0 ? <p className="callout">{remplir(t.record, { liste: records.join(', ') })}</p> : null}

          {passages && passages.secondes.length > 0 ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="passages-legende">
              <table className="table">
                <caption id="passages-legende">{t.passages.legende}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.passages.kilometre}</th>
                    <th scope="col">{t.passages.temps}</th>
                    <th scope="col">{t.passages.allure}</th>
                  </tr>
                </thead>
                <tbody>
                  {passages.secondes.map((secondes, index) => (
                    <tr key={index}>
                      <th scope="row">{index + 1}</th>
                      <td>{formaterTemps(secondes)}</td>
                      <td>{formaterAllure(secondes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : sortie.origine === 'fichier' ? (
            <p className="small">{t.passages.aucun}</p>
          ) : null}

          {tours.length > 0 ? (
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="tours-legende">
              <table className="table">
                <caption id="tours-legende">{t.tours.legende}</caption>
                <thead>
                  <tr>
                    <th scope="col">{t.tours.tour}</th>
                    <th scope="col">{t.distance}</th>
                    <th scope="col">{t.duree}</th>
                    {proprietaire ? <th scope="col">{t.tours.frequence}</th> : null}
                    <th scope="col">{t.tours.cadence}</th>
                  </tr>
                </thead>
                <tbody>
                  {tours.map((tour, index) => (
                    <tr key={index}>
                      <th scope="row">{index + 1}</th>
                      <td>{tour.distanceM === null ? '—' : `${formaterKm(tour.distanceM, langue)} km`}</td>
                      <td>{tour.dureeS === null ? '—' : formaterTemps(tour.dureeS)}</td>
                      {proprietaire ? <td>{tour.fcMoyenne === null ? '—' : `${tour.fcMoyenne} bpm`}</td> : null}
                      <td>{tour.cadence === null ? '—' : tour.cadence}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <p className="small">{origine}</p>
          {sortie.fcMoyenne !== null || sortie.fcMax !== null ? (
            <p className="small">
              {texteRiche(t.sante, {
                lien: (contenu) => <Lien href="/mon-espace/confidentialite#sante-titre">{contenu}</Lien>,
              })}
            </p>
          ) : null}

          {sortie.ressenti ? (
            <section aria-labelledby="ressenti-titre">
              <h2 id="ressenti-titre">{t.ressenti}</h2>
              <p className="texte-libre">{sortie.ressenti}</p>
              <p className="small">{tr('run.form.feelingHint')}</p>
            </section>
          ) : null}

          {sortie.notes ? (
            <section aria-labelledby="notes-titre">
              <h2 id="notes-titre">{t.notes}</h2>
              <p className="texte-libre">{sortie.notes}</p>
            </section>
          ) : null}

          {proprietaire && sortie.masquee ? (
            <p className="callout callout--warn">
              {t.masquee} <Lien href="/mon-espace/moderation">{t.lireDecision}</Lien>
            </p>
          ) : null}

          {proprietaire ? (
            <>
              <section aria-labelledby="partage-titre">
                <h2 id="partage-titre">{t.partage}</h2>
                <p>
                  {sortie.partage === 'membres' && sortie.partageLe
                    ? remplir(t.partageeDepuis, { date: formaterJour(sortie.partageLe, langue) })
                    : t.privee}
                </p>
                <FormulairePartage
                  sortieId={sortie.id}
                  partage={sortie.partage}
                  autorise={peutPartager(sortie.origine)}
                />
                {sortie.partage === 'membres' ? (
                  <p>
                    <Lien href={`/communaute/sorties/${sortie.id}`}>{t.voirCommunaute}</Lien>
                  </p>
                ) : null}
              </section>

              <section aria-labelledby="gestion-titre">
                <h2 id="gestion-titre">{t.gestion}</h2>
                <div className="btn-row">
                  <Lien className="btn btn--ghost" href={`/mon-espace/sorties/${sortie.id}/modifier`}>
                    {t.modifier}
                  </Lien>
                </div>
                <details className="signalement">
                  <summary>{t.supprimer}</summary>
                  <form action={supprimerMaSortie} className="form">
                    <input type="hidden" name="sortieId" value={sortie.id} />
                    <p className="field__hint">{t.supprimerIndice}</p>
                    <div className="btn-row">
                      <button type="submit" className="btn btn--ghost">
                        {t.supprimerBouton}
                      </button>
                    </div>
                  </form>
                </details>
              </section>
            </>
          ) : null}
        </div>
      </section>
    </>
  );
}
