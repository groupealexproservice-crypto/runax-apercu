import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { TraceSvg } from '@/components/espace/TraceSvg';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PaireDeSortie } from '@/components/equipement/FormulairesEquipement';
import { FormulairePartage } from '@/components/journal/FormulairePartage';
import { ObjectifDeSortie } from '@/components/objectifs/Objectifs';
import { PageHero } from '@/components/ui/PageHero';
import { direSortieDistincte, supprimerMaSortie, supprimerTraceSortie } from '@/lib/actions/journal';
import { jumelleDe, type Jumelle } from '@/lib/domain/comptage';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { sePorte } from '@/lib/domain/equipement';
import { heureDans, nomDuFuseau } from '@/lib/domain/fuseaux';
import { passagesConcordants } from '@/lib/domain/passages';
import { recordsDuJournal, recordsParDistance } from '@/lib/domain/records';
import { libelleNature, peutPartager, phraseActivite } from '@/lib/domain/sorties';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesSortie } from '@/lib/i18n/textes/sortie';
import { equipementDe } from '@/lib/serveur/equipement';
import { journalDe, sortiePourLecteur, type SortieDetail, type SortieJournal } from '@/lib/serveur/journal';
import { objectifsDeLaSortie } from '@/lib/serveur/objectifs';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].sortie;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

const FUSEAU_PAR_DEFAUT = 'America/Montreal';

/** Records que cette sortie détient dans le journal de la personne. Une première sortie, seule, n'en bat aucun. */
function recordsDe(journal: readonly SortieJournal[], sortieId: string, langue: Locale): string[] {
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

/** Réponse à « deux fois la même sortie ? », envoyée pour celle que les totaux laissent de côté ; elle se reprend. */
function ReponseJumelle({ sortieId, distincte, libelle }: { sortieId: string; distincte: boolean; libelle: string }) {
  return (
    <form action={direSortieDistincte}>
      <input type="hidden" name="sortieId" value={sortieId} />
      <input type="hidden" name="distincte" value={distincte ? 'oui' : 'non'} />
      <button className="btn btn--sm btn--ghost" type="submit">
        {libelle}
      </button>
    </form>
  );
}

/** La même sortie venue de deux sources : la personne le voit, et peut répondre que ce sont deux sorties. */
function MemeSortie({
  sortie,
  jumelle,
  langue,
}: {
  sortie: SortieDetail;
  jumelle: Jumelle<SortieJournal> | null;
  langue: Locale;
}) {
  const t = textesEspace[langue].sortie.jumelle;
  if (jumelle) {
    const { autre, laisseeId } = jumelle;
    return (
      <div className="callout pile">
        <p>
          {texteRiche(laisseeId === sortie.id ? t.repete : t.repetee, {
            lien: () => <Lien href={`/mon-espace/sorties/${autre.id}`}>{autre.titre}</Lien>,
          })}
        </p>
        <ReponseJumelle sortieId={laisseeId} distincte libelle={t.differentes} />
      </div>
    );
  }
  if (!sortie.distincte) return null;
  return (
    <div className="callout pile">
      <p>{t.distincte}</p>
      <ReponseJumelle sortieId={sortie.id} distincte={false} libelle={t.reprendre} />
    </div>
  );
}

/** Un effort repris d'une sortie répétée se dit, avec le chemin vers elle. Qui lit cet effort peut lire cette sortie. */
function OrigineEffort({
  sortie,
  proprietaire,
  langue,
}: {
  sortie: SortieDetail;
  proprietaire: boolean;
  langue: Locale;
}) {
  if (sortie.effortDe === null) return null;
  const t = textesSortie[langue];
  return (
    <p className="small">
      {texteRiche(t.effortRepris, {
        lien: (contenu) => <Lien href={`/mon-espace/sorties/${sortie.effortDe}`}>{contenu}</Lien>,
      })}
      {proprietaire ? ` ${t.noterIci}` : null}
    </p>
  );
}

/**
 * Une sortie du journal. Sa ou son coach et l'équipe, pour une sortie partagée ou signalée, la lisent aussi
 * (sortiePourLecteur), sans la fréquence cardiaque, l'heure de départ, le ressenti ni les notes : le serveur les retire.
 * Le partage, la modification et la suppression restent à la personne.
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
  const journal = proprietaire ? await journalDe(usager.id) : [];
  const equipement = proprietaire && sePorte(sortie) ? await equipementDe(usager.id) : null;
  const paire = equipement?.paireDe[sortie.id] ?? null;
  const objectifs = proprietaire ? await objectifsDeLaSortie(usager.id, sortie.id) : null;
  const records = recordsDe(journal, sortie.id, langue);
  const fuseau = sortie.fuseau ?? FUSEAU_PAR_DEFAUT;
  const nature = [
    phraseActivite(sortie, langue),
    ...(sortie.debutLe
      ? [remplir(t.depart, { heure: heureDans(sortie.debutLe, fuseau, langue), lieu: nomDuFuseau(fuseau, langue) })]
      : []),
  ].join(' ');

  return (
    <>
      <PageHero
        kicker={libelleNature(sortie, langue)}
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
          <p>{nature}</p>
          {proprietaire ? <MemeSortie sortie={sortie} jumelle={jumelleDe(journal, sortie.id)} langue={langue} /> : null}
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
          <OrigineEffort sortie={sortie} proprietaire={proprietaire} langue={langue} />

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

          <p className="small">{t.origines[sortie.origine]}</p>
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

          {objectifs ? <ObjectifDeSortie sortieId={sortie.id} objectifs={objectifs} langue={langue} /> : null}

          {equipement ? (
            <PaireDeSortie
              sortieId={sortie.id}
              paire={paire}
              paires={equipement.chaussures
                .filter((c) => !c.rangee || c.id === paire)
                .map(({ id: valeur, nom }) => ({ valeur, libelle: nom }))}
            />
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
                  {peutPartager(sortie.origine) ? (
                    <Lien
                      className="btn btn--ghost"
                      href={`/mon-espace/performance/comparer?quoi=sorties&a=${sortie.id}`}
                    >
                      {textesComparer[langue].partirDe}
                    </Lien>
                  ) : null}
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
