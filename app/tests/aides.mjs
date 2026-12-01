// Outils de test : traces synthétiques (clairement fictives) et serveur de test.
import * as T from '../shared/track.mjs';

export const M_PAR_DEG_LAT = 111320;

/** Course fictive vers le nord à `vitesse` m/s, un point par seconde. */
export function courseFictive({ secondes = 600, vitesse = 3, debut = Date.UTC(2026, 10, 30, 12), sport = 'course', acc = 5, sauter = () => false, actions = {} } = {}) {
  const tr = T.creerTrace(sport, debut);
  let lat = 45.5;
  for (let s = 1; s <= secondes; s++) {
    lat += vitesse / M_PAR_DEG_LAT;
    actions[s]?.(tr, debut + s * 1000);
    if (sauter(s)) continue;
    T.ajouterPosition(tr, { t: debut + s * 1000, lat, lon: -73.6, acc });
  }
  T.terminer(tr, debut + secondes * 1000);
  return tr;
}
