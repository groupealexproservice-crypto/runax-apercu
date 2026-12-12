import { useId, useMemo, useState } from 'preact/hooks';
import {
  allureParKm,
  distancesReference,
  EXPOSANT_RIEGEL,
  formaterDuree,
  kmVersMille,
  lireDuree,
  milleVersKm,
  riegel,
  tempsDePassage,
  tempsPour,
  vitesseDepuisAllure,
} from '@/domain/allures';

type Connu = 'temps' | 'allure';
type UniteAllure = 'km' | 'mi';

const pasPossibles = [
  { metres: 400, nom: '400 m' },
  { metres: 1000, nom: '1 km' },
  { metres: 5000, nom: '5 km' },
] as const;

const nombreFr = (v: number, dec = 1) =>
  new Intl.NumberFormat('fr-CA', { maximumFractionDigits: dec, minimumFractionDigits: dec }).format(
    v,
  );

function nomDistance(m: number): string {
  const ref = distancesReference.find((d) => Math.abs(d.metres - m) < 0.01);
  if (ref) return ref.nom;
  return m < 1000 ? `${nombreFr(m, 0)} m` : `${nombreFr(m / 1000, m % 1000 === 0 ? 0 : 2)} km`;
}

export default function Allures() {
  const id = useId();
  const [distanceId, setDistanceId] = useState<string>('10km');
  const [distancePerso, setDistancePerso] = useState('');
  const [connu, setConnu] = useState<Connu>('temps');
  const [tempsSaisi, setTempsSaisi] = useState('50:00');
  const [allureSaisie, setAllureSaisie] = useState('5:00');
  const [unite, setUnite] = useState<UniteAllure>('km');
  const [pas, setPas] = useState<number>(1000);

  const metres = useMemo(() => {
    if (distanceId !== 'perso')
      return distancesReference.find((d) => d.id === distanceId)?.metres ?? null;
    const km = Number(distancePerso.replace(',', '.'));
    return Number.isFinite(km) && km > 0 && km <= 500 ? km * 1000 : null;
  }, [distanceId, distancePerso]);

  const resultat = useMemo(() => {
    if (metres === null) return { erreur: 'distance' as const };
    if (connu === 'temps') {
      const s = lireDuree(tempsSaisi);
      if (s === null) return { erreur: 'temps' as const };
      return { secondes: s, allureKm: allureParKm(metres, s) };
    }
    const a = lireDuree(allureSaisie);
    if (a === null) return { erreur: 'allure' as const };
    const allureKm = unite === 'km' ? a : milleVersKm(a);
    return { secondes: tempsPour(metres, allureKm), allureKm };
  }, [metres, connu, tempsSaisi, allureSaisie, unite]);

  const ok = !('erreur' in resultat);
  const passages = ok && metres !== null ? tempsDePassage(metres, resultat.allureKm, pas) : [];
  const predictions =
    ok && metres !== null
      ? distancesReference
          .filter((d) => d.metres >= 1000)
          .map((d) => ({ ...d, secondes: riegel(metres, resultat.secondes, d.metres) }))
      : [];

  return (
    <div class="outil-allures">
      <form class="saisie" onSubmit={(e) => e.preventDefault()} aria-label="Votre performance">
        <div class="champ">
          <label for={`${id}-distance`}>Distance</label>
          <select
            id={`${id}-distance`}
            value={distanceId}
            onChange={(e) => setDistanceId(e.currentTarget.value)}
          >
            {distancesReference.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nom}
              </option>
            ))}
            <option value="perso">Autre distance</option>
          </select>
        </div>
        {distanceId === 'perso' && (
          <div class="champ">
            <label for={`${id}-perso`}>Distance en kilomètres</label>
            <input
              id={`${id}-perso`}
              inputMode="decimal"
              autoComplete="off"
              value={distancePerso}
              placeholder="Par exemple 15"
              aria-invalid={'erreur' in resultat && resultat.erreur === 'distance'}
              aria-describedby={`${id}-perso-aide`}
              onInput={(e) => setDistancePerso(e.currentTarget.value)}
            />
            <p id={`${id}-perso-aide`} class="aide">
              Entre 0,1 et 500 km.
            </p>
          </div>
        )}

        <fieldset class="bascule">
          <legend>Je connais</legend>
          {(['temps', 'allure'] as const).map((v) => (
            <label key={v} class="bascule__choix">
              <input
                type="radio"
                name={`${id}-connu`}
                value={v}
                checked={connu === v}
                onChange={() => setConnu(v)}
              />
              <span>{v === 'temps' ? 'mon temps' : 'mon allure'}</span>
            </label>
          ))}
        </fieldset>

        {connu === 'temps' ? (
          <div class="champ">
            <label for={`${id}-temps`}>Temps</label>
            <input
              id={`${id}-temps`}
              class="chiffres grand"
              inputMode="numeric"
              autoComplete="off"
              value={tempsSaisi}
              aria-invalid={'erreur' in resultat && resultat.erreur === 'temps'}
              aria-describedby={`${id}-temps-aide`}
              onInput={(e) => setTempsSaisi(e.currentTarget.value)}
            />
            <p id={`${id}-temps-aide`} class="aide">
              Format h:mm:ss ou mm:ss, par exemple 1:45:00 ou 22:30.
            </p>
          </div>
        ) : (
          <div class="champ">
            <label for={`${id}-allure`}>Allure</label>
            <div class="ligne">
              <input
                id={`${id}-allure`}
                class="chiffres grand"
                inputMode="numeric"
                autoComplete="off"
                value={allureSaisie}
                aria-invalid={'erreur' in resultat && resultat.erreur === 'allure'}
                aria-describedby={`${id}-allure-aide`}
                onInput={(e) => setAllureSaisie(e.currentTarget.value)}
              />
              <select
                aria-label="Unité d'allure"
                value={unite}
                onChange={(e) => setUnite(e.currentTarget.value === 'mi' ? 'mi' : 'km')}
              >
                <option value="km">min/km</option>
                <option value="mi">min/mi</option>
              </select>
            </div>
            <p id={`${id}-allure-aide`} class="aide">
              Format m:ss, par exemple 4:45.
            </p>
          </div>
        )}
      </form>

      <section class="resultat" aria-labelledby={`${id}-res`} aria-live="polite">
        <h2 id={`${id}-res`} class="visuellement-cache">
          Résultat
        </h2>
        {ok && metres !== null ? (
          <dl class="mesures">
            <div>
              <dt>Temps sur {nomDistance(metres)}</dt>
              <dd class="chiffres">{formaterDuree(resultat.secondes)}</dd>
            </div>
            <div>
              <dt>Allure</dt>
              <dd class="chiffres">
                {formaterDuree(resultat.allureKm)} <span class="unite">/km</span>
              </dd>
            </div>
            <div>
              <dt>Allure</dt>
              <dd class="chiffres">
                {formaterDuree(kmVersMille(resultat.allureKm))} <span class="unite">/mi</span>
              </dd>
            </div>
            <div>
              <dt>Vitesse</dt>
              <dd class="chiffres">
                {nombreFr(vitesseDepuisAllure(resultat.allureKm))} <span class="unite">km/h</span>
              </dd>
            </div>
          </dl>
        ) : (
          <p class="erreur" role="alert">
            {'erreur' in resultat && resultat.erreur === 'distance'
              ? 'Indiquez une distance valide.'
              : 'erreur' in resultat && resultat.erreur === 'allure'
                ? 'Indiquez une allure au format m:ss.'
                : 'Indiquez un temps au format h:mm:ss ou mm:ss.'}
          </p>
        )}
      </section>

      {ok && metres !== null && (
        <section class="bloc" aria-labelledby={`${id}-passages`}>
          <div class="bloc__tete">
            <h2 id={`${id}-passages`}>Temps de passage</h2>
            <label class="pas">
              <span>Tous les</span>
              <select value={pas} onChange={(e) => setPas(Number(e.currentTarget.value))}>
                {pasPossibles.map((p) => (
                  <option key={p.metres} value={p.metres}>
                    {p.nom}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {passages.length > 200 ? (
            <p class="aide">Trop de passages à afficher : choisissez un pas plus grand.</p>
          ) : (
            <div
              class="tableau"
              tabIndex={0}
              role="region"
              aria-label="Tableau des temps de passage"
            >
              <table>
                <thead>
                  <tr>
                    <th scope="col">Distance</th>
                    <th scope="col">Temps</th>
                  </tr>
                </thead>
                <tbody>
                  {passages.map((p) => (
                    <tr key={p.metres}>
                      <th scope="row">{nomDistance(p.metres)}</th>
                      <td class="chiffres">{formaterDuree(p.secondes)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {ok && metres !== null && (
        <section class="bloc" aria-labelledby={`${id}-riegel`}>
          <div class="bloc__tete">
            <h2 id={`${id}-riegel`}>Estimation sur d'autres distances</h2>
          </div>
          <p class="formule">
            Formule de Riegel : T2 = T1 × (D2 / D1)
            <sup>{nombreFr(EXPOSANT_RIEGEL, 2)}</sup>. Exposant utilisé :{' '}
            {nombreFr(EXPOSANT_RIEGEL, 2)}.
          </p>
          <p class="aide">
            C'est une estimation, pas une promesse. Elle suppose une préparation adaptée à la
            distance visée et devient moins fiable quand cette distance s'éloigne de votre
            performance.
          </p>
          <div class="tableau" tabIndex={0} role="region" aria-label="Tableau des estimations">
            <table>
              <thead>
                <tr>
                  <th scope="col">Distance</th>
                  <th scope="col">Temps estimé</th>
                  <th scope="col">Allure</th>
                </tr>
              </thead>
              <tbody>
                {predictions.map((p) => (
                  <tr key={p.id}>
                    <th scope="row">{p.nom}</th>
                    <td class="chiffres">{formaterDuree(p.secondes)}</td>
                    <td class="chiffres">{formaterDuree(allureParKm(p.metres, p.secondes))} /km</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
