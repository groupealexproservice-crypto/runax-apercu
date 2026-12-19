'use client';

import Link from 'next/link';
import { useActionState, useMemo, useState } from 'react';
import { PlanAffiche } from '@/components/entrainement/PlanAffiche';
import { enregistrerPlan, modifierMonPlan } from '@/lib/actions/plans';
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

/**
 * Enregistre le plan affiché dans Mon espace, ou les modifications d'un plan existant. Seuls les paramètres sont
 * envoyés : le serveur régénère le plan et ne retient que ce qu'il a lui-même produit.
 */
function EnregistrementPlan({
  parametres,
  connecte,
  planId,
}: {
  parametres: ParametresPlan;
  connecte: boolean;
  planId?: string;
}) {
  const [etat, action, enCours] = useActionState(planId ? modifierMonPlan : enregistrerPlan, {});

  if (!connecte) {
    return (
      <p>
        <Link href="/compte/connexion?suite=/entrainement/plans">Connectez-vous</Link> pour garder ce plan dans Mon
        espace.
      </p>
    );
  }

  return (
    <form action={action} className="form">
      {planId ? <input type="hidden" name="planId" value={planId} /> : null}
      <input type="hidden" name="discipline" value={parametres.discipline} />
      <input type="hidden" name="objectif" value={parametres.objectif} />
      <input type="hidden" name="niveau" value={parametres.niveau} />
      <input type="hidden" name="semaines" value={parametres.semaines} />
      {parametres.joursDisponibles.map((jour) => (
        <input key={jour} type="hidden" name="jours" value={jour} />
      ))}
      <input type="hidden" name="sortieLongueJour" value={parametres.sortieLongueJour ?? ''} />
      <input type="hidden" name="dureeDepartMin" value={parametres.dureeDepartMin ?? ''} />
      {planId ? (
        <label className="field">
          <input type="checkbox" name="validationAthlete" value="oui" required />
          <span>Je valide cette modification du plan. Le nouveau contenu remplace l’ancien.</span>
        </label>
      ) : null}
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || etat.reussi === true}>
          {planId ? 'Enregistrer les modifications' : 'Enregistrer dans Mon espace'}
        </button>
      </div>
      {etat.message ? (
        <p
          className={`form-status ${etat.reussi ? 'form-status--ok' : 'form-status--error'}`}
          role={etat.reussi ? 'status' : 'alert'}
        >
          {etat.message} {etat.reussi ? <Link href="/mon-espace/plans">Voir mes plans</Link> : null}
        </p>
      ) : null}
    </form>
  );
}

/** Plan existant à modifier : son identifiant et ses paramètres actuels. */
export interface PlanAModifier {
  planId: string;
  parametres: ParametresPlan;
}

export function GenerateurPlan({ connecte, modification }: { connecte: boolean; modification?: PlanAModifier }) {
  const [etape, setEtape] = useState(0);
  const [p, setP] = useState<ParametresPlan>(modification?.parametres ?? DEFAUT);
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
              max={LIMITES_PLAN.dureeDepartMax}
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
          <PlanAffiche plan={genere} />
          <EnregistrementPlan parametres={genere.parametres} connecte={connecte} planId={modification?.planId} />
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
