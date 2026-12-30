/** Répétitions d'une course, sur la page de l'objectif. Rendu serveur ; les chiffres viennent de lib/performance-lab/repetitions.ts. */
import { Lien } from '@/components/i18n/Langue';
import { FormulaireRepetition, ListeRepetitions } from '@/components/objectifs/FormulaireRepetition';
import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesRepetitions } from '@/lib/i18n/textes/repetitions';
import type { Repetition, SortieRepetee } from '@/lib/serveur/repetitions-course';

export function Repetitions({
  objectifId,
  repetitions,
  candidates,
  langue,
}: {
  objectifId: string;
  repetitions: readonly Repetition[];
  candidates: readonly SortieRepetee[];
  langue: Locale;
}) {
  const t = textesRepetitions[langue];
  const jour = (date: string) => formaterDateLongue(date, langue);
  const mesures = ({ distanceM, dureeS }: SortieRepetee) =>
    remplir(t.mesures, {
      km: formaterKm(distanceM, langue),
      temps: formaterTemps(dureeS),
      allure: formaterTemps(dureeS / (distanceM / 1000)),
    });
  return (
    <section aria-labelledby="repetitions-titre" className="pile">
      <h2 id="repetitions-titre">{t.titre}</h2>
      <p>{t.lead}</p>
      <ListeRepetitions
        objectifId={objectifId}
        lignes={repetitions.map(({ id, version, essais, ravitaillement, bilan, sortie, allure }) => ({
          id,
          contenu: (
            <>
              <p className="carte-sortie__meta">{jour(sortie.date)}</p>
              <h3 className="carte-sortie__titre">
                <Lien href={`/mon-espace/sorties/${sortie.id}`}>{sortie.titre}</Lien>
              </h3>
              <p>{mesures(sortie)}</p>
              <p className="small">
                {allure === 'sansTemps'
                  ? t.sansTemps
                  : allure === 'sansPassages'
                    ? t.sansPassages
                    : remplir(accorder(t.allureVisee, allure.tenus, langue), {
                        mesures: allure.mesures,
                        allure: formaterTemps(allure.viseeSKm),
                      })}
              </p>
              <dl className="faits">
                {[
                  { nom: t.essaye, valeur: essais.map((essai) => t.essais[essai]).join(', ') },
                  { nom: t.pris, valeur: ravitaillement },
                  { nom: t.bilan, valeur: bilan },
                ]
                  .filter(({ valeur }) => valeur !== '')
                  .map(({ nom, valeur }) => (
                    <div key={nom}>
                      <dt>{nom}</dt>
                      <dd className="texte-libre">{valeur}</dd>
                    </div>
                  ))}
              </dl>
              <details className="signalement">
                <summary>{t.modifier}</summary>
                <FormulaireRepetition
                  objectifId={objectifId}
                  repetition={{ id, version, essais, ravitaillement, bilan }}
                />
              </details>
            </>
          ),
        }))}
      />
      {candidates.length === 0 ? (
        <p>{t.aucuneSortie}</p>
      ) : (
        <details className="signalement">
          <summary>{t.ajouter}</summary>
          <FormulaireRepetition
            objectifId={objectifId}
            candidates={candidates.map((sortie) => ({
              valeur: sortie.id,
              libelle: `${jour(sortie.date)} · ${sortie.titre} · ${formaterKm(sortie.distanceM, langue)} km`,
            }))}
          />
        </details>
      )}
    </section>
  );
}

/** Sur la page d'une stratégie : ce qui a été pris en répétition, à côté de ce qui est prévu. */
export function RavitaillementsEssayes({
  objectifId,
  repetitions,
  langue,
}: {
  objectifId: string;
  repetitions: readonly Repetition[];
  langue: Locale;
}) {
  const t = textesRepetitions[langue].essayes;
  const essayes = repetitions.filter(({ ravitaillement }) => ravitaillement !== '');
  if (essayes.length === 0) return null;
  return (
    <>
      <h3>{t.titre}</h3>
      <ul>
        {essayes.map(({ id, sortie, ravitaillement }) => (
          <li key={id}>
            {formaterDateLongue(sortie.date, langue)} · {formaterKm(sortie.distanceM, langue)} km
            <br />
            <span className="texte-libre">{ravitaillement}</span>
          </li>
        ))}
      </ul>
      <p>
        <Lien href={`/mon-espace/objectifs/${objectifId}`}>{t.lien}</Lien>
      </p>
    </>
  );
}
