/** Tous les athlètes d'un coach dans un même tableau. Rendu serveur ; les chiffres viennent de lib/domain/ensemble-coach.ts. */
import { Lien } from '@/components/i18n/Langue';
import { JOURS_ENSEMBLE, parAlertePuisNom, type EnsembleAthlete } from '@/lib/domain/ensemble-coach';
import type { SemaineSuivie } from '@/lib/domain/fenetres';
import { formaterKm } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { libelleChargeEtat } from '@/lib/science';

export interface LigneEnsemble extends EnsembleAthlete {
  affectationId: string;
  pseudo: string;
  /** Jour où le suivi commence. */
  debut: string | null;
  alertes: number;
  course: { date: string; distanceM: number } | null;
}

export function EnsembleAthletes({ lignes, langue }: { lignes: readonly LigneEnsemble[]; langue: Locale }) {
  const t = textesEspaceCoach[langue].ensemble;
  const jour = (date: string) => formaterDateLongue(date, langue);
  const semaine = ({ distanceM, seances }: SemaineSuivie) => (
    <>
      {formaterKm(distanceM, langue)}&nbsp;km
      <br />
      <span className="small">{accorder(t.activites, seances, langue)}</span>
    </>
  );
  const actifs = lignes.filter(({ recente }) => recente.seances > 0).length;
  return (
    <section className="pile">
      <h2 id="ensemble-titre">{t.titre}</h2>
      <p>
        {remplir(accorder(t.resume, lignes.length, langue), { actifs })} {t.lead}
      </p>
      <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="ensemble-titre">
        <table className="table table--dates table--noms table--texte">
          <thead>
            <tr>
              <th scope="col">{t.athlete}</th>
              <th scope="col">{t.alertes}</th>
              <th scope="col">{t.recente}</th>
              <th scope="col">{t.precedente}</th>
              <th scope="col">{t.charge}</th>
              <th scope="col">{t.derniere}</th>
              <th scope="col">{t.course}</th>
            </tr>
          </thead>
          <tbody>
            {[...lignes].sort(parAlertePuisNom).map((ligne) => (
              <tr key={ligne.affectationId}>
                <th scope="row">
                  <Lien href={`/mon-espace/coach/athletes/${ligne.affectationId}`}>{ligne.pseudo}</Lien>
                </th>
                <td>{ligne.alertes > 0 ? <strong>{ligne.alertes}</strong> : 0}</td>
                <td>
                  {semaine(ligne.recente)}
                  {ligne.incomplete && ligne.debut ? (
                    <>
                      <br />
                      <span className="small">{remplir(t.incomplete, { date: jour(ligne.debut) })}</span>
                    </>
                  ) : null}
                </td>
                <td>{ligne.precedente ? semaine(ligne.precedente) : t.avantSuivi}</td>
                <td>{libelleChargeEtat(ligne.recente.charge, ligne.recente.chargeEtat, langue)}</td>
                <td>{ligne.derniere ? jour(ligne.derniere) : remplir(t.aucuneDerniere, { jours: JOURS_ENSEMBLE })}</td>
                <td>
                  {ligne.course ? (
                    <>
                      {jour(ligne.course.date)}
                      <br />
                      <span className="small">{formaterKm(ligne.course.distanceM, langue)}&nbsp;km</span>
                    </>
                  ) : (
                    t.aucuneCourse
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
