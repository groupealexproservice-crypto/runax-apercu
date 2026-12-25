import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BlocsCompares } from '@/components/lab/Blocs';
import { Imprimer } from '@/components/lab/Imprimer';
import { insecable, periodeDuBloc } from '@/components/lab/libelles';
import { Nombre } from '@/components/lab/Nature';
import { PageLab } from '@/components/lab/PageLab';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { supprimerMonRapport } from '@/lib/actions/lab';
import { formaterEntier, formaterKm } from '@/lib/domain/formats';
import { formaterMesure } from '@/lib/domain/mesures';
import { nomDeDistance } from '@/lib/domain/records';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue, formaterJourBref, formaterJour } from '@/lib/domain/validation';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { rapportDe } from '@/lib/serveur/lab';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/lab/rapports';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const { nom, rapports } = textesLab[await langueDeLaRequete()];
  return { title: `${rapports.titre}, ${nom}`, robots: { index: false, follow: false } };
}

/**
 * Un rapport tel qu'il a été figé : corriger le journal ensuite ne le change pas. La page s'imprime sans le reste du
 * site ; ses phrases se composent dans la langue de la page.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`${CHEMIN}/${id}`);
  const rapport = await rapportDe(usager.id, id);
  if (!rapport) notFound();
  const langue = await langueDeLaRequete();
  const { absent, rapport: t, rapports: liste, indicateurs, provenance, profil } = textesLab[langue];
  const { debut, fin, creeLe, contenu } = rapport;
  const { blocs, semaines, temps, estimation, mesures, donnees, note } = contenu;
  const titre = contenu.titre || periodeDuBloc(liste.sansTitre, { debut, fin }, langue);
  // La page dit déjà l'année : elle ne revient dans le tableau que si les semaines en touchent deux.
  const surDeuxAnnees = new Set(semaines.map((semaine) => semaine.debut.slice(0, 4))).size > 1;
  const plusLongueSemaine = Math.max(1, ...semaines.map(({ distanceM }) => distanceM));

  return (
    <PageLab
      langue={langue}
      titre={titre}
      lead={periodeDuBloc(remplir(t.lead, { date: formaterJour(creeLe, langue) }), { debut, fin }, langue)}
      fil={[{ href: CHEMIN, label: liste.fil }, { label: titre }]}
    >
      <div className="btn-row lab__ecran">
        <Imprimer libelle={t.imprimer} />
        <a className="btn btn--ghost" href={`${CHEMIN}/${id}/export?langue=${langue}`} download>
          {t.csv}
        </a>
      </div>
      {note ? (
        <section aria-labelledby="note-titre">
          <h2 id="note-titre">{t.note}</h2>
          <p className="texte-libre">{note}</p>
        </section>
      ) : null}
      <section aria-labelledby="resume-titre">
        <h2 id="resume-titre">{t.resume}</h2>
        <BlocsCompares avant={blocs.avant} apres={blocs.apres} reserves={blocs.reserves} langue={langue} />
      </section>
      <section aria-labelledby="semaines-titre">
        <h2 id="semaines-titre">{t.semaines}</h2>
        <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="semaines-legende">
          <table className="table table--dates">
            <caption id="semaines-legende" className="visually-hidden">
              {t.semainesLegende}
            </caption>
            <thead>
              <tr>
                <th scope="col">{t.colonnes.semaine}</th>
                <th scope="col">{t.colonnes.distance}</th>
                <th scope="col">{t.colonnes.courses}</th>
                <th scope="col">{t.colonnes.charge}</th>
              </tr>
            </thead>
            <tbody>
              {semaines.map((semaine) => (
                <tr key={semaine.debut}>
                  <th scope="row">{formaterJourBref(semaine.debut, langue, surDeuxAnnees)}</th>
                  <td>
                    {insecable(`${formaterKm(semaine.distanceM, langue)} km`)}
                    <span className="barre-lab" aria-hidden="true">
                      <span style={{ width: `${((semaine.distanceM / plusLongueSemaine) * 100).toFixed(1)}%` }} />
                    </span>
                  </td>
                  <td>{semaine.courses}</td>
                  <td>{semaine.charge === null ? absent : formaterEntier(semaine.charge, langue)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
      <section aria-labelledby="temps-titre">
        <h2 id="temps-titre">{t.temps}</h2>
        {temps.length === 0 ? (
          <p>{t.aucunTemps}</p>
        ) : (
          <dl className="etats-lab">
            {temps.map(({ distance, dureeS, date, nature }) => (
              <div key={distance}>
                <dt>{nomDeDistance(distance, langue)}</dt>
                <dd>
                  <strong>
                    <Nombre nature={nature} langue={langue}>
                      {formaterTemps(dureeS)}
                    </Nombre>
                  </strong>
                  <span className="muted">{formaterDateLongue(date, langue)}</span>
                </dd>
              </div>
            ))}
          </dl>
        )}
      </section>
      {estimation ? (
        <section aria-labelledby="estimations-titre">
          <h2 id="estimations-titre">{t.estimations}</h2>
          <p>
            {remplir(profil.temps.reference, {
              km: formaterKm(estimation.performance.distanceM, langue),
              temps: formaterTemps(estimation.performance.dureeS),
              date: formaterDateLongue(estimation.performance.date, langue),
            })}
          </p>
          <dl className="etats-lab">
            {estimation.temps.map(({ distance, temps: { basse, haute } }) => (
              <div key={distance}>
                <dt>{nomDeDistance(distance, langue)}</dt>
                <dd>
                  <Nombre nature="estimee" langue={langue}>
                    {remplir(profil.temps.entre, { bas: formaterTemps(basse), haut: formaterTemps(haute) })}
                  </Nombre>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      {mesures.length > 0 ? (
        <section aria-labelledby="mesures-titre">
          <h2 id="mesures-titre">{t.mesures}</h2>
          <dl className="etats-lab">
            {mesures.map(({ indicateur, nature, source, valeur, mesureLe }) => (
              <div key={`${indicateur}-${nature}`}>
                <dt>{indicateurs[indicateur].nom}</dt>
                <dd>
                  <strong>
                    <Nombre nature={nature} langue={langue}>
                      {formaterMesure(indicateur, valeur, langue)}
                    </Nombre>
                  </strong>
                  <span className="muted">
                    {remplir(provenance[source], { date: formaterDateLongue(mesureLe, langue) })}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>
      ) : null}
      <section aria-labelledby="donnees-titre">
        <h2 id="donnees-titre">{t.donnees}</h2>
        <ul className="liste-verifier">
          <li>{accorder(t.courses, donnees.sorties, langue)}</li>
          {donnees.sansEffort > 0 ? <li>{accorder(t.sansEffort, donnees.sansEffort, langue)}</li> : null}
          {donnees.sansTerrain > 0 ? <li>{accorder(t.sansTerrain, donnees.sansTerrain, langue)}</li> : null}
          {donnees.aVerifier > 0 ? <li>{accorder(t.aVerifier, donnees.aVerifier, langue)}</li> : null}
        </ul>
        <p>{t.mention}</p>
      </section>
      <div className="lab__ecran">
        <GesteConfirme
          action={supprimerMonRapport}
          champs={{ rapportId: id }}
          titre={t.supprimer.titre}
          avertissement={t.supprimer.texte}
          bouton={t.supprimer.bouton}
        />
      </div>
    </PageLab>
  );
}
