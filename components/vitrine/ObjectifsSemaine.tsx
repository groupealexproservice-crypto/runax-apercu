'use client';

import { useState } from 'react';

const ONGLETS = [
  { id: '5km', fr: '5 km', en: '5 km' },
  { id: '10km', fr: '10 km', en: '10 km' },
  { id: 'semi', fr: 'Semi-marathon', en: 'Half marathon' },
  { id: 'marathon', fr: 'Marathon', en: 'Marathon' },
] as const;

type ObjectifId = (typeof ONGLETS)[number]['id'];

const JOURS_FR = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'] as const;
const JOURS_EN = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;

const SEMAINES: Record<
  ObjectifId,
  { focusFr: string; focusEn: string; jours: readonly (readonly [string, string] | null)[] }
> = {
  '5km': {
    focusFr: 'Vitesse, économie de course et régularité',
    focusEn: 'Speed, running economy and consistency',
    jours: [
      null,
      ['Fractionné court', 'Short intervals'],
      null,
      ['Endurance fondamentale', 'Easy aerobic'],
      null,
      ['Allure spécifique 5 km', '5 km pace'],
      ['Sortie longue facile', 'Easy long run'],
    ],
  },
  '10km': {
    focusFr: 'Seuil aérobie, tenue d’allure et progression maîtrisée',
    focusEn: 'Aerobic threshold, pace control and steady progress',
    jours: [
      null,
      ['Seuil / Tempo', 'Threshold / Tempo'],
      null,
      ['Endurance fondamentale', 'Easy aerobic'],
      null,
      ['Intervalles 1 000 m', '1 000 m intervals'],
      ['Sortie longue', 'Long run'],
    ],
  },
  semi: {
    focusFr: 'Endurance spécifique, résistance musculaire et gestion d’effort',
    focusEn: 'Specific endurance, muscular resistance and effort control',
    jours: [
      null,
      ['Intervalles au seuil', 'Threshold intervals'],
      ['Footing de récupération', 'Recovery jog'],
      null,
      ['Allure semi-marathon', 'Half marathon pace'],
      null,
      ['Sortie longue progressive', 'Progressive long run'],
    ],
  },
  marathon: {
    focusFr: 'Volume structuré, économie à l’allure cible et récupération',
    focusEn: 'Structured volume, economy at goal pace and recovery',
    jours: [
      null,
      ['Qualité / Seuil', 'Quality / Threshold'],
      ['Endurance fondamentale', 'Easy aerobic'],
      null,
      ['Allure marathon', 'Marathon pace'],
      ['Récupération active', 'Active recovery'],
      ['Sortie longue', 'Long run'],
    ],
  },
};

export function ObjectifsSemaine({ langue }: { langue: 'fr' | 'en' }) {
  const [objectif, setObjectif] = useState<ObjectifId>('10km');
  const semaine = SEMAINES[objectif];
  const anglais = langue === 'en';

  return (
    <div>
      <div className="objectifs" role="tablist" aria-label={anglais ? 'Goal' : 'Objectif'}>
        {ONGLETS.map((onglet) => (
          <button
            key={onglet.id}
            type="button"
            role="tab"
            aria-selected={objectif === onglet.id}
            onClick={() => setObjectif(onglet.id)}
          >
            {anglais ? onglet.en : onglet.fr}
          </button>
        ))}
      </div>
      <p className="bandeau-exemple">
        {anglais
          ? 'Indicative sample structure. Your paces, volumes and training days are personalized by your human coach after assessment — 35 CAD/month + taxes.'
          : 'Exemple indicatif de structure. Vos allures, volumes et jours d’entraînement sont personnalisés par votre coach humain après évaluation — 35 $ CA/mois + taxes.'}
      </p>
      <p className="small">{anglais ? semaine.focusEn : semaine.focusFr}</p>
      <div className="grille-semaine">
        {semaine.jours.map((seance, index) => (
          <article key={JOURS_FR[index]}>
            <p className="card__meta">{anglais ? JOURS_EN[index] : JOURS_FR[index]}</p>
            <h3>{seance ? (anglais ? seance[1] : seance[0]) : anglais ? 'Rest' : 'Repos'}</h3>
            <p>
              {seance
                ? anglais
                  ? 'Sample session.'
                  : 'Séance d’exemple.'
                : anglais
                  ? 'No session in this sample.'
                  : 'Pas de séance dans cet exemple.'}
            </p>
          </article>
        ))}
      </div>
    </div>
  );
}
