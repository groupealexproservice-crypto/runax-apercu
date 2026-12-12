import { useEffect, useId, useRef, useState } from 'preact/hooks';
import {
  ajouterJours,
  dateLocale,
  ecartJours,
  formaterDate,
  jourSemaine,
  lundiDe,
  nomsJours,
  type DateIso,
} from '@/domain/dates';
import { parametresSeance } from '@/domain/intervalles';
import { planVersIcs } from '@/domain/plan/ics';
import {
  joursDeReport,
  marquer,
  recalculer,
  reporter,
  semaineCourante,
} from '@/domain/plan/moteur';
import { objectifParId, textesPhases } from '@/domain/plan/objectifs';
import type { EtatSeance, Plan, SeancePlan } from '@/domain/plan/types';
import { ecrirePlan, lirePlan } from './stockage';

interface Props {
  questionnaire: string;
  minuteur: string;
}

const libellesEtat: Record<EtatSeance, string> = {
  prevue: 'Prévue',
  faite: 'Faite',
  manquee: 'Manquée',
  reportee: 'Reportée',
};

const premierDuMois = (d: DateIso): DateIso => `${d.slice(0, 7)}-01`;

const dateLongue = (d: DateIso) =>
  formaterDate(d, { weekday: 'long', day: 'numeric', month: 'long' });

function Seance({
  s,
  plan,
  aujourdhui,
  minuteur,
  onPlan,
}: {
  s: SeancePlan;
  plan: Plan;
  aujourdhui: DateIso;
  minuteur: string;
  onPlan: (p: Plan, annonce: string) => void;
}) {
  const id = useId();
  const [cible, setCible] = useState('');
  const [erreur, setErreur] = useState<string | null>(null);
  const reports = joursDeReport(plan, s.id, aujourdhui);
  const ouverte = s.date === aujourdhui;

  return (
    <article
      class="seance-cal"
      data-etat={s.etat}
      data-type={s.type}
      data-minuteur={s.minuteur ? '' : undefined}
    >
      <details open={ouverte}>
        <summary>
          <span class="seance-cal__titre">{s.titre}</span>
          <span class="seance-cal__duree chiffres">{s.dureeMin} min</span>
          <span class="seance-cal__etat">{libellesEtat[s.etat]}</span>
        </summary>
        <div class="seance-cal__corps">
          <ul class="seance-cal__blocs">
            {s.blocs.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
          <p class="seance-cal__intensite">{s.intensite}</p>
          <details class="pourquoi">
            <summary>Pourquoi cette séance ?</summary>
            <ul>
              {s.pourquoi.map((p) => (
                <li key={p}>{p}</li>
              ))}
            </ul>
          </details>
          <div class="seance-cal__actions">
            {s.minuteur && s.etat !== 'faite' && (
              <a
                class="bouton bouton--principal"
                href={`${minuteur}?${parametresSeance(s.minuteur, s.titre)}`}
              >
                Lancer dans le minuteur
              </a>
            )}
            {s.etat !== 'faite' && (
              <button
                type="button"
                class="bouton"
                onClick={() =>
                  onPlan(marquer(plan, s.id, 'faite', aujourdhui), `${s.titre} : faite.`)
                }
              >
                Faite
              </button>
            )}
            {s.etat !== 'manquee' && s.etat !== 'faite' && (
              <button
                type="button"
                class="bouton"
                onClick={() =>
                  onPlan(
                    marquer(plan, s.id, 'manquee', aujourdhui),
                    `${s.titre} : manquée. Les semaines à venir sont ajustées.`,
                  )
                }
              >
                Manquée
              </button>
            )}
            {(s.etat === 'faite' || s.etat === 'manquee') && (
              <button
                type="button"
                class="bouton bouton--discret"
                onClick={() =>
                  onPlan(marquer(plan, s.id, 'prevue', aujourdhui), `${s.titre} : remise à prévue.`)
                }
              >
                Annuler
              </button>
            )}
          </div>
          {reports.length > 0 && (
            <form
              class="seance-cal__report"
              onSubmit={(e) => {
                e.preventDefault();
                const res = reporter(plan, s.id, cible || (reports[0] ?? ''), aujourdhui);
                if (!res.ok) return setErreur(res.erreur);
                setErreur(null);
                onPlan(res.plan, `${s.titre} : reportée.`);
              }}
            >
              <label for={`${id}-report`}>Reporter au</label>
              <select
                id={`${id}-report`}
                value={cible || reports[0]}
                onChange={(e) => setCible(e.currentTarget.value)}
              >
                {reports.map((d) => (
                  <option key={d} value={d}>
                    {dateLongue(d)}
                  </option>
                ))}
              </select>
              <button type="submit" class="bouton">
                Reporter
              </button>
              {erreur && (
                <p class="erreur" role="alert">
                  {erreur}
                </p>
              )}
            </form>
          )}
        </div>
      </details>
    </article>
  );
}

function VueMois({
  plan,
  mois,
  aujourdhui,
  onJour,
}: {
  plan: Plan;
  mois: DateIso;
  aujourdhui: DateIso;
  onJour: (d: DateIso) => void;
}) {
  const parDate = new Map<DateIso, SeancePlan[]>();
  for (const s of plan.semaines.flatMap((w) => w.seances))
    parDate.set(s.date, [...(parDate.get(s.date) ?? []), s]);
  const premier = mois;
  const debutGrille = lundiDe(premier);
  const prefixe = premier.slice(0, 7);
  const cases: DateIso[] = [];
  for (
    let d = debutGrille;
    d.slice(0, 7) <= prefixe || jourSemaine(d) !== 0;
    d = ajouterJours(d, 1)
  )
    cases.push(d);
  const lignes: DateIso[][] = [];
  for (let i = 0; i < cases.length; i += 7) lignes.push(cases.slice(i, i + 7));

  return (
    <table class="mois">
      <caption>{formaterDate(premier, { month: 'long', year: 'numeric' })}</caption>
      <thead>
        <tr>
          {nomsJours.map((n) => (
            <th key={n} scope="col">
              <abbr title={n}>{n.slice(0, 3)}</abbr>
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {lignes.map((l) => (
          <tr key={l[0]}>
            {l.map((d) => {
              const seances = parDate.get(d) ?? [];
              const horsMois = d.slice(0, 7) !== prefixe;
              const num = Number(d.slice(8));
              return (
                <td
                  key={d}
                  class={horsMois ? 'hors-mois' : undefined}
                  aria-current={d === aujourdhui ? 'date' : undefined}
                >
                  {seances.length > 0 ? (
                    <button
                      type="button"
                      class="mois__jour"
                      aria-label={`${dateLongue(d)} : ${seances
                        .map(
                          (s) =>
                            `${s.titre}, ${s.dureeMin} min, ${libellesEtat[s.etat].toLowerCase()}`,
                        )
                        .join(' ; ')}`}
                      onClick={() => onJour(d)}
                    >
                      <span class="chiffres">{num}</span>
                      <span class="mois__marques" aria-hidden="true">
                        {seances.map((s) => (
                          <span key={s.id} class="marque" data-type={s.type} data-etat={s.etat} />
                        ))}
                      </span>
                    </button>
                  ) : (
                    <span class="mois__jour mois__jour--vide chiffres">{num}</span>
                  )}
                </td>
              );
            })}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Calendrier({ questionnaire, minuteur }: Props) {
  const id = useId();
  const [plan, setPlan] = useState<Plan | null | undefined>(undefined);
  const [aujourdhui, setAujourdhui] = useState('');
  const [vue, setVue] = useState<'semaine' | 'mois'>('semaine');
  const [lundi, setLundi] = useState('');
  const [annonce, setAnnonce] = useState('');
  const [mois, setMois] = useState('');
  const titreSemaine = useRef<HTMLHeadingElement>(null);

  useEffect(() => {
    const jour = dateLocale(new Date());
    setAujourdhui(jour);
    const lu = lirePlan();
    if (!lu) return setPlan(null);
    const p = recalculer(lu, jour);
    ecrirePlan(p);
    setPlan(p);
    const premier = p.semaines[0]?.debut ?? lundiDe(jour);
    const dernier = p.semaines.at(-1)?.debut ?? premier;
    const cible = lundiDe(jour);
    const l = cible < premier ? premier : cible > dernier ? dernier : cible;
    setLundi(l);
    setMois(premierDuMois(l));
  }, []);

  if (plan === undefined) return <p>Chargement du calendrier…</p>;
  if (plan === null)
    return (
      <div class="plan-vide">
        <p>Vous n’avez pas encore de plan sur cet appareil.</p>
        <a class="bouton bouton--principal" href={questionnaire}>
          Répondre au questionnaire
        </a>
      </div>
    );

  const changer = (p: Plan, texte: string) => {
    ecrirePlan(p);
    setPlan(p);
    setAnnonce(texte);
  };
  const objectif = objectifParId(plan.reponses.objectif);
  const index = Math.floor(ecartJours(plan.reponses.debut, lundi) / 7);
  const semaine = plan.semaines[index];
  const c = semaineCourante(plan, aujourdhui);
  const telecharger = () => {
    const blob = new Blob([planVersIcs(plan, new Date())], { type: 'text/calendar;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'runax-plan.ics';
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setAnnonce('Fichier runax-plan.ics téléchargé.');
  };
  const allerSemaine = (k: number) => {
    const i = Math.min(plan.semaines.length - 1, Math.max(0, k));
    const w = plan.semaines[i];
    if (w) setLundi(w.debut);
    setTimeout(() => titreSemaine.current?.focus(), 0);
  };

  return (
    <div class="calendrier">
      <div class="calendrier__tete">
        <p>
          <span class="etiquette-exemple">Exemple</span> Plan à valider par un entraîneur.
        </p>
        <p>
          {objectif.nom}, {plan.semaines.length} semaines
          {c >= 0 && c < plan.semaines.length ? `, vous êtes en semaine ${c + 1}` : ''}.
        </p>
        {plan.ajustements.length > 0 && (
          <ul class="ajustements">
            {plan.ajustements.map((a) => (
              <li key={a}>{a}</li>
            ))}
          </ul>
        )}
        <div class="calendrier__outils">
          <div class="bascule-vue" role="group" aria-label="Affichage">
            <button
              type="button"
              class="bouton"
              aria-pressed={vue === 'semaine'}
              onClick={() => setVue('semaine')}
            >
              Semaine
            </button>
            <button
              type="button"
              class="bouton"
              aria-pressed={vue === 'mois'}
              onClick={() => {
                setMois(premierDuMois(lundi));
                setVue('mois');
              }}
            >
              Mois
            </button>
          </div>
          <button type="button" class="bouton" onClick={telecharger}>
            Exporter vers mon agenda (.ics)
          </button>
          <a class="bouton bouton--discret" href={`${questionnaire}?modifier`}>
            Modifier mes réponses
          </a>
        </div>
      </div>

      <p class="visuellement-cache" role="status">
        {annonce}
      </p>

      {vue === 'semaine' && semaine && (
        <section class="semaine-cal" aria-labelledby={`${id}-sem`}>
          <div class="semaine-cal__nav">
            <button
              type="button"
              class="bouton"
              disabled={index <= 0}
              onClick={() => allerSemaine(index - 1)}
            >
              Semaine précédente
            </button>
            <button
              type="button"
              class="bouton"
              disabled={index >= plan.semaines.length - 1}
              onClick={() => allerSemaine(index + 1)}
            >
              Semaine suivante
            </button>
          </div>
          <h2 id={`${id}-sem`} tabIndex={-1} ref={titreSemaine}>
            Semaine {index + 1} sur {plan.semaines.length}
          </h2>
          <p class="semaine-cal__phase">
            Phase {textesPhases[semaine.phase].nom.toLowerCase()}
            {semaine.allegee ? ', semaine allégée' : ''}. Du {dateLongue(semaine.debut)} au{' '}
            {dateLongue(ajouterJours(semaine.debut, 6))}.
          </p>
          <ol class="jours-cal">
            {Array.from({ length: 7 }, (_, k) => ajouterJours(semaine.debut, k)).map((d) => {
              const seances = semaine.seances.filter((s) => s.date === d);
              return (
                <li key={d} class="jour-cal" aria-current={d === aujourdhui ? 'date' : undefined}>
                  <h3 class="jour-cal__date">
                    {dateLongue(d)}
                    {d === aujourdhui && <span class="jour-cal__auj"> · aujourd’hui</span>}
                  </h3>
                  {seances.length === 0 ? (
                    <p class="jour-cal__repos">Repos</p>
                  ) : (
                    seances.map((s) => (
                      <Seance
                        key={s.id}
                        s={s}
                        plan={plan}
                        aujourdhui={aujourdhui}
                        minuteur={minuteur}
                        onPlan={changer}
                      />
                    ))
                  )}
                </li>
              );
            })}
          </ol>
        </section>
      )}

      {vue === 'mois' && (
        <section class="mois-cal" aria-label="Vue du mois">
          <div class="semaine-cal__nav">
            <button
              type="button"
              class="bouton"
              onClick={() => setMois(premierDuMois(ajouterJours(mois, -1)))}
            >
              Mois précédent
            </button>
            <button
              type="button"
              class="bouton"
              onClick={() => setMois(premierDuMois(ajouterJours(mois, 32)))}
            >
              Mois suivant
            </button>
          </div>
          <VueMois
            plan={plan}
            mois={mois}
            aujourdhui={aujourdhui}
            onJour={(d) => {
              setLundi(lundiDe(d));
              setMois(premierDuMois(d));
              setVue('semaine');
              setTimeout(() => titreSemaine.current?.focus(), 0);
            }}
          />
          <p class="aide">Choisissez un jour pour voir ses séances.</p>
        </section>
      )}

      {plan.journal.length > 0 && (
        <details class="journal">
          <summary>Historique des changements</summary>
          <ul>
            {plan.journal.map((j) => (
              <li key={j.date + j.texte}>
                {dateLongue(j.date)} : {j.texte}
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
