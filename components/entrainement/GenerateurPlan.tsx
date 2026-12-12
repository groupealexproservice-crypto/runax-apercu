'use client';

import { useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import { HealthNote } from '@/components/ui/HealthNote';
import {
  LIMITES_PLAN,
  OBJECTIFS,
  genererPlan,
  validerParametres,
  type Discipline,
  type Jour,
  type Niveau,
  type ParametresPlan,
} from '@/lib/domain/plan';

const JOURS: { valeur: Jour; nom: string }[] = [
  { valeur: 0, nom: 'Lundi' },
  { valeur: 1, nom: 'Mardi' },
  { valeur: 2, nom: 'Mercredi' },
  { valeur: 3, nom: 'Jeudi' },
  { valeur: 4, nom: 'Vendredi' },
  { valeur: 5, nom: 'Samedi' },
  { valeur: 6, nom: 'Dimanche' },
];

const DISCIPLINES: { valeur: Discipline; nom: string }[] = [
  { valeur: 'piste', nom: 'Piste' },
  { valeur: 'route', nom: 'Route' },
  { valeur: 'trail', nom: 'Trail' },
];

const NIVEAUX: { valeur: Niveau; nom: string }[] = [
  { valeur: 'debutant', nom: 'Débutant' },
  { valeur: 'intermediaire', nom: 'Intermédiaire' },
  { valeur: 'avance', nom: 'Avancé' },
];

const ETAPES = ['Objectif', 'Disponibilités', 'Plan'] as const;

const DEFAUT: ParametresPlan = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'intermediaire',
  semaines: 8,
  joursDisponibles: [1, 3, 5, 6],
  sortieLongueJour: 6,
  dureeDepartMin: 60,
};

export function GenerateurPlan() {
  const [etape, setEtape] = useState(0);
  const [p, setP] = useState<ParametresPlan>(DEFAUT);
  const [genere, setGenere] = useState<ReturnType<typeof genererPlan> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const objectifs = useMemo(() => OBJECTIFS.filter((o) => o.discipline === p.discipline), [p.discipline]);

  const majDiscipline = (d: Discipline) => {
    const premier = OBJECTIFS.find((o) => o.discipline === d);
    setP((x) => ({ ...x, discipline: d, objectif: premier?.id ?? x.objectif }));
  };

  const basculerJour = (jour: Jour) => {
    setP((x) => {
      const deja = x.joursDisponibles.includes(jour);
      const jours = deja
        ? x.joursDisponibles.filter((j) => j !== jour)
        : [...x.joursDisponibles, jour].sort((a, b) => a - b);
      return { ...x, joursDisponibles: jours as Jour[] };
    });
  };

  const generer = () => {
    const probleme = validerParametres(p);
    if (probleme) {
      setErreur(probleme);
      return;
    }
    setErreur(null);
    setGenere(genererPlan(p));
    setEtape(2);
  };

  const suivant = () => {
    if (etape === 0) setEtape(1);
    else if (etape === 1) generer();
  };

  const nomJour = (j: Jour) => JOURS.find((x) => x.valeur === j)?.nom ?? '';
  const sortiesPossibles = [...p.joursDisponibles].sort((a, b) => a - b);

  return (
    <div className="outil">
      <ol className="etapes" aria-label="Étapes du plan">
        {ETAPES.map((nom, i) => (
          <li key={nom} aria-current={i === etape ? 'step' : undefined}>
            {i + 1}. {nom}
          </li>
        ))}
      </ol>

      {etape === 0 ? (
        <form className="outil" onSubmit={(e) => e.preventDefault()}>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            <legend style={{ marginBottom: 'var(--sp-2)', fontWeight: 600 }}>Discipline</legend>
            <div className="checks" role="radiogroup" aria-label="Discipline">
              {DISCIPLINES.map((d) => (
                <label key={d.valeur}>
                  <input
                    type="radio"
                    name="discipline"
                    value={d.valeur}
                    checked={p.discipline === d.valeur}
                    onChange={() => majDiscipline(d.valeur)}
                  />
                  {d.nom}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field">
            <span>Objectif</span>
            <select
              className="select"
              value={p.objectif}
              onChange={(e) => setP((x) => ({ ...x, objectif: e.target.value }))}
            >
              {objectifs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>

          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            <legend style={{ marginBottom: 'var(--sp-2)', fontWeight: 600 }}>Niveau</legend>
            <div className="checks" role="radiogroup" aria-label="Niveau">
              {NIVEAUX.map((n) => (
                <label key={n.valeur}>
                  <input
                    type="radio"
                    name="niveau"
                    value={n.valeur}
                    checked={p.niveau === n.valeur}
                    onChange={() => setP((x) => ({ ...x, niveau: n.valeur }))}
                  />
                  {n.nom}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={suivant}>
              Continuer
            </button>
          </div>
        </form>
      ) : null}

      {etape === 1 ? (
        <form className="outil" onSubmit={(e) => e.preventDefault()}>
          <label className="field">
            <span>
              Durée du plan (semaines, de {LIMITES_PLAN.semainesMin} à {LIMITES_PLAN.semainesMax})
            </span>
            <input
              className="input"
              type="number"
              min={LIMITES_PLAN.semainesMin}
              max={LIMITES_PLAN.semainesMax}
              value={p.semaines}
              onChange={(e) => setP((x) => ({ ...x, semaines: Number(e.target.value) }))}
            />
          </label>

          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            <legend style={{ marginBottom: 'var(--sp-2)', fontWeight: 600 }}>
              Jours disponibles ({LIMITES_PLAN.joursMin} à {LIMITES_PLAN.joursMax})
            </legend>
            <div className="checks">
              {JOURS.map((j) => (
                <label key={j.valeur}>
                  <input
                    type="checkbox"
                    checked={p.joursDisponibles.includes(j.valeur)}
                    onChange={() => basculerJour(j.valeur)}
                  />
                  {j.nom}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field">
            <span>Jour de la sortie longue</span>
            <select
              className="select"
              value={p.sortieLongueJour ?? ''}
              onChange={(e) => setP((x) => ({ ...x, sortieLongueJour: Number(e.target.value) as Jour }))}
            >
              {sortiesPossibles.map((j) => (
                <option key={j} value={j}>
                  {nomJour(j)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>Durée visée pour la première semaine (minutes)</span>
            <input
              className="input"
              type="number"
              min={LIMITES_PLAN.dureeDepartMin}
              step={5}
              value={p.dureeDepartMin ?? LIMITES_PLAN.dureeDepartMin}
              onChange={(e) => setP((x) => ({ ...x, dureeDepartMin: Number(e.target.value) }))}
            />
          </label>

          {erreur ? (
            <p className="form-status form-status--error" role="alert">
              {erreur}
            </p>
          ) : null}

          <div className="btn-row">
            <button type="button" className="btn btn--ghost" onClick={() => setEtape(0)}>
              Précédent
            </button>
            <button type="button" className="btn btn--primary" onClick={suivant}>
              Générer le plan d&apos;exemple
            </button>
          </div>
        </form>
      ) : null}

      {etape === 2 && genere ? (
        <div className="outil">
          <p>
            <Badge variant="example">Exemple : à valider par un entraîneur avant usage</Badge>
          </p>
          <p className="outil__etiquette">
            Structure générée à partir de vos réponses. Aucune allure cible n&apos;est calculée ici ; le plan ne tient
            pas compte de votre historique médical.
          </p>
          {genere.semaines.map((s) => (
            <article key={s.numero} className="plan-semaine">
              <h3>
                Semaine {s.numero}
                {s.allegee ? ' · allégée' : ''}
              </h3>
              <p>
                Phase : {s.phase === 'base' ? 'base' : s.phase === 'developpement' ? 'développement' : 'affûtage'} ·
                volume total {s.dureeTotaleMin} min
              </p>
              <ol>
                {s.seances.map((seance) => (
                  <li key={`${s.numero}-${seance.jour}-${seance.type}`}>
                    <strong>
                      {nomJour(seance.jour)} : {seance.titre}
                    </strong>{' '}
                    · {seance.dureeMin} min
                    <p>{seance.description}</p>
                  </li>
                ))}
              </ol>
            </article>
          ))}
          <HealthNote physio />
          <div className="btn-row">
            <button type="button" className="btn btn--ghost" onClick={() => setEtape(1)}>
              Modifier les paramètres
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setGenere(null);
                setEtape(0);
              }}
            >
              Recommencer
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
