// Ajouter une course à un plan en cours : règle des 14 jours, quota de sorties, reprise,
// séances retirées « à réévaluer », résultat, bilan et annulation ciblée.
// Fonctions pures : elles renvoient un nouveau plan et la liste des changements, sans rien écrire.
// Le serveur vérifie la version attendue et applique le changement une seule fois.

import { isoValide, ajouterJours, joursEntre, lundiDe, jourSemaine, JOURS } from './dates.mjs';
import { construireEtapes, typeSeance } from './seances.mjs';
import { toutesSeances, statutSeance, dureeEstimeeS, ALLURE_PRUDENTE, limiterSorties } from './plan.mjs';
import { tempsPredit, verifierPerformance } from './forme.mjs';

export const TYPES_COURSE = [
  { id: 'principal', libelle: 'Objectif principal', resume: 'La course qui compte le plus. Affûtage complet sur 14 jours.' },
  { id: 'test', libelle: 'Course test', resume: 'Une étape vers ton objectif principal. Affûtage sur 14 jours, puis reprise du plan.' },
  { id: 'club', libelle: 'Sortie de club', resume: 'Courue en groupe, sans affûtage. Elle remplace une séance de la semaine.' },
];
export const INTENTIONS = [
  { id: 'finir', libelle: 'Finir' },
  { id: 'chrono', libelle: 'Viser un chrono' },
];
export const DISTANCES_COURSE = [
  { m: 5000, libelle: '5 km' }, { m: 10000, libelle: '10 km' }, { m: 21097.5, libelle: 'Semi-marathon' }, { m: 42195, libelle: 'Marathon' },
];
export const ACTIONS_REEVALUATION = { remplacer: 'Remplacer une séance comparable', raccourcir: 'Version raccourcie', replacer: 'Replacer sur un créneau libre', supprimer: 'Ne pas la refaire' };

const TYPES_QUALITE = new Set(['tempo', 'intervalles', 'cotes', 'piste']);
const estQualite = (s) => TYPES_QUALITE.has(s.type) && s.cle !== 'rappel-leger';
const etiquette = (s) => s.libelle || typeSeance(s.type)?.libelle || s.type;
const decrire = (s) => (s ? `${etiquette(s)}${s.dureeMin ? ` · ${s.dureeMin} min` : ''}` : 'Repos');
const arrondi5 = (m) => Math.max(5, Math.round(m / 5) * 5);

/** Date « AAAA-MM-JJ » dans un fuseau horaire IANA (dates locales de l'épreuve). */
export function dateDansFuseau(ms, fuseau) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: fuseau, year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(new Date(ms));
  const v = (t) => p.find((x) => x.type === t).value;
  return `${v('year')}-${v('month')}-${v('day')}`;
}

export function fuseauValide(f) {
  if (typeof f !== 'string' || !f || f.length > 64) return false;
  try { new Intl.DateTimeFormat('fr-CA', { timeZone: f }); return true; } catch { return false; }
}

/** Vérifie la déclaration d'une course. Renvoie {champ: message} (vide si tout va bien). */
export function validerCourse(c) {
  const e = {};
  if (!c || typeof c !== 'object') return { general: 'Course absente.' };
  const nom = String(c.nom || '').trim();
  if (nom.length < 2 || nom.length > 80) e.nom = 'Donne un nom à la course (2 à 80 caractères).';
  if (!isoValide(c.date)) e.date = 'Indique la date exacte de la course.';
  if (c.heure != null && c.heure !== '' && !/^([01]\d|2[0-3]):[0-5]\d$/.test(c.heure)) e.heure = 'Heure de départ au format HH:MM.';
  if (!fuseauValide(c.fuseau)) e.fuseau = 'Fuseau horaire de l’épreuve invalide.';
  const d = Number(c.distanceM);
  if (!Number.isFinite(d) || d < 1000 || d > 100000) e.distanceM = 'Distance entre 1 et 100 km.';
  if (!TYPES_COURSE.some((t) => t.id === c.type)) e.type = 'Choisis : objectif principal, course test ou sortie de club.';
  if (!INTENTIONS.some((i) => i.id === c.intention)) e.intention = 'Veux-tu finir ou viser un chrono ?';
  if (c.intention === 'chrono') {
    if (!Number(c.tempsVise)) e.tempsVise = 'Indique le chrono visé.';
    else if (!e.distanceM && verifierPerformance({ distanceM: d, tempsS: Number(c.tempsVise) })) e.tempsVise = 'Chrono visé invalide pour cette distance.';
  }
  return e;
}

/** Contexte de l'athlète tiré de ses sorties réelles (sans montre : questionnaire). */
export function contexteAthlete(plan, activites, aujourdhui) {
  const q = plan.questionnaire || {};
  const depuis = ajouterJours(aujourdhui, -42);
  const courses = activites.filter((a) => ['course', 'trail', 'piste'].includes(a.sport) && a.jour >= depuis && a.jour <= aujourdhui && a.complete !== false);
  const plusLongueMesuree = courses.reduce((m, a) => Math.max(m, Math.round((a.dureeMouvementMs || 0) / 60000)), 0);
  const quatre = courses.filter((a) => a.jour >= ajouterJours(aujourdhui, -28));
  const volumeMesure = Math.round(quatre.reduce((t, a) => t + (a.dureeMouvementMs || 0) / 60000, 0) / 4);
  // Séances longues réalisées du plan (rattachées ou du même jour).
  const realisees = toutesSeances(plan).filter((s) => statutSeance(s, activites, aujourdhui).statut === 'realisee');
  const plusLonguePlan = realisees.filter((s) => s.date >= depuis).reduce((m, s) => Math.max(m, s.dureeMin || 0), 0);
  const plusLongue = Math.max(plusLongueMesuree, plusLonguePlan, plusLongueMesuree || plusLonguePlan ? 0 : Number(q.plusLongueMin) || 0);
  return {
    aujourdhui,
    realisees: realisees.map((s) => s.id),
    plusLongueRecenteMin: plusLongue,
    sourcePlusLongue: plusLongueMesuree ? 'sorties RUNAX' : plusLonguePlan ? 'séances du plan' : 'questionnaire',
    volumeRecentMin: volumeMesure || Number(q.volumeMin) || null,
    habitueIntensite: q.niveau !== 'debutant' || realisees.some((s) => estQualite(s)),
    quota: (q.jours || []).length || 3,
  };
}

/** Durée estimée d'une course (s) : prédiction si un repère existe, sinon allure prudente du niveau. */
export function estimerDureeCourse(plan, distanceM, tempsVise) {
  if (tempsVise) return Number(tempsVise);
  if (plan.forme) return tempsPredit(plan.forme.indice, distanceM);
  return Math.round((distanceM / 1000) * (ALLURE_PRUDENTE[plan.questionnaire?.niveau] || 375));
}

const creneau = (plan, date) => {
  const j = jourSemaine(date);
  const c = plan.questionnaire?.creneaux;
  return c ? Number(c[j] ?? c[String(j)]) || null : null;
};

function refaire(s, params, libelle) {
  const etapes = construireEtapes(s.type, params);
  const allure = s.allureCalculSecKm || 375;
  const d = dureeEstimeeS(etapes, allure);
  return { ...s, params, etapes, dureeEstimeeS: d, dureeMin: Math.round(d / 60), libelle: libelle === undefined ? s.libelle : libelle };
}

/** Allège une séance d'un facteur f (0 à 1) sans changer sa nature. */
function alleger(s, f) {
  const p = { ...s.params };
  if (p.dureeMin && !p.blocs) p.dureeMin = Math.max(15, arrondi5(p.dureeMin * f));
  if (p.finMin) p.finMin = Math.max(5, arrondi5(p.finMin * f));
  if (p.repetitions > 2) p.repetitions = Math.max(2, Math.round(p.repetitions * f));
  if (p.renfo) p.renfo = false;
  const n = refaire(s, p);
  if (p.repetitions !== s.params.repetitions && n.libelle) n.libelle = n.libelle.replace(/^\d+ ×/, `${p.repetitions} ×`);
  return n;
}

/** Simplifie une séance exigeante avant la course (fractions longues, tempo long, sortie longue). */
function simplifier(s, dureeCourseMin) {
  const p = { ...s.params };
  let libelle = s.libelle;
  if (s.type === 'longue' || s.type === 'trail') {
    p.dureeMin = Math.min(p.dureeMin, Math.max(30, arrondi5(dureeCourseMin * 0.75)));
    delete p.finMin;
    return refaire(s, p, 'Sortie facile écourtée');
  }
  if (p.effortM >= 800) { p.effortM = 400; libelle = `${p.repetitions} × 400 m (au lieu de ${s.params.effortM} m)`; }
  if (p.effortS >= 180) { p.effortS = 120; libelle = `${p.repetitions} × 2 min (au lieu de ${s.params.effortS / 60} min)`; }
  if (s.type === 'tempo' && p.dureeMin >= 6) { p.dureeMin = 4; p.blocs = Math.min(p.blocs || 1, 2); libelle = `${p.blocs} × 4 min soutenu (simplifié)`; }
  if (Array.isArray(p.pyramide) && p.pyramide.length > 4) { p.pyramide = [60, 120, 120, 60]; libelle = 'Pyramide 1–2–2–1 min (simplifiée)'; }
  return refaire(s, p, libelle);
}

function footingCourt(s, minutes, libelle = 'Footing court') {
  const params = { dureeMin: minutes };
  const etapes = construireEtapes('facile', params);
  return { ...s, type: 'facile', params, etapes, dureeEstimeeS: minutes * 60, dureeMin: minutes, libelle, cle: null, zone: 'facile', variante: null, allureCalculSecKm: undefined, ajustement: undefined, depasse: undefined };
}

function rappelLeger(s) {
  const params = { pyramide: [30, 45, 60, 45, 30], recupS: 60, echMin: 12, retMin: 8, libelleEffort: 'Fraction relâchée' };
  const etapes = construireEtapes('intervalles', params);
  const d = dureeEstimeeS(etapes, 375);
  return { ...s, type: 'intervalles', params, etapes, dureeEstimeeS: d, dureeMin: Math.round(d / 60), libelle: 'Petit fartlek : fractions relâchées de 30 s à 1 min', cle: 'rappel-leger', zone: null, variante: null, ajustement: undefined, depasse: undefined };
}

/** Règles de reprise après la course, selon la distance. */
export function regleReprise(distanceM) {
  if (distanceM <= 5000) return { reposJours: 1, sansIntensiteJours: 3, longueMaxMin: 45 };
  if (distanceM <= 10000) return { reposJours: 1, sansIntensiteJours: 5, longueMaxMin: 45 };
  if (distanceM <= 21100) return { reposJours: 2, sansIntensiteJours: 8, longueMaxMin: 45 };
  return { reposJours: 3, sansIntensiteJours: 14, longueMaxMin: 40 };
}

/** Résumé d'une semaine : sorties (course comprise) et minutes d'entraînement (course à part). */
export function resumeSemaine(sem) {
  const actives = sem.seances.filter((s) => !s.retiree);
  const course = actives.find((s) => s.type === 'competition');
  return {
    sorties: actives.length,
    minutes: actives.reduce((t, s) => t + (s.type === 'competition' ? 0 : s.dureeMin || 0), 0),
    courseMin: course ? Math.round((course.dureeCourseEstimeeS || 0) / 60) || null : null,
  };
}

/**
 * Prépare l'ajout d'une course : renvoie un aperçu complet sans rien modifier.
 * ctx : contexteAthlete(...) dont aujourdhui est la date locale du fuseau de l'épreuve.
 * Renvoie { plan, changements, semaines, course, preavis, alertes, conflits, retirees }.
 */
export function preparerAjoutCourse(plan, course, ctx) {
  const err = validerCourse(course);
  if (Object.keys(err).length) { const e = new Error('course_invalide'); e.erreurs = err; throw e; }
  const date = course.date;
  const distanceM = Number(course.distanceM);
  const joursAvant = joursEntre(ctx.aujourdhui, date);
  if (joursAvant <= 0) throw Object.assign(new Error('La course doit être après aujourd’hui (date locale de l’épreuve).'), { code: 'date_passee' });
  if (date < plan.debut || date > plan.fin) throw Object.assign(new Error(`Choisis une date dans la période du plan (du ${plan.debut} au ${plan.fin}).`), { code: 'hors_plan' });
  const toutes = toutesSeances(plan);
  if (toutes.some((s) => s.type === 'competition' && s.date === date && s.resultat?.statut !== 'annulee')) throw Object.assign(new Error('Une course est déjà prévue ce jour-là.'), { code: 'doublon' });

  const alertes = [];
  const conflits = [];
  const dureeCourseS = estimerDureeCourse(plan, distanceM, course.intention === 'chrono' ? course.tempsVise : null);
  const dureeCourseMin = Math.round(dureeCourseS / 60);

  // Objectif principal et proximité.
  const principal = toutes.find((s) => s.type === 'competition' && s.objectifPrincipal && s.resultat?.statut !== 'annulee');
  if (course.type === 'principal' && principal) {
    conflits.push({ code: 'deux_principaux', message: `Ton objectif principal reste ${etiquette(principal)}${principal.dateAConfirmer ? '' : ` le ${principal.date}`}. Une deuxième course principale demande de changer d’objectif.`,
      options: [{ id: 'test', libelle: 'En faire une course test', course: { ...course, type: 'test' } }, { id: 'changer_objectif', libelle: 'Changer d’objectif principal (nouveau questionnaire)' }] });
  }
  if (principal && !principal.dateAConfirmer && course.type !== 'club' && Math.abs(joursEntre(date, principal.date)) < 21) {
    conflits.push({ code: 'proche_objectif', message: `Cette course tombe à ${Math.abs(joursEntre(date, principal.date))} jours de ton objectif principal : deux affûtages se chevaucheraient.`,
      options: [{ id: 'club', libelle: 'La courir en sortie de club, sans affûtage', course: { ...course, type: 'club', intention: 'finir', tempsVise: null } }, { id: 'autre_date', libelle: 'Choisir une autre date' }] });
  }

  // Endurance : la plus longue sortie récente doit approcher la durée de la course.
  const besoinMin = arrondi5(dureeCourseMin * 0.8);
  const semainesDispo = Math.max(0, Math.floor((joursAvant - 14) / 7));
  const plusLongue = ctx.plusLongueRecenteMin || 0;
  const atteignable = Math.round(plusLongue * 1.1 ** semainesDispo);
  let longueVisee = null;
  if (course.type !== 'club' && plusLongue < besoinMin) {
    if (atteignable >= besoinMin && semainesDispo >= 1) {
      longueVisee = Math.min(arrondi5(dureeCourseMin * 0.9), atteignable);
      alertes.push(`Ta plus longue sortie récente (${plusLongue} min, ${ctx.sourcePlusLongue}) est courte pour une course d’environ ${dureeCourseMin} min : les sorties longues s’allongent progressivement jusqu’à ${longueVisee} min avant l’affûtage.`);
    } else {
      const semainesNecessaires = plusLongue > 0 ? Math.ceil(Math.log(besoinMin / plusLongue) / Math.log(1.1)) : 8;
      const dateRealiste = ajouterJours(date, Math.max(7, (semainesNecessaires - semainesDispo) * 7));
      conflits.push({ code: 'endurance', message: `Ta plus longue sortie récente est de ${plusLongue} min (${ctx.sourcePlusLongue}) et cette course demande environ ${dureeCourseMin} min. Le délai ne permet pas de l’allonger prudemment.`,
        options: [
          { id: 'finir_marche', libelle: 'La courir pour finir, en alternant course et marche', course: { ...course, intention: 'finir', tempsVise: null, alternanceMarche: true } },
          ...(distanceM > 5000 ? [{ id: 'plus_courte', libelle: 'Choisir le 5 km de la même épreuve', course: { ...course, distanceM: 5000, intention: 'finir', tempsVise: null } }] : []),
          ...(dateRealiste <= plan.fin ? [{ id: 'plus_tard', libelle: `Viser une course vers le ${dateRealiste}`, course: { ...course, date: dateRealiste } }] : []),
        ] });
    }
  }
  const capJour = creneau(plan, date);
  if (capJour && dureeCourseMin + 15 > capJour) alertes.push(`La course (environ ${dureeCourseMin} min, plus échauffement et retour au calme) dépasse ton créneau habituel du ${JOURS[jourSemaine(date)]} (${capJour} min) : prévois plus de temps ce jour-là.`);
  const preavis = course.type === 'club'
    ? { jours: joursAvant, complet: true, message: `Sortie de club dans ${joursAvant} jours : pas d’affûtage, elle compte parmi tes ${ctx.quota} sorties de la semaine.` }
    : joursAvant >= 14
      ? { jours: joursAvant, complet: true, message: `Préavis de ${joursAvant} jours : fenêtre complète de 14 jours calculée.` }
      : { jours: joursAvant, complet: false, message: `Préavis inférieur à 14 jours (${joursAvant} j) : seuls les jours restants sont ajustés.` };
  if (!preavis.complet) alertes.push(preavis.message);

  // --- Construction du nouveau plan -------------------------------------------------------
  const copie = structuredClone(plan);
  copie.courses = copie.courses || [];
  copie.retirees = copie.retirees || [];
  const idCourse = `${plan.id}-course-${date}`;
  const changements = [];
  const retirees = [];
  const fige = (s) => s.date < ctx.aujourdhui || ctx.realisees.includes(s.id) || s.type === 'competition' || s.retiree;
  const noter = (avant, apres, motif) => changements.push({ seanceId: (avant || apres).id, date: (avant || apres).date, avant: avant ? decrire(avant) : null, apres: apres ? decrire(apres) : null, motif });
  const retirer = (s, motif, aReevaluer) => {
    noter(s, null, motif);
    if (aReevaluer) retirees.push({ id: `ret-${s.id}`, seance: structuredClone(s), raison: motif, courseId: idCourse, statut: 'a_reevaluer', dateOrigine: s.date });
  };
  const avantSemaines = new Map(copie.semaines.map((sem) => [sem.numero, resumeSemaine(sem)]));
  const affutage = course.type !== 'club';
  const reprise = regleReprise(distanceM);
  // Le bref rappel de vitesse va sur la séance la plus proche de J−5 (entre J−6 et J−4).
  let idRappel = null;
  if (affutage && ctx.habitueIntensite) {
    const candidats = toutesSeances(copie).filter((s) => !fige(s) && joursEntre(s.date, date) >= 4 && joursEntre(s.date, date) <= 6);
    candidats.sort((a, b) => Math.abs(joursEntre(a.date, date) - 5) - Math.abs(joursEntre(b.date, date) - 5) || b.date.localeCompare(a.date));
    idRappel = candidats[0]?.id || null;
  }

  for (const sem of copie.semaines) {
    const garde = [];
    for (const s of sem.seances) {
      if (fige(s)) { garde.push(s); continue; }
      const j = joursEntre(s.date, date); // > 0 : avant la course
      if (j === 0) { retirer(s, 'Jour de la course', affutage && estQualite(s)); continue; }
      if (!affutage) { garde.push(s); continue; }
      if (j === 1) { retirer(s, 'Veille de course : repos', estQualite(s)); continue; }
      if (j >= 2 && j <= 7) {
        // J−7 à J−1 : footings courts, repos, un bref rappel de vitesse si l'athlète y est habitué.
        const n = s.id === idRappel ? rappelLeger(s) : footingCourt(s, Math.min(25, Math.max(15, s.dureeMin || 20)));
        if (estQualite(s)) retirees.push({ id: `ret-${s.id}`, seance: structuredClone(s), raison: `Remplacée à J−${j} par ${etiquette(n).toLowerCase()}`, courseId: idCourse, statut: 'a_reevaluer', dateOrigine: s.date });
        noter(s, n, `J−${j} : ${n.cle === 'rappel-leger' ? 'bref rappel de vitesse' : 'footing court avant la course'}`);
        garde.push(n);
        continue;
      }
      if (j >= 8 && j <= 14) {
        // J−14 à J−8 : allègement progressif, séances exigeantes simplifiées.
        const f = 1 - (0.25 * (15 - j)) / 7;
        let n = alleger(s, f);
        const exigeante = s.type === 'longue' || s.type === 'trail' || (s.params.effortM >= 800) || (s.params.effortS >= 180) || (s.type === 'tempo' && s.params.dureeMin >= 6) || (Array.isArray(s.params.pyramide) && s.params.pyramide.length > 4);
        if (exigeante) n = simplifier(n, dureeCourseMin);
        if (n.dureeMin !== s.dureeMin || n.libelle !== s.libelle) noter(s, n, `J−${j} : ${exigeante ? 'séance exigeante simplifiée' : 'volume allégé'} (${Math.round(f * 100)} %)`);
        garde.push(n);
        continue;
      }
      if (j > 14 && longueVisee && sem.phase !== 'recuperation' && (s.type === 'longue' || s.type === 'trail') && s.dureeMin < longueVisee) {
        // Préparation : allonger progressivement la sortie longue (au plus 10 % par semaine).
        const cap = creneau(plan, s.date);
        const precedente = Math.max(ctx.plusLongueRecenteMin, ...changements.filter((c) => c.allongee).map((c) => c.allongee));
        const cible = Math.min(longueVisee, arrondi5(precedente * 1.1), cap || Infinity);
        if (cible > s.dureeMin) {
          const n = refaire(s, { ...s.params, dureeMin: cible }, 'Sortie longue allongée');
          noter(s, n, `Préparation du ${Math.round(distanceM / 100) / 10} km : endurance allongée progressivement`);
          changements.at(-1).allongee = cible;
          garde.push(n);
          continue;
        }
      }
      const apres = -j;
      if (apres >= 1 && apres <= reprise.reposJours) { retirer(s, 'Lendemain de course : repos', false); continue; }
      if (apres > reprise.reposJours && apres <= reprise.sansIntensiteJours) {
        if (estQualite(s)) {
          const n = footingCourt(s, Math.min(30, s.dureeMin || 30), 'Reprise facile');
          noter(s, n, 'Reprise facile après la course');
          garde.push(n);
          continue;
        }
        if ((s.type === 'longue' || s.type === 'trail') && s.dureeMin > reprise.longueMaxMin) {
          const n = refaire(s, { ...s.params, dureeMin: reprise.longueMaxMin, finMin: undefined }, 'Sortie facile de reprise');
          noter(s, n, 'Reprise : sortie longue écourtée');
          garde.push(n);
          continue;
        }
      }
      garde.push(s);
    }
    sem.seances = garde;
  }

  // La course elle-même, puis le quota de sorties de sa semaine.
  const semCourse = copie.semaines.find((sem) => joursEntre(sem.debut, date) >= 0 && joursEntre(sem.debut, date) < 7);
  const etapes = construireEtapes('competition', { distanceM, ...(course.alternanceMarche ? {} : {}) });
  const seanceCourse = {
    id: idCourse, date, type: 'competition', params: { distanceM }, etapes, dureeMin: null, dureeEstimeeS: null,
    dureeCourseEstimeeS: dureeCourseS, libelle: course.nom.trim(), phase: semCourse.phase, cle: null,
    zone: [5000, 10000, 21097, 42195].includes(Math.floor(distanceM)) ? `allure-${Math.floor(distanceM)}` : null,
    course: { type: course.type, intention: course.intention, tempsVise: course.intention === 'chrono' ? Number(course.tempsVise) : null, fuseau: course.fuseau, heure: course.heure || null, alternanceMarche: !!course.alternanceMarche },
    objectifPrincipal: course.type === 'principal' && !principal, resultat: null,
  };
  semCourse.seances.push(seanceCourse);
  noter(null, seanceCourse, `${TYPES_COURSE.find((t) => t.id === course.type).libelle} ajoutée`);
  const { seances: dansQuota, retirees: horsQuota } = limiterSorties(semCourse.seances.map((s) => (fige(s) && s.type !== 'competition' ? { ...s, fige: true } : s)), ctx.quota, date);
  for (const r of horsQuota) retirer(r, `La course compte parmi tes ${ctx.quota} sorties de la semaine`, affutage && estQualite(r));
  semCourse.seances = dansQuota.map(({ fige: _f, ...s }) => s);

  for (const sem of copie.semaines) {
    sem.seances.sort((a, b) => a.date.localeCompare(b.date));
    sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
  }
  copie.courses.push({ id: idCourse, nom: course.nom.trim(), date, distanceM, type: course.type, intention: course.intention, tempsVise: seanceCourse.course.tempsVise, fuseau: course.fuseau, heure: course.heure || null, statut: 'prevue', dureeEstimeeS: dureeCourseS });
  copie.retirees.push(...retirees);
  changements.sort((a, b) => a.date.localeCompare(b.date));

  const semaines = copie.semaines.filter((sem) => changements.some((c) => joursEntre(sem.debut, c.date) >= 0 && joursEntre(sem.debut, c.date) < 7))
    .map((sem) => ({ numero: sem.numero, debut: sem.debut, avant: avantSemaines.get(sem.numero), apres: resumeSemaine(sem) }));
  return { plan: copie, changements, semaines, course: { ...copie.courses.at(-1) }, preavis, alertes, conflits, retirees, dureeCourseMin };
}

/** Séances modifiées entre deux versions : { avant: [anciennes], apres: [nouvelles] }. */
export function diffPlans(ancien, nouveau) {
  const a = new Map(toutesSeances(ancien).map((s) => [s.id, s]));
  const n = new Map(toutesSeances(nouveau).map((s) => [s.id, s]));
  const avant = [], apres = [];
  for (const [id, s] of a) { const t = n.get(id); if (!t || JSON.stringify(t) !== JSON.stringify(s)) avant.push(s); }
  for (const [id, s] of n) { const t = a.get(id); if (!t || JSON.stringify(t) !== JSON.stringify(s)) apres.push(s); }
  return { avant, apres };
}

/**
 * Annulation ciblée : rétablit, pour les dates à venir seulement, les séances d'avant un changement,
 * si elles n'ont pas été modifiées depuis. Les séances passées ou réalisées ne bougent pas.
 * Renvoie { plan, changements, ignorees }.
 */
export function restaurer(plan, origine, ctx) {
  const copie = structuredClone(plan);
  const changements = [];
  const ignorees = [];
  const futur = (s) => s.date >= ctx.aujourdhui && !ctx.realisees.includes(s.id);
  const actuelles = () => new Map(toutesSeances(copie).map((s) => [s.id, s]));
  const semaineDe = (date) => copie.semaines.find((x) => joursEntre(x.debut, date) >= 0 && joursEntre(x.debut, date) < 7);
  const anciennes = new Map((origine?.avant || []).map((s) => [s.id, s]));
  // 1. Retirer ce que le changement a posé, si c'est inchangé depuis.
  for (const posee of origine?.apres || []) {
    if (!futur(posee)) continue;
    const act = actuelles().get(posee.id);
    if (!act) continue;
    if (JSON.stringify(act) !== JSON.stringify(posee)) { ignorees.push(posee.id); continue; }
    const sem = semaineDe(act.date);
    sem.seances = sem.seances.filter((x) => x.id !== act.id);
    if (!anciennes.has(act.id)) changements.push({ seanceId: act.id, date: act.date, avant: decrire(act), apres: null, motif: 'Ajout annulé' });
  }
  // 2. Remettre les séances d'origine à venir.
  for (const o of origine?.avant || []) {
    if (!futur(o) || ignorees.includes(o.id)) continue;
    const act = actuelles().get(o.id);
    if (act) continue;
    const sem = semaineDe(o.date);
    if (!sem) continue;
    sem.seances.push(structuredClone(o));
    const remplacee = (origine.apres || []).find((x) => x.id === o.id);
    changements.push({ seanceId: o.id, date: o.date, avant: remplacee ? decrire(remplacee) : 'Repos', apres: decrire(o), motif: 'Séance d’origine rétablie' });
  }
  for (const sem of copie.semaines) {
    sem.seances.sort((a, b) => a.date.localeCompare(b.date));
    sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
  }
  changements.sort((a, b) => a.date.localeCompare(b.date));
  return { plan: copie, changements, ignorees };
}

/**
 * Annule une course : rétablit les séances à venir modifiées par son ajout (si elles n'ont pas
 * changé depuis), garde tout ce qui est déjà fait, et conserve la course avec le statut « annulée ».
 * origine : { avant, apres } du journal de l'ajout.
 */
export function annulerCourse(plan, courseId, ctx, origine) {
  const c = (plan.courses || []).find((x) => x.id === courseId);
  if (!c) throw Object.assign(new Error('Course introuvable.'), { code: 'introuvable' });
  if (c.statut !== 'prevue') throw Object.assign(new Error('Cette course n’est plus modifiable.'), { code: 'statut' });
  const r = restaurer(plan, origine, ctx);
  const copie = r.plan;
  for (const sem of copie.semaines) sem.seances = sem.seances.filter((s) => s.id !== courseId);
  r.changements.push({ seanceId: courseId, date: c.date, avant: c.nom, apres: null, motif: 'Course annulée' });
  copie.retirees = (copie.retirees || []).filter((x) => !(x.courseId === courseId && x.statut === 'a_reevaluer' && x.dateOrigine >= ctx.aujourdhui));
  for (const x of copie.retirees) if (x.courseId === courseId && x.statut === 'a_reevaluer') x.raison = `${x.raison} (course annulée, séance déjà passée)`;
  const cc = copie.courses.find((x) => x.id === courseId);
  cc.statut = 'annulee';
  cc.annuleeLe = ctx.aujourdhui;
  for (const sem of copie.semaines) sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
  r.changements.sort((a, b) => a.date.localeCompare(b.date));
  return { plan: copie, changements: r.changements, ignorees: r.ignorees };
}

/**
 * Enregistre le résultat d'une course : terminée (source officielle, GPS rattaché ou déclarée),
 * abandon, non-partant. Une course ne devient « réalisée » que par cette action.
 */
export function enregistrerResultat(plan, courseId, r, aujourdhui) {
  const copie = structuredClone(plan);
  const s = toutesSeances(copie).find((x) => x.id === courseId && x.type === 'competition');
  if (!s) throw Object.assign(new Error('Course introuvable.'), { code: 'introuvable' });
  if (s.date > aujourdhui) throw Object.assign(new Error('Le résultat se saisit après la course.'), { code: 'trop_tot' });
  if (!['terminee', 'abandon', 'non_partant'].includes(r?.statut)) throw Object.assign(new Error('Statut invalide : terminée, abandon ou non-partant.'), { code: 'champs_invalides' });
  const res = { statut: r.statut, le: aujourdhui };
  if (r.statut === 'terminee') {
    if (!['officiel', 'gps', 'declare'].includes(r.source)) throw Object.assign(new Error('Indique la source du temps.'), { code: 'champs_invalides' });
    res.source = r.source;
    if (r.source === 'gps') {
      if (!r.activiteId) throw Object.assign(new Error('Rattache la sortie GPS de la course.'), { code: 'champs_invalides' });
      res.activiteId = r.activiteId;
      if (r.tempsS) res.tempsS = Math.round(Number(r.tempsS));
    } else {
      const t = Math.round(Number(r.tempsS));
      if (!(t > 0) || verifierPerformance({ distanceM: s.params.distanceM, tempsS: t })) throw Object.assign(new Error('Temps invalide pour cette distance.'), { code: 'champs_invalides' });
      res.tempsS = t;
    }
  }
  if (r.chrono) res.chrono = r.chrono; // posé par le serveur seulement (résultat du chronométreur)
  s.resultat = res;
  const c = (copie.courses || []).find((x) => x.id === courseId);
  if (c) c.statut = r.statut;
  return { plan: copie, changements: [{ seanceId: courseId, date: s.date, avant: null, apres: `Résultat : ${{ terminee: 'terminée', abandon: 'abandon', non_partant: 'non-partant' }[r.statut]}`, motif: 'Résultat de course' }] };
}

/**
 * Propositions pour les séances « à réévaluer » d'une course, après le bilan.
 * La première va sur le prochain créneau d'intensité compatible, la seconde sur un créneau ultérieur.
 * Si la récupération est difficile ou une douleur signalée : proposer de ne pas les refaire.
 */
export function proposerReevaluation(plan, courseId, bilan, aujourdhui) {
  const course = toutesSeances(plan).find((s) => s.id === courseId);
  const regle = regleReprise(course?.params?.distanceM || 10000);
  const apres = ajouterJours(course?.date || aujourdhui, regle.sansIntensiteJours + (bilan?.recuperation === 'difficile' ? 7 : 1));
  const futures = toutesSeances(plan).filter((s) => s.date > apres && s.date >= aujourdhui && estQualite(s) && !s.retiree);
  const aReevaluer = (plan.retirees || []).filter((r) => r.courseId === courseId && r.statut === 'a_reevaluer');
  if (bilan?.douleur) return aReevaluer.map((r) => ({ retireeId: r.id, action: 'supprimer', motif: 'Douleur signalée : pas d’intensité supplémentaire. Demande l’avis d’un professionnel de santé si elle persiste.' }));
  return aReevaluer.map((r, i) => {
    const cible = futures[i * 2] || futures[i];
    if (!cible) return { retireeId: r.id, action: 'supprimer', motif: 'Pas de créneau d’intensité compatible avant la fin du plan.' };
    return { retireeId: r.id, action: bilan?.recuperation === 'moyenne' ? 'raccourcir' : 'remplacer', cibleId: cible.id, date: cible.date,
      motif: `${i === 0 ? 'Prochain' : 'Créneau'} d’intensité compatible : ${decrire(cible)} le ${cible.date}.` };
  });
}

/** Applique une décision sur une séance « à réévaluer ». */
export function reevaluerSeance(plan, retireeId, decision, aujourdhui) {
  const copie = structuredClone(plan);
  const r = (copie.retirees || []).find((x) => x.id === retireeId);
  if (!r || r.statut !== 'a_reevaluer') throw Object.assign(new Error('Séance à réévaluer introuvable.'), { code: 'introuvable' });
  const changements = [];
  const action = decision?.action;
  if (action === 'supprimer') {
    r.statut = 'supprimee';
    changements.push({ seanceId: r.seance.id, date: r.dateOrigine, avant: decrire(r.seance), apres: null, motif: 'Séance retirée non refaite' });
  } else if (action === 'remplacer' || action === 'raccourcir') {
    const cible = toutesSeances(copie).find((s) => s.id === decision.cibleId);
    if (!cible || cible.date < aujourdhui || cible.type === 'competition') throw Object.assign(new Error('Choisis une séance future à remplacer.'), { code: 'champs_invalides' });
    let n = { ...structuredClone(r.seance), id: `${r.seance.id}-r`, date: cible.date, phase: cible.phase, retiree: undefined };
    if (action === 'raccourcir') { n = alleger(n, 0.75); n.libelle = `${etiquette(n)} (version raccourcie)`; }
    const sem = copie.semaines.find((x) => x.seances.includes(cible));
    sem.seances = sem.seances.map((s) => (s.id === cible.id ? n : s));
    r.statut = action === 'raccourcir' ? 'raccourcie' : 'remplacee';
    r.nouvelleSeanceId = n.id;
    changements.push({ seanceId: n.id, date: cible.date, avant: decrire(cible), apres: decrire(n), motif: `Séance retirée replacée (${action === 'raccourcir' ? 'raccourcie' : 'à la place d’une séance comparable'})` });
  } else if (action === 'replacer') {
    const date = decision.date;
    if (!isoValide(date) || date < aujourdhui || date > copie.fin) throw Object.assign(new Error('Date invalide.'), { code: 'champs_invalides' });
    const sem = copie.semaines.find((x) => joursEntre(x.debut, date) >= 0 && joursEntre(x.debut, date) < 7);
    if (sem.seances.some((s) => s.date === date)) throw Object.assign(new Error('Une séance est déjà prévue ce jour-là.'), { code: 'champs_invalides' });
    const quota = (copie.questionnaire?.jours || []).length || 3;
    if (sem.seances.length + 1 > quota) throw Object.assign(new Error(`Cette semaine compte déjà ${quota} sorties : remplace plutôt une séance comparable.`), { code: 'quota' });
    const n = { ...structuredClone(r.seance), id: `${r.seance.id}-r`, date, phase: sem.phase, retiree: undefined };
    sem.seances.push(n);
    sem.seances.sort((a, b) => a.date.localeCompare(b.date));
    r.statut = 'replacee';
    r.nouvelleSeanceId = n.id;
    changements.push({ seanceId: n.id, date, avant: 'Repos', apres: decrire(n), motif: 'Séance retirée replacée sur un créneau libre' });
  } else throw Object.assign(new Error('Action inconnue.'), { code: 'champs_invalides' });
  for (const sem of copie.semaines) sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
  return { plan: copie, changements };
}

/**
 * Ajuste une séance à venir : version courte (fatigue, manque de temps) ou repos.
 * Une séance passée, réalisée ou une course ne s'ajuste pas ici.
 */
export function ajusterSeance(plan, seanceId, action, ctx) {
  const copie = structuredClone(plan);
  const sem = copie.semaines.find((x) => x.seances.some((y) => y.id === seanceId));
  const s = sem?.seances.find((y) => y.id === seanceId);
  if (!s) throw Object.assign(new Error('Séance introuvable.'), { code: 'introuvable' });
  if (s.type === 'competition') throw Object.assign(new Error('Une course se gère depuis sa fiche (annulation ou résultat).'), { code: 'interdit' });
  if (s.date < ctx.aujourdhui || ctx.realisees.includes(s.id)) throw Object.assign(new Error('Seule une séance à venir peut être ajustée.'), { code: 'interdit' });
  const raisons = { fatigue: 'Fatigue signalée', temps: 'Moins de temps disponible', indisponible: 'Indisponible ce jour-là', douleur: 'Douleur signalée' };
  const raison = raisons[ctx.raison] || 'Ajustement demandé';
  if (action === 'repos') {
    sem.seances = sem.seances.filter((y) => y.id !== seanceId);
    sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
    return { plan: copie, changements: [{ seanceId, date: s.date, avant: decrire(s), apres: null, motif: `${raison} : repos à la place` }] };
  }
  if (action !== 'raccourcir') throw Object.assign(new Error('Action : raccourcir ou repos.'), { code: 'champs_invalides' });
  let n = alleger(s, 0.65);
  if (n.dureeMin >= s.dureeMin) n = refaire(s, { ...s.params, dureeMin: Math.max(15, arrondi5((s.params.dureeMin || 30) * 0.65)) });
  n = { ...n, libelle: `${etiquette(s)} (version courte)`, ajustement: `${raison} : ${s.dureeMin} → ${n.dureeMin} min.` };
  sem.seances = sem.seances.map((y) => (y.id === seanceId ? n : y));
  sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
  return { plan: copie, changements: [{ seanceId, date: s.date, avant: decrire(s), apres: decrire(n), motif: `${raison} : version courte` }] };
}

export { lundiDe };
