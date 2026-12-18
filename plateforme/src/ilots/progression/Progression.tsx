import { useEffect, useId, useState } from 'preact/hooks';
import { formaterDuree, lireDuree } from '@/domain/allures';
import { dateLocale, formaterDate, type DateIso } from '@/domain/dates';
import type { Plan } from '@/domain/plan/types';
import {
  activites,
  assiduite,
  epreuves,
  erreursRecord,
  meilleursRecords,
  regularite,
  volumeParSemaine,
  type EpreuveId,
  type RecordPersonnel,
  type SemaineVolume,
  type Sortie,
} from '@/domain/progression';
import { lirePlan, nouvelIdentifiant } from '@/ilots/plan/stockage';
import {
  ajouterRecord,
  lireRecords,
  lireSorties,
  retirerRecord,
  retirerSortie,
} from '@/ilots/donnees';

interface Liens {
  plan: string;
  calendrier: string;
  importer: string;
  mesDonnees: string;
}

const nombre = (n: number, decimales = 0) =>
  new Intl.NumberFormat('fr-CA', {
    maximumFractionDigits: decimales,
    minimumFractionDigits: decimales,
  }).format(n);
const dateCourte = (d: DateIso) => formaterDate(d, { day: 'numeric', month: 'short' });
const dateLongue = (d: DateIso) =>
  formaterDate(d, { day: 'numeric', month: 'long', year: 'numeric' });
const nomEpreuve = (id: EpreuveId) => epreuves.find((e) => e.id === id)?.nom ?? id;
const pluriel = (n: number, un: string, plusieurs: string) =>
  `${nombre(n)} ${n > 1 ? plusieurs : un}`;

/** Graduation lisible au-dessus du maximum : 30, 60, 90, 120… minutes. */
const plafondAxe = (max: number) => Math.max(60, Math.ceil(max / 30) * 30);

function Volume({ semaines, aujourdhui }: { semaines: SemaineVolume[]; aujourdhui: DateIso }) {
  const id = useId();
  const max = plafondAxe(Math.max(...semaines.map((s) => s.minutes)));
  const L = 600;
  const H = 180;
  const pas = L / semaines.length;
  const largeur = pas - 2;
  const total = semaines.reduce((t, s) => t + s.minutes, 0);
  const actives = semaines.filter((s) => s.activites > 0).length;
  const enCours = semaines.at(-1)?.lundi;
  return (
    <section class="bloc" aria-labelledby={`${id}-titre`}>
      <div class="bloc__tete">
        <h2 id={`${id}-titre`}>Volume par semaine</h2>
      </div>
      <figure class="volume">
        <div class="volume__axe-y" aria-hidden="true">
          <span>{nombre(max)} min</span>
          <span>{nombre(max / 2)}</span>
          <span>0</span>
        </div>
        <svg
          viewBox={`0 0 ${L} ${H}`}
          preserveAspectRatio="none"
          role="img"
          aria-labelledby={`${id}-desc`}
          class="volume__barres"
        >
          <title id={`${id}-desc`}>
            {`Minutes de course par semaine sur ${semaines.length} semaines : ${nombre(total)} minutes au total, ${actives} semaines actives. Le tableau qui suit donne chaque valeur.`}
          </title>
          <line x1="0" x2={L} y1={H / 2} y2={H / 2} class="volume__grille" />
          <line x1="0" x2={L} y1="0.5" y2="0.5" class="volume__grille" />
          {semaines.map((s, i) => {
            const h = (s.minutes / max) * H;
            return (
              <rect
                key={s.lundi}
                x={i * pas + 1}
                y={H - h}
                width={largeur}
                height={h}
                class={
                  s.lundi === enCours ? 'volume__barre volume__barre--courante' : 'volume__barre'
                }
              >
                <title>{`Semaine du ${dateCourte(s.lundi)} : ${nombre(s.minutes)} min`}</title>
              </rect>
            );
          })}
          <line x1="0" x2={L} y1={H - 0.5} y2={H - 0.5} class="volume__base" />
        </svg>
        <div class="volume__axe-x" aria-hidden="true">
          <span>{semaines[0] ? dateCourte(semaines[0].lundi) : ''}</span>
          <span>Cette semaine</span>
        </div>
        <figcaption class="aide">
          Minutes courues chaque semaine, du lundi au dimanche, jusqu’au {dateLongue(aujourdhui)}.
          La barre la plus claire est la semaine en cours.
        </figcaption>
      </figure>
      <details class="volume__details">
        <summary>Voir les chiffres en tableau</summary>
        <div
          class="tableau"
          tabIndex={0}
          role="region"
          aria-label="Chiffres du volume hebdomadaire"
        >
          <table>
            <caption>Volume par semaine</caption>
            <thead>
              <tr>
                <th scope="col">Semaine du</th>
                <th scope="col">Minutes</th>
                <th scope="col">Km importés</th>
                <th scope="col">Activités</th>
              </tr>
            </thead>
            <tbody>
              {semaines.map((s) => (
                <tr key={s.lundi}>
                  <th scope="row">{dateCourte(s.lundi)}</th>
                  <td class="chiffres">{nombre(s.minutes)}</td>
                  <td class="chiffres">{s.km > 0 ? nombre(s.km, 1) : '–'}</td>
                  <td class="chiffres">{s.activites}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>
    </section>
  );
}

function Records({
  records,
  aujourdhui,
  onChange,
}: {
  records: RecordPersonnel[];
  aujourdhui: DateIso;
  onChange: () => void;
}) {
  const id = useId();
  const [epreuve, setEpreuve] = useState<EpreuveId>('5km');
  const [temps, setTemps] = useState('');
  const [date, setDate] = useState(aujourdhui);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [message, setMessage] = useState('');
  const meilleurs = new Set(meilleursRecords(records).map((r) => r.id));
  const tries = [...records].sort(
    (a, b) =>
      epreuves.findIndex((e) => e.id === a.epreuve) -
        epreuves.findIndex((e) => e.id === b.epreuve) || a.secondes - b.secondes,
  );

  const enregistrer = (e: Event) => {
    e.preventDefault();
    const secondes = lireDuree(temps) ?? 0;
    const saisie = { epreuve, secondes, date };
    const errs = erreursRecord(saisie, aujourdhui);
    setErreurs(errs);
    if (errs.length) {
      setMessage('');
      return;
    }
    if (!ajouterRecord({ id: nouvelIdentifiant(), ...saisie })) {
      setErreurs(['L’enregistrement sur cet appareil a échoué (stockage plein ou bloqué).']);
      return;
    }
    setTemps('');
    setMessage(`Record ajouté : ${nomEpreuve(epreuve)} en ${formaterDuree(secondes)}.`);
    onChange();
  };

  return (
    <section class="bloc" aria-labelledby={`${id}-titre`}>
      <div class="bloc__tete">
        <h2 id={`${id}-titre`}>Records personnels</h2>
      </div>
      {tries.length > 0 ? (
        <div class="tableau" tabIndex={0} role="region" aria-label="Liste de vos records">
          <table>
            <caption>Vos temps saisis, le meilleur de chaque épreuve en premier</caption>
            <thead>
              <tr>
                <th scope="col">Épreuve</th>
                <th scope="col">Temps</th>
                <th scope="col">Date</th>
                <th scope="col">
                  <span class="visuellement-cache">Action</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {tries.map((r) => (
                <tr key={r.id} class={meilleurs.has(r.id) ? 'meilleur' : undefined}>
                  <th scope="row">
                    {nomEpreuve(r.epreuve)}
                    {meilleurs.has(r.id) && <span class="badge">Meilleur</span>}
                  </th>
                  <td class="chiffres">{formaterDuree(r.secondes)}</td>
                  <td>{dateLongue(r.date)}</td>
                  <td>
                    <button
                      type="button"
                      class="bouton bouton--discret"
                      onClick={() => {
                        retirerRecord(r.id);
                        setMessage(`Record retiré : ${nomEpreuve(r.epreuve)}.`);
                        onChange();
                      }}
                    >
                      Retirer<span class="visuellement-cache"> le {nomEpreuve(r.epreuve)}</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p class="aide">Aucun record saisi pour l’instant.</p>
      )}

      <form class="record-form" onSubmit={enregistrer} noValidate>
        <h3>Ajouter un record</h3>
        <div class="grille-champs">
          <div class="champ">
            <label for={`${id}-epreuve`}>Épreuve</label>
            <select
              id={`${id}-epreuve`}
              value={epreuve}
              onChange={(e) => setEpreuve(e.currentTarget.value as EpreuveId)}
            >
              {epreuves.map((x) => (
                <option key={x.id} value={x.id}>
                  {x.nom}
                </option>
              ))}
            </select>
          </div>
          <div class="champ">
            <label for={`${id}-temps`}>Temps</label>
            <input
              id={`${id}-temps`}
              inputMode="numeric"
              autoComplete="off"
              placeholder="mm:ss"
              aria-describedby={`${id}-temps-aide`}
              aria-invalid={erreurs.length > 0 ? 'true' : undefined}
              value={temps}
              onInput={(e) => setTemps(e.currentTarget.value)}
            />
            <p id={`${id}-temps-aide`} class="aide">
              Par exemple 24:30 ou 1:45:10.
            </p>
          </div>
          <div class="champ">
            <label for={`${id}-date`}>Date</label>
            <input
              id={`${id}-date`}
              type="date"
              max={aujourdhui}
              value={date}
              onInput={(e) => setDate(e.currentTarget.value)}
            />
          </div>
        </div>
        {erreurs.length > 0 && (
          <ul class="erreurs" role="alert">
            {erreurs.map((x) => (
              <li key={x}>{x}</li>
            ))}
          </ul>
        )}
        <button type="submit" class="bouton bouton--principal">
          Ajouter le record
        </button>
        <p class="aide" role="status">
          {message}
        </p>
      </form>
    </section>
  );
}

function Sorties({ sorties, onChange }: { sorties: Sortie[]; onChange: () => void }) {
  const id = useId();
  if (sorties.length === 0) return null;
  const triees = [...sorties].sort((a, b) => (a.date < b.date ? 1 : -1));
  return (
    <section class="bloc" aria-labelledby={`${id}-titre`}>
      <div class="bloc__tete">
        <h2 id={`${id}-titre`}>Sorties importées</h2>
      </div>
      <div class="tableau" tabIndex={0} role="region" aria-label="Liste des sorties importées">
        <table>
          <caption>Résumés gardés sur cet appareil, sans coordonnées GPS</caption>
          <thead>
            <tr>
              <th scope="col">Date</th>
              <th scope="col">Distance</th>
              <th scope="col">Durée</th>
              <th scope="col">D+</th>
              <th scope="col">
                <span class="visuellement-cache">Action</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {triees.map((s) => (
              <tr key={s.id}>
                <th scope="row">{dateLongue(s.date)}</th>
                <td class="chiffres">{nombre(s.distanceM / 1000, 2)} km</td>
                <td class="chiffres">{s.dureeS !== null ? formaterDuree(s.dureeS) : '–'}</td>
                <td class="chiffres">
                  {s.denivelePositifM !== null ? `${nombre(s.denivelePositifM)} m` : '–'}
                </td>
                <td>
                  <button
                    type="button"
                    class="bouton bouton--discret"
                    onClick={() => {
                      retirerSortie(s.id);
                      onChange();
                    }}
                  >
                    Retirer
                    <span class="visuellement-cache"> la sortie du {dateLongue(s.date)}</span>
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default function Progression(liens: Liens) {
  const [plan, setPlan] = useState<Plan | null>(null);
  const [sorties, setSorties] = useState<Sortie[]>([]);
  const [records, setRecords] = useState<RecordPersonnel[]>([]);
  // Le rendu serveur montre l'état vide, le plus fréquent à la première visite :
  // la page ne saute pas quand les données de l'appareil arrivent.
  const [aujourdhui, setAujourdhui] = useState<DateIso>('2000-01-01');

  const recharger = () => {
    setPlan(lirePlan());
    setSorties(lireSorties());
    setRecords(lireRecords());
  };
  useEffect(() => {
    setAujourdhui(dateLocale(new Date()));
    recharger();
  }, []);

  const acts = activites(plan, sorties);
  const ass = assiduite(plan, aujourdhui);
  const vide = acts.length === 0 && records.length === 0 && ass.prevues === 0;
  const semaines = volumeParSemaine(acts, aujourdhui, 12);
  const minutesSemaine = semaines.at(-1)?.minutes ?? 0;
  const serie = regularite(acts, aujourdhui);

  return (
    <div class="progression">
      {vide ? (
        <section class="vide-progression" aria-labelledby="progression-vide">
          <h2 id="progression-vide">Votre progression commence ici</h2>
          <p>
            Rien à afficher pour l’instant : ce tableau de bord ne montre que vos vraies données,
            jamais d’exemple. Trois façons de commencer :
          </p>
          <ol class="pistes">
            <li>
              <a href={liens.plan}>Construisez votre plan</a>, puis marquez vos séances faites dans
              le calendrier.
            </li>
            <li>
              <a href={liens.importer}>Importez une sortie</a> GPX, TCX ou FIT et ajoutez son résumé
              à votre progression.
            </li>
            <li>Saisissez un record personnel avec le formulaire ci-dessous.</li>
          </ol>
        </section>
      ) : (
        <>
          <dl class="mesures indicateurs">
            <div>
              <dt>Cette semaine</dt>
              <dd class="chiffres">
                {nombre(minutesSemaine)} <span class="unite">min</span>
              </dd>
            </div>
            <div>
              <dt>Séances faites</dt>
              <dd class="chiffres">{ass.prevues > 0 ? `${ass.faites} sur ${ass.prevues}` : '–'}</dd>
            </div>
            <div>
              <dt>Régularité</dt>
              <dd class="chiffres">{pluriel(serie, 'semaine', 'semaines')}</dd>
            </div>
          </dl>
          <p class="aide">
            {ass.prevues > 0
              ? `Séances faites : séances du plan déjà passées et marquées faites. ${ass.manquees > 0 ? `${pluriel(ass.manquees, 'séance manquée', 'séances manquées')}. ` : ''}`
              : 'Aucune séance de plan passée pour l’instant. '}
            Régularité : semaines d’affilée avec au moins une sortie.
            {plan && (
              <>
                {' '}
                <a href={liens.calendrier}>Ouvrir le calendrier</a>
              </>
            )}
          </p>
          <Volume semaines={semaines} aujourdhui={aujourdhui} />
          <Sorties sorties={sorties} onChange={recharger} />
        </>
      )}
      <Records key={aujourdhui} records={records} aujourdhui={aujourdhui} onChange={recharger} />
      <p class="aide">
        Ces données restent sur cet appareil. Vous pouvez les exporter ou les supprimer depuis{' '}
        <a href={liens.mesDonnees}>Mes données</a>.
      </p>
    </div>
  );
}
