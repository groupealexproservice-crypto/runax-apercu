import { useEffect, useId, useRef, useState } from 'preact/hooks';
import { lireDuree } from '@/domain/allures';
import {
  ajouterJours,
  dateLocale,
  formaterDate,
  jours,
  lundiDe,
  nomsJours,
  type Jour,
} from '@/domain/dates';
import { genererPlan, modifierReponses, recalculer, semaineCourante } from '@/domain/plan/moteur';
import { objectifParId, objectifsDe, textesPhases } from '@/domain/plan/objectifs';
import type { DisciplinePlan, NiveauPlan, ObjectifId, Plan, Reponses } from '@/domain/plan/types';
import { ecrirePlan, lirePlan, nouvelIdentifiant, supprimerPlan } from './stockage';

interface Props {
  calendrier: string;
  avertissement: string;
}

const disciplines: { id: DisciplinePlan; nom: string; texte: string }[] = [
  { id: 'piste', nom: 'Piste', texte: 'Du 1500 m au 5000 m, steeple compris.' },
  { id: 'route', nom: 'Route', texte: 'Du 5 km au marathon.' },
  { id: 'trail', nom: 'Trail', texte: 'Sentiers, dénivelé, formats courts ou longs.' },
];
const niveaux: { id: NiveauPlan; nom: string; texte: string }[] = [
  { id: 'debuter', nom: 'Débuter', texte: 'Vous courez 20 à 30 minutes sans vous arrêter.' },
  {
    id: 'progresser',
    nom: 'Progresser',
    texte: 'Vous courez régulièrement depuis plusieurs mois.',
  },
  { id: 'performer', nom: 'Performer', texte: 'Vous préparez des compétitions.' },
];
const distancesTemps = [
  { m: 1500, nom: '1500 m' },
  { m: 3000, nom: '3000 m' },
  { m: 5000, nom: '5 km' },
  { m: 10000, nom: '10 km' },
  { m: 21097.5, nom: 'Semi-marathon' },
];

const etapes = [
  'discipline',
  'objectif',
  'niveau',
  'temps',
  'seances',
  'jours',
  'longue',
  'contraintes',
  'debut',
] as const;
type IdEtape = (typeof etapes)[number];

const questions: Record<IdEtape, string> = {
  discipline: 'Quelle discipline ?',
  objectif: 'Quel objectif ?',
  niveau: 'Quel est votre niveau ?',
  temps: 'Un temps récent ? (facultatif)',
  seances: 'Combien de séances par semaine ?',
  jours: 'Quels jours pouvez-vous courir ?',
  longue: 'Quel jour pour la sortie longue ?',
  contraintes: 'Des contraintes à prendre en compte ?',
  debut: 'Quand commencer ?',
};

interface Saisie {
  discipline: DisciplinePlan;
  objectif: ObjectifId;
  niveau: NiveauPlan;
  distanceTemps: string;
  temps: string;
  seances: number;
  jours: Jour[];
  longue: Jour;
  reprise: boolean;
  sansPiste: boolean;
  debut: string;
}

function lundisAVenir(aujourdhui: string): string[] {
  const prochain = ajouterJours(lundiDe(aujourdhui), 7);
  const cette = lundiDe(aujourdhui) === aujourdhui ? [aujourdhui] : [];
  return [...cette, ...[0, 1, 2, 3].map((k) => ajouterJours(prochain, k * 7))].slice(0, 4);
}

function depuisReponses(r: Reponses, debut: string): Saisie {
  return {
    discipline: r.discipline,
    objectif: r.objectif,
    niveau: r.niveau,
    distanceTemps: r.tempsRecent ? String(r.tempsRecent.distanceM) : '',
    temps: r.tempsRecent ? formaterTemps(r.tempsRecent.secondes) : '',
    seances: r.seancesParSemaine,
    jours: r.joursDisponibles,
    longue: r.jourSortieLongue,
    reprise: r.reprise,
    sansPiste: r.sansPiste,
    debut,
  };
}

function formaterTemps(s: number): string {
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = Math.round(s % 60);
  const p = (n: number) => String(n).padStart(2, '0');
  return h > 0 ? `${h}:${p(m)}:${p(sec)}` : `${m}:${p(sec)}`;
}

function versReponses(s: Saisie): Reponses {
  const secondes = s.temps.trim() ? lireDuree(s.temps) : null;
  const distanceM = Number(s.distanceTemps);
  return {
    discipline: s.discipline,
    objectif: s.objectif,
    niveau: s.niveau,
    tempsRecent:
      s.distanceTemps && secondes !== null && secondes > 0 ? { distanceM, secondes } : undefined,
    seancesParSemaine: s.seances,
    joursDisponibles: [...s.jours].sort((a, b) => a - b),
    jourSortieLongue: s.longue,
    reprise: s.reprise,
    sansPiste: s.discipline === 'piste' && s.sansPiste,
    debut: s.debut,
  };
}

function erreurEtape(e: IdEtape, s: Saisie): string | null {
  if (e === 'temps' && s.distanceTemps && s.temps.trim()) {
    const t = lireDuree(s.temps);
    if (t === null || t <= 0) return 'Indiquez un temps au format h:mm:ss ou mm:ss.';
    if (Number(s.distanceTemps) / t > 7) return 'Ce temps paraît trop rapide : vérifiez la saisie.';
  }
  if (e === 'temps' && s.distanceTemps && !s.temps.trim())
    return 'Indiquez votre temps, ou choisissez « Pas de temps récent ».';
  if (e === 'jours' && s.jours.length < s.seances)
    return `Choisissez au moins ${s.seances} jours, un par séance.`;
  if (e === 'longue' && !s.jours.includes(s.longue))
    return 'Choisissez un de vos jours disponibles.';
  return null;
}

export default function Questionnaire({ calendrier, avertissement }: Props) {
  const id = useId();
  const [plan, setPlan] = useState<Plan | null>(null);
  const [mode, setMode] = useState<'chargement' | 'resume' | 'questions'>('chargement');
  const [aujourdhui, setAujourdhui] = useState('');
  const [saisie, setSaisie] = useState<Saisie | null>(null);
  const [etape, setEtape] = useState(0);
  const [erreur, setErreur] = useState<string | null>(null);
  const [confirmerSuppression, setConfirmerSuppression] = useState(false);
  const titre = useRef<HTMLHeadingElement>(null);
  const premierRendu = useRef(true);

  useEffect(() => {
    const jour = dateLocale(new Date());
    setAujourdhui(jour);
    const existant = lirePlan();
    const lundis = lundisAVenir(jour);
    const debut = lundis[0] ?? ajouterJours(lundiDe(jour), 7);
    if (existant) {
      const p = recalculer(existant, jour);
      setPlan(p);
      setSaisie(depuisReponses(p.reponses, debut));
      setMode(new URLSearchParams(location.search).has('modifier') ? 'questions' : 'resume');
    } else {
      setSaisie({
        discipline: 'route',
        objectif: '10km',
        niveau: 'progresser',
        distanceTemps: '',
        temps: '',
        seances: 4,
        jours: [1, 3, 5, 6],
        longue: 6,
        reprise: false,
        sansPiste: false,
        debut,
      });
      setMode('questions');
    }
  }, []);

  useEffect(() => {
    if (premierRendu.current) {
      premierRendu.current = false;
      return;
    }
    titre.current?.focus();
  }, [etape, mode]);

  if (mode === 'chargement' || !saisie) return <p>Chargement du questionnaire…</p>;

  if (mode === 'resume' && plan) {
    const o = objectifParId(plan.reponses.objectif);
    const c = semaineCourante(plan, aujourdhui);
    const semaine = plan.semaines[Math.max(0, c)];
    return (
      <section class="plan-resume" aria-labelledby={`${id}-resume`}>
        <h2 id={`${id}-resume`} tabIndex={-1} ref={titre}>
          Votre plan : {o.nom}
        </h2>
        <p>
          {c < 0
            ? `Il commence le ${formaterDate(plan.reponses.debut, { weekday: 'long', day: 'numeric', month: 'long' })}.`
            : `Semaine ${c + 1} sur ${plan.semaines.length}${semaine ? `, phase ${textesPhases[semaine.phase].nom.toLowerCase()}` : ''}.`}
        </p>
        <p class="aide">Votre plan reste sur cet appareil : rien n’est envoyé.</p>
        <div class="actions-plan">
          <a class="bouton bouton--principal" href={calendrier}>
            Ouvrir le calendrier
          </a>
          <button type="button" class="bouton" onClick={() => setMode('questions')}>
            Modifier mes réponses
          </button>
          <button
            type="button"
            class="bouton bouton--discret"
            onClick={() => {
              if (!confirmerSuppression) return setConfirmerSuppression(true);
              supprimerPlan();
              location.reload();
            }}
          >
            {confirmerSuppression ? 'Confirmer la suppression du plan' : 'Supprimer mon plan'}
          </button>
        </div>
      </section>
    );
  }

  const idEtape = etapes[etape] ?? 'discipline';
  const maj = (partiel: Partial<Saisie>) => {
    setErreur(null);
    setSaisie({ ...saisie, ...partiel });
  };
  const derniere = etape === etapes.length - 1;

  const suivant = (e: Event) => {
    e.preventDefault();
    const err = erreurEtape(idEtape, saisie);
    if (err) return setErreur(err);
    if (!derniere) {
      setEtape(etape + 1);
      return;
    }
    const r = versReponses(saisie);
    let resultat: Plan;
    try {
      if (plan) {
        const res = modifierReponses(plan, r, aujourdhui, { id: nouvelIdentifiant() });
        if (!res.ok) return setErreur(res.erreur);
        resultat = res.plan;
      } else {
        resultat = recalculer(
          genererPlan(r, { id: nouvelIdentifiant(), creeLe: aujourdhui }),
          aujourdhui,
        );
      }
    } catch (x) {
      return setErreur(x instanceof Error ? x.message : 'Le plan n’a pas pu être généré.');
    }
    if (!ecrirePlan(resultat))
      return setErreur(
        'Votre navigateur refuse l’enregistrement local : le plan ne peut pas être gardé.',
      );
    location.assign(calendrier);
  };

  const radio = <T extends string | number>(
    nom: string,
    valeur: T,
    courant: T,
    libelle: string,
    texte: string | null,
    onChoix: () => void,
  ) => (
    <label class="choix" key={String(valeur)}>
      <input type="radio" name={nom} checked={valeur === courant} onChange={onChoix} />
      <span>
        <strong>{libelle}</strong>
        {texte && <span class="choix__texte">{texte}</span>}
      </span>
    </label>
  );

  let corps;
  switch (idEtape) {
    case 'discipline':
      corps = disciplines.map((d) =>
        radio(`${id}-d`, d.id, saisie.discipline, d.nom, d.texte, () => {
          const premier = objectifsDe(d.id)[0];
          maj({
            discipline: d.id,
            objectif:
              objectifParId(saisie.objectif).discipline === d.id
                ? saisie.objectif
                : (premier?.id ?? saisie.objectif),
          });
        }),
      );
      break;
    case 'objectif':
      corps = objectifsDe(saisie.discipline).map((o) =>
        radio(
          `${id}-o`,
          o.id,
          saisie.objectif,
          o.nom,
          `Plan de ${o.semaines[saisie.niveau]} semaines.`,
          () => maj({ objectif: o.id }),
        ),
      );
      break;
    case 'niveau':
      corps = niveaux.map((n) =>
        radio(`${id}-n`, n.id, saisie.niveau, n.nom, n.texte, () => maj({ niveau: n.id })),
      );
      break;
    case 'temps':
      corps = (
        <>
          <p class="aide">
            Il sert à estimer des repères d’allure. Sans temps, les séances se règlent à l’effort.
          </p>
          <div class="champ">
            <label for={`${id}-dist`}>Distance</label>
            <select
              id={`${id}-dist`}
              value={saisie.distanceTemps}
              onChange={(e) => maj({ distanceTemps: e.currentTarget.value })}
            >
              <option value="">Pas de temps récent</option>
              {distancesTemps.map((d) => (
                <option key={d.m} value={String(d.m)}>
                  {d.nom}
                </option>
              ))}
            </select>
          </div>
          {saisie.distanceTemps && (
            <div class="champ">
              <label for={`${id}-temps`}>Temps</label>
              <input
                id={`${id}-temps`}
                class="chiffres grand"
                inputMode="numeric"
                autoComplete="off"
                value={saisie.temps}
                aria-describedby={`${id}-temps-aide`}
                aria-invalid={erreur !== null}
                onInput={(e) => maj({ temps: e.currentTarget.value })}
              />
              <p id={`${id}-temps-aide`} class="aide">
                Format h:mm:ss ou mm:ss, par exemple 48:30.
              </p>
            </div>
          )}
        </>
      );
      break;
    case 'seances':
      corps = [2, 3, 4, 5, 6].map((n) =>
        radio(
          `${id}-s`,
          n,
          saisie.seances,
          `${n} séances`,
          n === 2 ? 'Le minimum pour progresser.' : null,
          () => maj({ seances: n }),
        ),
      );
      break;
    case 'jours':
      corps = jours.map((j) => (
        <label class="choix" key={j}>
          <input
            type="checkbox"
            checked={saisie.jours.includes(j)}
            onChange={(e) =>
              maj({
                jours: e.currentTarget.checked
                  ? [...saisie.jours, j]
                  : saisie.jours.filter((x) => x !== j),
              })
            }
          />
          <span>
            <strong class="majuscule">{nomsJours[j]}</strong>
          </span>
        </label>
      ));
      break;
    case 'longue':
      corps = [...saisie.jours]
        .sort((a, b) => a - b)
        .map((j) =>
          radio(`${id}-l`, j, saisie.longue, nomsJours[j], null, () => maj({ longue: j })),
        );
      break;
    case 'contraintes':
      corps = (
        <>
          <label class="choix">
            <input
              type="checkbox"
              checked={saisie.reprise}
              onChange={(e) => maj({ reprise: e.currentTarget.checked })}
            />
            <span>
              <strong>Je reprends après une pause</strong>
              <span class="choix__texte">
                Deux premières semaines sans intensité. Après une blessure, attendez l’accord d’un
                professionnel de santé.
              </span>
            </span>
          </label>
          {saisie.discipline === 'piste' && (
            <label class="choix">
              <input
                type="checkbox"
                checked={saisie.sansPiste}
                onChange={(e) => maj({ sansPiste: e.currentTarget.checked })}
              />
              <span>
                <strong>Je n’ai pas accès à une piste</strong>
                <span class="choix__texte">Les séances se font sur une portion plate.</span>
              </span>
            </label>
          )}
        </>
      );
      break;
    case 'debut':
      corps = (
        <>
          {lundisAVenir(aujourdhui).map((d) =>
            radio(
              `${id}-debut`,
              d,
              saisie.debut,
              formaterDate(d, { weekday: 'long', day: 'numeric', month: 'long' }),
              null,
              () => maj({ debut: d }),
            ),
          )}
          {plan && (
            <p class="aide">
              Un changement d’objectif, de discipline ou de niveau démarre un nouveau plan le lundi
              qui vient. Les autres changements s’appliquent à partir de la semaine prochaine.
            </p>
          )}
          <aside class="avertissement-sante" aria-labelledby={`${id}-sante`}>
            <h3 id={`${id}-sante`}>Avant de commencer</h3>
            <p>
              Ce plan est un exemple généré automatiquement, à valider par un entraîneur. Il ne
              remplace pas un avis médical. En cas de douleur, de malaise ou de doute sur votre
              santé, arrêtez et consultez un professionnel.
            </p>
            <p>
              <a href={avertissement}>Lire l’avertissement santé complet</a>
            </p>
          </aside>
        </>
      );
      break;
  }

  return (
    <form class="questionnaire" onSubmit={suivant} noValidate>
      <div class="questionnaire__progression">
        <p id={`${id}-prog`}>
          Question {etape + 1} sur {etapes.length}
        </p>
        <progress max={etapes.length} value={etape + 1} aria-labelledby={`${id}-prog`} />
      </div>
      <h2 id={`${id}-q`} class="questionnaire__question" tabIndex={-1} ref={titre}>
        {questions[idEtape]}
      </h2>
      <fieldset class="questionnaire__choix" aria-labelledby={`${id}-q`}>
        {corps}
      </fieldset>
      <div aria-live="polite">
        {erreur && (
          <p class="erreur" role="alert">
            {erreur}
          </p>
        )}
      </div>
      <div class="questionnaire__actions">
        {etape > 0 && (
          <button
            type="button"
            class="bouton"
            onClick={() => {
              setErreur(null);
              setEtape(etape - 1);
            }}
          >
            Retour
          </button>
        )}
        <button type="submit" class="bouton bouton--principal">
          {derniere ? (plan ? 'Mettre à jour mon plan' : 'Générer mon plan') : 'Continuer'}
        </button>
        {plan && (
          <button type="button" class="bouton bouton--discret" onClick={() => setMode('resume')}>
            Annuler
          </button>
        )}
      </div>
    </form>
  );
}
