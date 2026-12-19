'use client';

import { useState } from 'react';
import type { SemainePlan } from '@/lib/domain/plan';
import { NOMS_JOURS } from '@/lib/domain/plan';

const ONGLETS = [
  { id: '5km', fr: '5 km', en: '5 km' },
  { id: '10km', fr: '10 km', en: '10 km' },
  { id: 'semi', fr: 'Semi-marathon', en: 'Half marathon' },
  { id: 'marathon', fr: 'Marathon', en: 'Marathon' },
] as const;

type ObjectifId = (typeof ONGLETS)[number]['id'];

export function ObjectifsSemaine({
  semaines,
  langue,
}: {
  semaines: Record<ObjectifId, SemainePlan>;
  langue: 'fr' | 'en';
}) {
  const [objectif, setObjectif] = useState<ObjectifId>('10km');
  const semaine = semaines[objectif];
  const jours = NOMS_JOURS.map((nom, index) => {
    const seance = semaine.seances.find((item) => item.jour === index);
    return { nom, seance };
  });

  return (
    <div>
      <div className="objectifs" role="tablist" aria-label={langue === 'en' ? 'Goal' : 'Objectif'}>
        {ONGLETS.map((onglet) => (
          <button
            key={onglet.id}
            type="button"
            role="tab"
            aria-selected={objectif === onglet.id}
            onClick={() => setObjectif(onglet.id)}
          >
            {langue === 'en' ? onglet.en : onglet.fr}
          </button>
        ))}
      </div>
      <div className="grille-semaine">
        {jours.map(({ nom, seance }) => (
          <article key={nom}>
            <p className="card__meta">{langue === 'en' ? nomAnglais(nom) : nom}</p>
            <h3>
              {seance
                ? langue === 'en'
                  ? titreAnglais(seance.titre)
                  : seance.titre
                : langue === 'en'
                  ? 'Rest'
                  : 'Repos'}
            </h3>
            <p>
              {seance
                ? `${seance.dureeMin} min`
                : langue === 'en'
                  ? 'No session in this sample.'
                  : 'Pas de séance dans cet exemple.'}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}

function nomAnglais(nom: string): string {
  const noms: Record<string, string> = {
    Lundi: 'Monday',
    Mardi: 'Tuesday',
    Mercredi: 'Wednesday',
    Jeudi: 'Thursday',
    Vendredi: 'Friday',
    Samedi: 'Saturday',
    Dimanche: 'Sunday',
  };
  return noms[nom] ?? nom;
}

function titreAnglais(titre: string): string {
  const titres: Record<string, string> = {
    'Footing facile': 'Easy run',
    Fractionné: 'Intervals',
    Seuil: 'Threshold',
    Côtes: 'Hills',
    'Sortie longue': 'Long run',
    Repos: 'Rest',
  };
  return titres[titre] ?? titre;
}
