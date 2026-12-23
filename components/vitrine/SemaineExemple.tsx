'use client';

import { useState } from 'react';
import type { TextesAccueil } from '@/lib/i18n/textes/accueil';
import { typographier } from '@/lib/i18n/typographie';

/** Semaine d'exemple selon l'objectif choisi. Aucune allure n'est donnée. */
export function SemaineExemple({ textes: t }: { textes: TextesAccueil['semaine'] }) {
  const [choisi, setChoisi] = useState(1);
  return (
    <>
      <div className="chips" role="group" aria-label={t.objectif}>
        {t.objectifs.map((objectif, rang) => (
          <button
            key={objectif.nom}
            type="button"
            className="chip"
            aria-pressed={rang === choisi}
            onClick={() => setChoisi(rang)}
          >
            {objectif.nom}
          </button>
        ))}
      </div>
      <p aria-live="polite">{t.objectifs[choisi]?.accent}</p>
      <ol className="semaine-exemple">
        {t.jours.map((jour, rang) => {
          const seance = t.objectifs[choisi]?.seances[rang] ?? t.repos;
          return (
            <li key={jour} data-repos={seance === t.repos ? 'oui' : undefined}>
              <span className="semaine-exemple__jour">{jour}</span>
              <span className="semaine-exemple__seance">{typographier(seance)}</span>
            </li>
          );
        })}
      </ol>
    </>
  );
}
