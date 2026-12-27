'use client';

import { useActionState, useMemo, useState } from 'react';
import { PlanAffiche } from '@/components/entrainement/PlanAffiche';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { enregistrerPlan, modifierMonPlan } from '@/lib/actions/plans';
import {
  LIMITES_PLAN,
  OBJECTIFS,
  genererPlan,
  jourDeSortieLongue,
  libelleObjectif,
  nomJour,
  validerParametres,
  type Discipline,
  type Jour,
  type Niveau,
  type ParametresPlan,
} from '@/lib/domain/plan';
import { formaterKm } from '@/lib/domain/formats';
import { remplir } from '@/lib/i18n/remplir';
import { textesPlans } from '@/lib/i18n/textes/plans';

const JOURS: readonly Jour[] = [0, 1, 2, 3, 4, 5, 6];
const DISCIPLINES: readonly Discipline[] = ['piste', 'route', 'trail'];
const NIVEAUX: readonly Niveau[] = ['debutant', 'intermediaire', 'avance'];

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
 * envoyés : le serveur régénère le plan et ne retient que ce qu'il a lui-même produit. Le plan est gardé en français ;
 * « Mes plans » le montre dans la langue de la page.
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
  const t = textesPlans[useLangue()].enregistrement;

  if (!connecte) {
    return (
      <p>
        {texteRiche(t.connexion, {
          connexion: (contenu) => <Lien href="/compte/connexion?suite=/entrainement/plans">{contenu}</Lien>,
        })}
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
          <span>{t.validation}</span>
        </label>
      ) : null}
      <div className="btn-row">
        <button type="submit" className="btn btn--primary" disabled={enCours || etat.reussi === true}>
          {planId ? t.enregistrerModifications : t.enregistrer}
        </button>
      </div>
      {etat.message ? (
        <p
          className={`form-status ${etat.reussi ? 'form-status--ok' : 'form-status--error'}`}
          role={etat.reussi ? 'status' : 'alert'}
        >
          {etat.message} {etat.reussi ? <Lien href="/mon-espace/plans">{t.voirPlans}</Lien> : null}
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

/**
 * Générateur de plan d'exemple, dans la langue de la page (lib/i18n/textes/plans.ts) : libellés, objectifs, jours,
 * messages de la validation et plan généré. Dans Mon espace, le même formulaire modifie un plan enregistré.
 */
export function GenerateurPlan({
  connecte,
  modification,
  depart,
  journal,
}: {
  connecte: boolean;
  modification?: PlanAModifier;
  depart?: ParametresPlan;
  journal?: { minutes: number; metres: number; courses: number; source: 'journal' | 'profil' | 'defaut' };
}) {
  const langue = useLangue();
  const t = textesPlans[langue];
  const [etape, setEtape] = useState(0);
  const [p, setP] = useState<ParametresPlan>(modification?.parametres ?? depart ?? DEFAUT);
  const [genere, setGenere] = useState<ReturnType<typeof genererPlan> | null>(null);
  const [erreur, setErreur] = useState<string | null>(null);

  const objectifs = useMemo(() => OBJECTIFS.filter((o) => o.discipline === p.discipline), [p.discipline]);
  const etapes = [t.etapes.objectif, t.etapes.disponibilites, t.etapes.plan];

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
    const probleme = validerParametres(p, langue);
    if (probleme) {
      setErreur(probleme);
      return;
    }
    setErreur(null);
    setGenere(genererPlan(p, langue));
    setEtape(2);
  };

  const suivant = () => {
    if (etape === 0) setEtape(1);
    else if (etape === 1) generer();
  };

  const sortiesPossibles = [...p.joursDisponibles].sort((a, b) => a - b);

  return (
    <div className="outil">
      {journal ? (
        <aside className="callout" aria-labelledby="journal-plan-titre">
          <h2 id="journal-plan-titre">{t.journal.titre}</h2>
          <p>
            {journal.source === 'journal'
              ? remplir(t.journal.avecCourses, {
                  minutes: journal.minutes,
                  km: formaterKm(journal.metres, langue),
                })
              : journal.source === 'profil'
                ? remplir(t.journal.depuisProfil, { minutes: journal.minutes })
                : t.journal.sansCourse}
          </p>
          <p className="small">{t.journal.exemple}</p>
        </aside>
      ) : null}
      <ol className="etapes" aria-label={t.etapes.legende}>
        {etapes.map((nom, i) => (
          <li key={nom} aria-current={i === etape ? 'step' : undefined}>
            {i + 1}. {nom}
          </li>
        ))}
      </ol>

      {etape === 0 ? (
        <form className="outil" onSubmit={(e) => e.preventDefault()}>
          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            <legend style={{ marginBottom: 'var(--sp-2)', fontWeight: 600 }}>{t.discipline}</legend>
            <div className="checks" role="radiogroup" aria-label={t.discipline}>
              {DISCIPLINES.map((d) => (
                <label key={d}>
                  <input
                    type="radio"
                    name="discipline"
                    value={d}
                    checked={p.discipline === d}
                    onChange={() => majDiscipline(d)}
                  />
                  {t.disciplines[d]}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field">
            <span>{t.objectif}</span>
            <select
              className="select"
              value={p.objectif}
              onChange={(e) => setP((x) => ({ ...x, objectif: e.target.value }))}
            >
              {objectifs.map((o) => (
                <option key={o.id} value={o.id}>
                  {libelleObjectif(o, langue)}
                </option>
              ))}
            </select>
          </label>

          <fieldset style={{ border: 0, padding: 0, margin: 0, display: 'grid', gap: 'var(--sp-3)' }}>
            <legend style={{ marginBottom: 'var(--sp-2)', fontWeight: 600 }}>{t.niveau}</legend>
            <div className="checks" role="radiogroup" aria-label={t.niveau}>
              {NIVEAUX.map((n) => (
                <label key={n}>
                  <input
                    type="radio"
                    name="niveau"
                    value={n}
                    checked={p.niveau === n}
                    onChange={() => setP((x) => ({ ...x, niveau: n }))}
                  />
                  {t.niveaux[n]}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="btn-row">
            <button type="button" className="btn btn--primary" onClick={suivant}>
              {t.continuer}
            </button>
          </div>
        </form>
      ) : null}

      {etape === 1 ? (
        <form className="outil" onSubmit={(e) => e.preventDefault()}>
          <label className="field">
            <span>{remplir(t.semaines, { min: LIMITES_PLAN.semainesMin, max: LIMITES_PLAN.semainesMax })}</span>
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
              {remplir(t.jours, { min: LIMITES_PLAN.joursMin, max: LIMITES_PLAN.joursMax })}
            </legend>
            <div className="checks">
              {JOURS.map((j) => (
                <label key={j}>
                  <input type="checkbox" checked={p.joursDisponibles.includes(j)} onChange={() => basculerJour(j)} />
                  {nomJour(j, langue)}
                </label>
              ))}
            </div>
          </fieldset>

          <label className="field">
            <span>{t.sortieLongue}</span>
            <select
              className="select"
              value={jourDeSortieLongue(p.joursDisponibles, p.sortieLongueJour) ?? ''}
              onChange={(e) => setP((x) => ({ ...x, sortieLongueJour: Number(e.target.value) as Jour }))}
            >
              {sortiesPossibles.map((j) => (
                <option key={j} value={j}>
                  {nomJour(j, langue)}
                </option>
              ))}
            </select>
          </label>

          <label className="field">
            <span>{t.dureeDepart}</span>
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
              {t.precedent}
            </button>
            <button type="button" className="btn btn--primary" onClick={suivant}>
              {t.generer}
            </button>
          </div>
        </form>
      ) : null}

      {etape === 2 && genere ? (
        <div className="outil">
          <PlanAffiche plan={genere} langue={langue} />
          <EnregistrementPlan parametres={genere.parametres} connecte={connecte} planId={modification?.planId} />
          <div className="btn-row">
            <button type="button" className="btn btn--ghost" onClick={() => setEtape(1)}>
              {t.modifierParametres}
            </button>
            <button
              type="button"
              className="btn btn--ghost"
              onClick={() => {
                setGenere(null);
                setEtape(0);
              }}
            >
              {t.recommencer}
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
