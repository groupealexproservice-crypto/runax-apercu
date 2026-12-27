'use client';

import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { useLangue } from '@/components/i18n/Langue';
import { formaterKm } from '@/lib/domain/formats';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { textesEspaceCoach } from '@/lib/i18n/textes/espace-coach';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { validerTestCoachLab } from '@/lib/actions/performance-lab';

export function TestsLabCoach({
  affectationId,
  tests,
}: {
  affectationId: string;
  tests: {
    id: string;
    date: string;
    protocole: string;
    distanceM: number;
    dureeS: number;
    valideHumain: boolean;
  }[];
}) {
  const langue = useLangue();
  const t = textesEspaceCoach[langue].suivi;
  const protocoles = textesPerformance[langue].atelier.protocoles;

  return (
    <section className="pile" aria-labelledby="tests-lab-titre">
      <h2 id="tests-lab-titre">{t.testsLab}</h2>
      <p>{t.testsLabLead}</p>
      {tests.length === 0 ? (
        <p>{t.aucunTestLab}</p>
      ) : (
        <ul className="liste-simple">
          {tests.map((test) => (
            <li key={test.id}>
              <p>
                {test.valideHumain ? t.testValide : t.testEnAttente} ·{' '}
                {ligneTestCoach(
                  formaterDateLongue(test.date, langue),
                  protocoles[test.protocole as keyof typeof protocoles] ?? test.protocole,
                  formaterKm(test.distanceM, langue),
                  formaterTemps(test.dureeS),
                )}
              </p>
              {test.valideHumain ? null : (
                <BoutonCoaching
                  action={validerTestCoachLab}
                  champs={{ affectationId, testId: test.id }}
                  libelle={t.validerTest}
                />
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

function ligneTestCoach(date: string, protocole: string, km: string, temps: string): string {
  const distance = protocole.replaceAll('\u00a0', ' ') === `${km} km` ? '' : ` · ${km} km`;
  return `${date} · ${protocole}${distance} · ${temps}`;
}
