import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormulairePartage } from '@/components/journal/FormulairePartage';
import { PageHero } from '@/components/ui/PageHero';
import { supprimerMaSortie } from '@/lib/actions/journal';
import { passagesConcordants } from '@/lib/domain/passages';
import { peutPartager } from '@/lib/domain/sorties';
import { formaterKm } from '@/lib/domain/formats';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { journalDe, sortiePourLecteur } from '@/lib/serveur/journal';
import { recordsDuJournal, recordsParDistance } from '@/lib/domain/records';
import { TraceSvg } from '@/components/espace/TraceSvg';
import { supprimerTraceSortie } from '@/lib/actions/journal';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Détail de la sortie',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/sorties/${id}`);
  const lue = await sortiePourLecteur(usager, id);
  if (!lue) notFound();
  const sortie = lue.sortie;
  const passages = passagesConcordants(sortie.passages ?? null, sortie.distanceM, sortie.dureeS);
  const proprietaire = lue.proprietaire;
  const journal = proprietaire ? await journalDe(usager.id) : [];
  const fiches = journal.map((item) => ({
    titre: item.titre,
    date: item.date,
    distanceM: item.distanceM,
    dureeS: item.dureeS,
    allure: item.allure,
  }));
  const records = recordsDuJournal(fiches);
  const parDistance = recordsParDistance(fiches);
  const memeSortie = (record: { titre: string; date: string; distanceM: number; dureeS: number } | null) =>
    record !== null &&
    record.titre === sortie.titre &&
    record.date === sortie.date &&
    record.distanceM === sortie.distanceM &&
    record.dureeS === sortie.dureeS;
  const recordsDeCetteSortie = [
    memeSortie(records.distance) ? 'plus longue distance' : null,
    memeSortie(records.duree) ? 'plus longue durée' : null,
    memeSortie(records.allure) ? 'meilleure allure' : null,
    ...parDistance.filter((item) => memeSortie(item.sortie)).map((item) => item.label),
  ].filter((item): item is string => item !== null);

  return (
    <>
      <PageHero
        kicker={sortie.typeLibelle}
        title={sortie.titre}
        lead={`${formaterDateLongue(sortie.date)} · ${formaterKm(sortie.distanceM)} km · ${formaterTemps(sortie.dureeS)}`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/sorties', label: 'Mon journal' },
          { label: sortie.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <ul className="resume-grille">
            <li>
              <strong>{formaterKm(sortie.distanceM)} km</strong>
              <span>Distance</span>
            </li>
            <li>
              <strong>{formaterTemps(sortie.dureeS)}</strong>
              <span>Durée</span>
            </li>
            <li>
              <strong>{sortie.allure}</strong>
              <span>Allure moyenne</span>
            </li>
            <li>
              <strong>{sortie.deniveleM === null ? '—' : `+${sortie.deniveleM} m`}</strong>
              <span>Dénivelé positif</span>
            </li>
            <li>
              <strong>{sortie.rpe === null ? '—' : `${sortie.rpe}/10`}</strong>
              <span>Effort ressenti</span>
            </li>
            <li>
              <strong>{sortie.charge === null ? '—' : String(sortie.charge)}</strong>
              <span>Charge (effort × minutes)</span>
            </li>
            {sortie.fcMoyenne !== null ? (
              <li>
                <strong>{sortie.fcMoyenne} bpm</strong>
                <span>Fréquence cardiaque moyenne</span>
              </li>
            ) : null}
            {sortie.fcMax !== null ? (
              <li>
                <strong>{sortie.fcMax} bpm</strong>
                <span>Fréquence cardiaque maximale</span>
              </li>
            ) : null}
            {sortie.cadenceMoyenne !== null ? (
              <li>
                <strong>{sortie.cadenceMoyenne}</strong>
                <span>Cadence moyenne</span>
              </li>
            ) : null}
            <li>
              <strong>{sortie.nbBravos}</strong>
              <span>Bravos reçus</span>
            </li>
            <li>
              <strong>{sortie.nbCommentaires}</strong>
              <span>Commentaires</span>
            </li>
          </ul>

          {sortie.traceGps ? (
            <TraceSvg trace={sortie.traceGps} titre={`Tracé de ${sortie.titre}, sans fond de carte`} />
          ) : null}
          {sortie.traceMasquee ? <p>Tracé masqué pour confidentialité</p> : null}
          {proprietaire && sortie.traceGps ? (
            <form action={supprimerTraceSortie}>
              <input type="hidden" name="sortieId" value={sortie.id} />
              <button className="btn btn--ghost" type="submit">
                Supprimer le tracé
              </button>
            </form>
          ) : null}

          {recordsDeCetteSortie.length > 0 ? (
            <p className="callout">Record personnel calculé sur votre journal : {recordsDeCetteSortie.join(', ')}.</p>
          ) : null}

          {passages && passages.secondes.length > 0 ? (
            <div className="table-wrap">
              <table className="table">
                <caption>Temps de passage au kilomètre. Aucune coordonnée n’est conservée.</caption>
                <thead>
                  <tr>
                    <th scope="col">Kilomètre</th>
                    <th scope="col">Temps</th>
                    <th scope="col">Allure</th>
                  </tr>
                </thead>
                <tbody>
                  {passages.secondes.map((secondes, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{formaterTemps(secondes)}</td>
                      <td>{formaterAllure(secondes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : sortie.origine === 'fichier' ? (
            <p className="small">Aucun temps de passage au kilomètre n’est gardé pour cette sortie.</p>
          ) : null}

          {sortie.tours && sortie.tours.items.length > 0 ? (
            <div className="table-wrap">
              <table className="table">
                <caption>Tours enregistrés depuis le fichier. Aucune coordonnée n’est conservée.</caption>
                <thead>
                  <tr>
                    <th scope="col">Tour</th>
                    <th scope="col">Distance</th>
                    <th scope="col">Durée</th>
                    {proprietaire ? <th scope="col">Fréquence</th> : null}
                    <th scope="col">Cadence</th>
                  </tr>
                </thead>
                <tbody>
                  {sortie.tours.items.map((tour, index) => (
                    <tr key={index}>
                      <td>{index + 1}</td>
                      <td>{tour.distanceM !== null ? `${formaterKm(tour.distanceM)} km` : '—'}</td>
                      <td>{tour.dureeS !== null ? formaterTemps(tour.dureeS) : '—'}</td>
                      {proprietaire ? <td>{tour.fcMoyenne !== null ? `${tour.fcMoyenne} bpm` : '—'}</td> : null}
                      <td>{tour.cadence !== null ? String(tour.cadence) : '—'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : null}

          <p className="small">
            Origine : {sortie.origine === 'fichier' ? 'fichier de montre importé' : 'saisie à la main'}.
          </p>
          {sortie.fcMoyenne !== null || sortie.fcMax !== null ? (
            <p className="small">
              La fréquence cardiaque est une donnée de santé : elle n’est visible que par vous, même si la sortie est
              partagée. Elle est gardée selon votre accord, que vous pouvez retirer dans{' '}
              <Link href="/mon-espace/confidentialite#sante-titre">Confidentialité et données</Link>.
            </p>
          ) : null}

          {sortie.ressenti ? (
            <section aria-labelledby="ressenti-titre">
              <h2 id="ressenti-titre">Ressenti</h2>
              <p className="texte-libre">{sortie.ressenti}</p>
              <p className="small">Ce texte reste dans votre journal. Il n’est pas copié dans les notes partagées.</p>
            </section>
          ) : null}

          {sortie.notes ? (
            <section aria-labelledby="notes-titre">
              <h2 id="notes-titre">Notes</h2>
              <p className="texte-libre">{sortie.notes}</p>
            </section>
          ) : null}

          {sortie.masquee ? (
            <p className="callout callout--warn">
              Cette sortie a été masquée par l’équipe BENEX ATHLETIC et n’est plus visible des autres membres. Elle
              reste dans votre journal. <Link href="/mon-espace/moderation">Lire la décision et la contester</Link>
            </p>
          ) : null}

          {proprietaire ? (
            <>
              <section aria-labelledby="partage-titre">
                <h2 id="partage-titre">Partage avec la communauté</h2>
                <p>
                  {sortie.partage === 'membres' && sortie.partageLe
                    ? `Partagée avec les membres connectés depuis le ${formaterDateLongue(sortie.partageLe.slice(0, 10))}.`
                    : 'Privée : seulement dans votre journal.'}
                </p>
                <FormulairePartage
                  sortieId={sortie.id}
                  partage={sortie.partage}
                  autorise={peutPartager(sortie.origine)}
                />
                {sortie.partage === 'membres' ? (
                  <p>
                    <Link href={`/communaute/sorties/${sortie.id}`}>Voir la sortie dans la communauté</Link>
                  </p>
                ) : null}
              </section>

              <section aria-labelledby="gestion-titre">
                <h2 id="gestion-titre">Modifier ou supprimer</h2>
                <div className="btn-row">
                  <Link className="btn btn--ghost" href={`/mon-espace/sorties/${sortie.id}/modifier`}>
                    Modifier la sortie
                  </Link>
                </div>
                <details className="signalement">
                  <summary>Supprimer la sortie</summary>
                  <form action={supprimerMaSortie} className="form">
                    <input type="hidden" name="sortieId" value={sortie.id} />
                    <p className="field__hint">
                      Cette action efface la sortie, ses bravos et ses commentaires. Elle est définitive.
                    </p>
                    <div className="btn-row">
                      <button type="submit" className="btn btn--ghost">
                        Supprimer définitivement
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
