import type { Locale } from '@/lib/i18n/locales';
import { raisonsConfiance, type PredictionCourse } from '@/lib/intelligence/prediction-course';

/** Pourquoi la confiance de l'estimation baisse, juste sous elle. Rien quand elle est élevée. */
export function RaisonsConfiance({ prediction, langue }: { prediction: PredictionCourse; langue: Locale }) {
  const raisons = raisonsConfiance(prediction);
  return raisons.length === 0 ? null : (
    <ul className="small">
      {raisons.map((raison) => (
        <li key={raison.code}>{raison[langue]}</li>
      ))}
    </ul>
  );
}
