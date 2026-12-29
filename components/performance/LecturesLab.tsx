/**
 * Estimation de course et signaux du laboratoire : les mêmes moteurs que la page Intelligence, donc les mêmes résultats
 * pour un même journal. La fatigue déclarée fait exception, et l'écran le dit. Rien n'est calculé ici.
 */
import { formaterTemps } from '@/lib/domain/temps';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesIntelligence } from '@/lib/i18n/textes/intelligence';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import type { MoteursLab } from '@/lib/performance-lab/moteurs';
import { libelleConfiance } from '@/lib/science/libelles';
import { ExplicationConflitTest, RaisonsConfiance } from './RaisonsConfiance';

export function LecturesLab({ moteurs, langue }: { moteurs: MoteursLab; langue: Locale }) {
  const t = textesPerformance[langue];
  const { prediction, signaux, allureComparable } = moteurs;
  const { estimeS, basS, hautS } = prediction;
  return (
    <>
      <p data-testid="lab-prediction">
        {estimeS === null || basS === null || hautS === null
          ? t.labPredictionAbsente
          : remplir(t.labPrediction, {
              temps: formaterTemps(estimeS),
              bas: formaterTemps(basS),
              haut: formaterTemps(hautS),
              confiance: libelleConfiance(prediction.confiance, langue),
            })}
      </p>
      <RaisonsConfiance prediction={prediction} langue={langue} />
      {moteurs.athlete.conflitTest &&
      (moteurs.athlete.conflitTest.date !== prediction.conflitTest?.date ||
        moteurs.athlete.conflitTest.protocole !== prediction.conflitTest?.protocole) ? (
        <ExplicationConflitTest conflit={moteurs.athlete.conflitTest} langue={langue} />
      ) : null}
      <h3>{t.labSignaux}</h3>
      {signaux.length === 0 ? (
        <p>{t.labAucunSignal}</p>
      ) : (
        <ul>
          {signaux.map((signal) => (
            <li key={signal.code}>{t.labSignal[signal.code]}</li>
          ))}
        </ul>
      )}
      {allureComparable === null ? <p className="small">{textesIntelligence[langue].allureIndisponible}</p> : null}
      <p className="small">{t.labFatigue}</p>
    </>
  );
}
