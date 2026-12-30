import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { libelleProtocole } from '@/lib/i18n/textes/performance';
import { raisonsConfiance, type PredictionCourse } from '@/lib/intelligence/prediction-course';
import type { ConflitTest } from '@/lib/performance-lab/essais';

/** Le groupe à corriger reste visible même lorsque le moteur s'abstient. Ce n'est pas une baisse de confiance calculée. */
export function ExplicationConflitTest({ conflit, langue }: { conflit?: ConflitTest; langue: Locale }) {
  if (!conflit) return null;
  const protocole = libelleProtocole(conflit.protocole, langue);
  const date = formaterDateLongue(conflit.date, langue);
  return (
    <p className="small" data-testid="tests-contradictoires">
      {langue === 'fr'
        ? `Tests validés contradictoires : ${protocole}, ${date}. Aucun de ces tests n’est retenu. Vérifiez les mesures dans le laboratoire.`
        : `Conflicting validated tests: ${protocole}, ${date}. None of these tests is used. Check the measurements in the lab.`}
    </p>
  );
}

interface Raisons {
  prediction: PredictionCourse;
  langue: Locale;
}

/** Pourquoi la confiance de l'estimation baisse. */
export function ListeRaisons({ prediction, langue }: Raisons) {
  const raisons = raisonsConfiance(prediction);
  if (raisons.length === 0) return null;
  return (
    <ul className="small">
      {raisons.map((raison) => (
        <li key={raison.code}>{raison[langue]}</li>
      ))}
    </ul>
  );
}

/** Ces raisons et, séparément, pourquoi un groupe de tests a été écarté. */
export function RaisonsConfiance({ prediction, langue }: Raisons) {
  return (
    <>
      <ExplicationConflitTest conflit={prediction.conflitTest} langue={langue} />
      <ListeRaisons prediction={prediction} langue={langue} />
    </>
  );
}
