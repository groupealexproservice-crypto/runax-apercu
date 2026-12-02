// Réussites (badges) et bilan de la semaine, calculés uniquement à partir des sorties réellement
// enregistrées : rien n'est estimé ni inventé. Les sorties « à vérifier » (doublons possibles) ne comptent pas.

import { comptees, totaux, records } from './stats.mjs';
import { duree } from './format.mjs';
import { lundiDe, ajouterJours } from './dates.mjs';

const COURSE = new Set(['course', 'trail', 'piste']);
const courues = (acts) => acts.filter((a) => COURSE.has(a.sport) && Number.isFinite(a.distanceM));
// « D'une traite » : seule une sortie complète (sans coupure GPS) compte ; le cumul garde toute distance mesurée.
const distanceCourseMax = (acts) => courues(acts).filter((a) => a.complet !== false).reduce((m, a) => Math.max(m, a.distanceM), 0);

/** Catalogue : id, titre, description, famille, et fonction de progression (valeur, cible). */
export const REUSSITES = [
  { id: 'premiere-sortie', titre: 'Première sortie', famille: 'debut', cible: 1, mesure: (c) => c.nb, unite: 'sortie', description: 'Une première sortie enregistrée' },
  { id: 'course-5k', titre: 'Premier 5 km', famille: 'distance', cible: 5000, mesure: (c) => c.plusLongueCourse, unite: 'm', description: '5 km courus d’une traite' },
  { id: 'course-10k', titre: 'Premier 10 km', famille: 'distance', cible: 10000, mesure: (c) => c.plusLongueCourse, unite: 'm', description: '10 km courus d’une traite' },
  { id: 'course-semi', titre: 'Premier semi', famille: 'distance', cible: 21097, mesure: (c) => c.plusLongueCourse, unite: 'm', description: '21,1 km courus d’une traite' },
  { id: 'course-marathon', titre: 'Premier marathon', famille: 'distance', cible: 42195, mesure: (c) => c.plusLongueCourse, unite: 'm', description: '42,2 km courus d’une traite' },
  { id: 'cumul-50', titre: '50 km', famille: 'cumul', cible: 50000, mesure: (c) => c.distanceM, unite: 'm', description: '50 km courus au total (course, trail, piste)' },
  { id: 'cumul-100', titre: '100 km', famille: 'cumul', cible: 100000, mesure: (c) => c.distanceM, unite: 'm', description: '100 km courus au total' },
  { id: 'cumul-500', titre: '500 km', famille: 'cumul', cible: 500000, mesure: (c) => c.distanceM, unite: 'm', description: '500 km courus au total' },
  { id: 'cumul-1000', titre: '1 000 km', famille: 'cumul', cible: 1000000, mesure: (c) => c.distanceM, unite: 'm', description: '1 000 km courus au total' },
  { id: 'serie-4', titre: '4 semaines d’affilée', famille: 'regularite', cible: 4, mesure: (c) => c.serieMax, unite: 'semaine', description: 'Au moins une sortie par semaine, 4 semaines de suite' },
  { id: 'serie-12', titre: '12 semaines d’affilée', famille: 'regularite', cible: 12, mesure: (c) => c.serieMax, unite: 'semaine', description: 'Trois mois sans semaine blanche' },
  { id: 'serie-26', titre: '26 semaines d’affilée', famille: 'regularite', cible: 26, mesure: (c) => c.serieMax, unite: 'semaine', description: 'Six mois de régularité' },
  { id: 'sorties-25', titre: '25 sorties', famille: 'debut', cible: 25, mesure: (c) => c.nb, unite: 'sortie', description: '25 sorties enregistrées, tous sports' },
  { id: 'sorties-100', titre: '100 sorties', famille: 'debut', cible: 100, mesure: (c) => c.nb, unite: 'sortie', description: '100 sorties enregistrées, tous sports' },
];

/** Plus longue série de semaines consécutives avec au moins une sortie. */
function serieMax(acts) {
  const semaines = [...new Set(acts.map((a) => lundiDe(a.jour)))].sort();
  let max = 0, cours = 0, prec = null;
  for (const s of semaines) { cours = prec && ajouterJours(prec, 7) === s ? cours + 1 : 1; max = Math.max(max, cours); prec = s; }
  return max;
}

export function compteurs(toutes) {
  const acts = comptees(toutes);
  return {
    nb: acts.length,
    distanceM: courues(acts).reduce((s, a) => s + a.distanceM, 0),
    plusLongueCourse: distanceCourseMax(acts),
    serieMax: serieMax(acts),
  };
}

/** Réussites obtenues et à venir, avec la progression vers chacune. */
export function reussites(toutes) {
  const c = compteurs(toutes);
  return REUSSITES.map((r) => {
    const v = r.mesure(c) || 0;
    return { id: r.id, titre: r.titre, description: r.description || null, famille: r.famille, obtenue: v >= r.cible, progression: Math.min(1, v / r.cible), valeur: v, cible: r.cible, unite: r.unite };
  });
}

/** Réussites gagnées grâce à une nouvelle sortie (comparaison avant / après). */
export function nouvellesReussites(avant, apres) {
  const deja = new Set(reussites(avant).filter((r) => r.obtenue).map((r) => r.id));
  return reussites(apres).filter((r) => r.obtenue && !deja.has(r.id));
}

/** Bilan d'une semaine (lundi donné) comparé à la précédente. */
export function bilanSemaine(toutes, lundi) {
  const acts = comptees(toutes);
  const de = (l) => acts.filter((a) => a.jour >= l && a.jour < ajouterJours(l, 7));
  const somme = (l) => { const x = de(l); return { nb: x.length, distanceM: x.reduce((s, a) => s + (a.distanceM || 0), 0), dureeMs: x.reduce((s, a) => s + (a.dureeMs || 0), 0) }; };
  const cette = somme(lundi), avant = somme(ajouterJours(lundi, -7));
  // Réussites et records de la semaine : ce que la semaine a ajouté à l'historique d'avant.
  const fin = ajouterJours(lundi, 7);
  const anterieures = toutes.filter((a) => a.jour < lundi), jusqua = toutes.filter((a) => a.jour < fin);
  return {
    lundi, ...cette, precedente: avant, ecartDistanceM: cette.distanceM - avant.distanceM,
    serie: totaux(toutes, ajouterJours(lundi, 6)).serieSemaines,
    reussites: nouvellesReussites(anterieures, jusqua),
    records: recordsBattus(anterieures, jusqua, new Set(de(lundi).map((a) => a.id))),
  };
}

/** Records personnels battus par une sortie : seulement quand un record précédent existait et est amélioré. */
export function recordsBattus(avant, apres, activiteIds) {
  const ids = activiteIds instanceof Set ? activiteIds : new Set([activiteIds]);
  const prec = new Map(records(avant).efforts.map((e) => [e.distanceM, e.dureeMs]));
  return records(apres).efforts.filter((e) => ids.has(e.activiteId) && prec.has(e.distanceM) && e.dureeMs < prec.get(e.distanceM))
    .map((e) => ({ distanceM: e.distanceM, libelle: e.libelle, dureeMs: e.dureeMs, ancienMs: prec.get(e.distanceM) }));
}

/** Texte de la notification (une seule par sortie), ou null s'il n'y a rien de nouveau. */
export function texteCelebration(battus, gagnees) {
  const morceaux = [...battus.map((e) => `${e.libelle} en ${duree(e.dureeMs)}`), ...gagnees.map((r) => r.titre)];
  if (!morceaux.length) return null;
  const tete = battus.length ? (battus.length > 1 ? 'Nouveaux records' : 'Nouveau record') : (gagnees.length > 1 ? 'Nouvelles réussites' : 'Nouvelle réussite');
  return `${tete} : ${morceaux.slice(0, 3).join(' · ')}${morceaux.length > 3 ? ` (+${morceaux.length - 3})` : ''}`;
}
