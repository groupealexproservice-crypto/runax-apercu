// Bilan de l'année : chiffres tirés uniquement des sorties enregistrées de l'année civile.
// Les sorties « à vérifier » (doublons possibles) ne comptent pas ; rien n'est estimé.

import { comptees, records } from './stats.mjs';
import { lundiDe, ajouterJours, jourSemaine, JOURS } from './dates.mjs';
import { chargeSortie } from './charge.mjs';

const COURSE = new Set(['course', 'trail', 'piste']);
export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOMENTS = [['matin', 5, 12], ['midi', 12, 14], ['après-midi', 14, 18], ['soir', 18, 23]];

/** Années pour lesquelles au moins une sortie existe, de la plus récente à la plus ancienne. */
export function anneesDisponibles(toutes) {
  return [...new Set(comptees(toutes).map((a) => Number(String(a.jour).slice(0, 4))).filter(Boolean))].sort((x, y) => y - x);
}

// Préférence : le ou les plus fréquents (égalité gardée telle quelle, aucun choix arbitraire).
function prefere(liste, total) {
  const nb = Math.max(...liste.map((x) => x.nb));
  const noms = liste.filter((x) => x.nb === nb).map((x) => x.nom);
  return { nom: noms[0], noms, nb, part: nb / total };
}

function serieMax(acts) {
  const semaines = [...new Set(acts.map((a) => lundiDe(a.jour)))].sort();
  let max = 0, cours = 0, prec = null;
  for (const s of semaines) { cours = prec && ajouterJours(prec, 7) === s ? cours + 1 : 1; max = Math.max(max, cours); prec = s; }
  return max;
}

/** Bilan d'une année civile. `null` s'il n'y a aucune sortie cette année-là. */
export function bilanAnnee(toutes, annee) {
  const acts = comptees(toutes).filter((a) => String(a.jour).startsWith(`${annee}-`));
  if (!acts.length) return null;
  const mesurees = acts.filter((a) => Number.isFinite(a.distanceM));
  const courues = mesurees.filter((a) => COURSE.has(a.sport));
  const somme = (l, f) => l.reduce((s, a) => s + (f(a) || 0), 0);

  const parMois = MOIS.map((nom, i) => {
    const m = acts.filter((a) => Number(a.jour.slice(5, 7)) === i + 1);
    return { mois: i + 1, nom, nb: m.length, distanceM: somme(m.filter((a) => Number.isFinite(a.distanceM)), (a) => a.distanceM), dureeMs: somme(m, (a) => a.dureeMs) };
  });
  const meilleurMois = parMois.reduce((b, m) => (m.distanceM > (b?.distanceM || 0) ? m : b), null);
  const moisLePlusActif = parMois.reduce((b, m) => (m.nb > (b?.nb || 0) ? m : b), null);

  const parSport = new Map();
  for (const a of acts) {
    const s = parSport.get(a.sport) || { sport: a.sport, nb: 0, distanceM: 0, dureeMs: 0 };
    s.nb++; s.distanceM += Number.isFinite(a.distanceM) ? a.distanceM : 0; s.dureeMs += a.dureeMs || 0;
    parSport.set(a.sport, s);
  }

  // Jour de la semaine et moment de la journée préférés (heure locale de départ).
  const jours = JOURS.map((nom, i) => ({ nom, nb: acts.filter((a) => jourSemaine(a.jour) === i).length }));

  const moments = MOMENTS.map(([nom, de, a]) => ({ nom, nb: acts.filter((x) => { const h = new Date(x.debut).getHours(); return h >= de && h < a; }).length }));
  moments.push({ nom: 'nuit', nb: acts.length - moments.reduce((s, m) => s + m.nb, 0) });

  const rec = records(acts);
  const notees = acts.filter((a) => chargeSortie(a) != null);
  return {
    annee, nb: acts.length,
    distanceM: mesurees.length ? somme(mesurees, (a) => a.distanceM) : null,
    distanceCourseM: courues.length ? somme(courues, (a) => a.distanceM) : null,
    dureeMs: somme(acts, (a) => a.dureeMs),
    joursActifs: new Set(acts.map((a) => a.jour)).size,
    semainesActives: new Set(acts.map((a) => lundiDe(a.jour))).size,
    serieSemaines: serieMax(acts),
    parMois, meilleurMois: meilleurMois?.distanceM ? meilleurMois : null, moisLePlusActif,
    parSport: [...parSport.values()].sort((x, y) => y.nb - x.nb),
    jourPrefere: prefere(jours, acts.length),
    momentPrefere: prefere(moments, acts.length),
    plusLongue: rec.plusLongue, plusDuree: rec.plusDuree, meilleursEfforts: rec.efforts,
    premiere: acts.reduce((m, a) => (!m || a.debut < m.debut ? a : m), null),
    effortMoyen: notees.length ? Math.round((somme(notees, (a) => a.effort) / notees.length) * 10) / 10 : null,
    effortsNotes: notees.length,
  };
}

/** L'année est-elle terminée à la date donnée ? (sinon le bilan est « en cours ») */
export const anneeTerminee = (annee, auj) => Number(String(auj).slice(0, 4)) > annee;
