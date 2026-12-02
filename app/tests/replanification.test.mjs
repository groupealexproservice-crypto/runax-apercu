// Régressions du moteur : quota de sorties, compétition à confirmer, règle des 14 jours,
// annulation, fuseau de l'épreuve, séances réalisées préservées.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { genererPlan, validerQuestionnaire, toutesSeances, statutSeance, SEMAINES_MAX } from '../shared/plan.mjs';
import { preparerAjoutCourse, annulerCourse, enregistrerResultat, proposerReevaluation, reevaluerSeance, dateDansFuseau, diffPlans, restaurer } from '../shared/replanification.mjs';
import { ajouterJours, joursEntre, jourSemaine } from '../shared/dates.mjs';

const q5k = { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours: [1, 3, 6], jourLong: 6, debut: '2026-12-01', duree: 'annee', performance: { distanceM: 10000, tempsS: 3600 }, objectifTemps: 28 * 60 };
const ctxDe = (aujourdhui, extra = {}) => ({ aujourdhui, realisees: [], plusLongueRecenteMin: 50, sourcePlusLongue: 'test', habitueIntensite: true, quota: 3, ...extra });
const dix = (date, extra = {}) => ({ nom: '10 km de test', date, fuseau: 'America/Toronto', distanceM: 10000, type: 'test', intention: 'finir', ...extra });

test('plan de 52 semaines et questionnaire incomplet qui nomme les données manquantes', () => {
  const p = genererPlan(q5k);
  assert.equal(p.semaines.length, SEMAINES_MAX);
  assert.equal(joursEntre(p.debut, p.fin), 52 * 7 - 1);
  const e = validerQuestionnaire({ objectif: '5k', debut: '2026-12-01' });
  for (const champ of ['niveau', 'frequence', 'plusLongueMin', 'jours']) assert.ok(e[champ], champ);
  assert.ok(validerQuestionnaire({ ...q5k, intention: 'chrono', objectifTemps: '' }).objectifTemps);
  assert.ok(validerQuestionnaire({ ...q5k, creneaux: { 2: 40 } }).creneaux, 'limite sur un jour non choisi');
  // Une échéance à 40 semaines est acceptée (la limite de 24 semaines est levée).
  assert.equal(validerQuestionnaire({ ...q5k, duree: 'auto', dateObjectif: '2027-09-05' }).dateObjectif, undefined);
});

test('trois créneaux : la semaine de course garde trois sorties, compétition comprise (35 combinaisons)', () => {
  let n = 0;
  for (let a = 0; a < 7; a++) for (let b = a + 1; b < 7; b++) for (let c = b + 1; c < 7; c++) {
    for (const objectif of ['10k', '5k']) {
      const p = genererPlan({ objectif, niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 60, jours: [a, b, c], debut: '2026-12-01', dateObjectif: '2027-03-14' });
      for (const sem of p.semaines) assert.ok(sem.seances.length <= 3, `${objectif} jours ${a},${b},${c} semaine ${sem.numero} : ${sem.seances.length} sorties`);
      const derniere = p.semaines.at(-1);
      assert.equal(derniere.seances.filter((s) => s.type === 'competition').length, 1);
      n++;
    }
  }
  assert.equal(n, 70);
});

test('une sortie non rattachée le jour de la course laisse la compétition à confirmer', () => {
  const p = genererPlan({ ...q5k, duree: 'auto', dateObjectif: '2027-03-14' });
  const course = toutesSeances(p).find((s) => s.type === 'competition');
  const footing = { id: 'a1', sport: 'course', jour: '2027-03-14', seanceId: null };
  assert.equal(statutSeance(course, [footing], '2027-03-15').statut, 'a_confirmer');
  assert.equal(statutSeance(course, [], '2027-03-15').statut, 'a_confirmer');
  assert.equal(statutSeance(course, [], '2027-03-10').statut, 'prevue');
  // Rattachement explicite → réalisée ; résultats distincts.
  assert.equal(statutSeance(course, [{ ...footing, seanceId: course.id }], '2027-03-15').statut, 'realisee');
  const r = enregistrerResultat(p, course.id, { statut: 'non_partant' }, '2027-03-15');
  assert.equal(statutSeance(toutesSeances(r.plan).find((s) => s.id === course.id), [footing], '2027-03-15').statut, 'non_partant');
  const off = enregistrerResultat(p, course.id, { statut: 'terminee', source: 'officiel', tempsS: 27 * 60 + 40 }, '2027-03-15');
  const c = toutesSeances(off.plan).find((s) => s.id === course.id);
  assert.deepEqual([statutSeance(c, [], '2027-03-15').statut, c.resultat.source], ['realisee', 'officiel']);
  assert.throws(() => enregistrerResultat(p, course.id, { statut: 'terminee', source: 'gps' }, '2027-03-15'), /Rattache/);
  assert.throws(() => enregistrerResultat(p, course.id, { statut: 'terminee', source: 'officiel', tempsS: 27 * 60 }, '2027-03-10'), /après la course/);
});

/** Plan 5 km, aujourd'hui = lundi de S13 (fin du 3e mois), course test 10 km le dimanche de S21. */
function scenario() {
  const p = genererPlan(q5k);
  const auj = p.semaines[12].debut;
  const date = ajouterJours(p.semaines[20].debut, 6);
  return { p, auj, date };
}

test('scénario du cahier : un 10 km dans deux mois, plan 5 km conservé', () => {
  const { p, auj, date } = scenario();
  assert.equal(jourSemaine(date), 6);
  const a = preparerAjoutCourse(p, dix(date), ctxDe(auj));
  assert.equal(a.conflits.length, 0);
  assert.ok(a.preavis.complet);
  const sem = a.plan.semaines[20];
  // Trois créneaux : mardi rappel léger, jeudi footing court, dimanche course.
  const parJour = Object.fromEntries(sem.seances.map((s) => [jourSemaine(s.date), s]));
  assert.equal(sem.seances.length, 3);
  assert.equal(parJour[1].cle, 'rappel-leger');
  assert.equal(parJour[3].type, 'facile');
  assert.equal(parJour[6].type, 'competition');
  // La compétition ne compte pas dans les minutes d'entraînement ; sa durée estimée est à part.
  const s21 = a.semaines.find((x) => x.numero === 21);
  assert.equal(s21.apres.sorties, 3);
  assert.equal(s21.apres.courseMin, 60);
  // Le 5 km principal reste l'objectif de fin de plan.
  const principal = toutesSeances(a.plan).filter((s) => s.objectifPrincipal);
  assert.equal(principal.length, 1);
  assert.equal(principal[0].params.distanceM, 5000);
  // Séance d'intensité remplacée → « à réévaluer ».
  assert.ok(a.retirees.length >= 1 && a.retirees.every((r) => r.statut === 'a_reevaluer'));
  // Le plan reçu n'est pas modifié (aperçu sans effet).
  assert.equal(toutesSeances(p).some((s) => s.type === 'competition' && s.date === date), false);
});

test('J−14 : fenêtre complète ; J−13 : préavis court, seuls les jours restants changent', () => {
  const { p, date } = scenario();
  const j14 = preparerAjoutCourse(p, dix(date), ctxDe(ajouterJours(date, -14)));
  assert.equal(j14.preavis.complet, true);
  assert.ok(j14.changements.some((c) => joursEntre(c.date, date) === 14 || joursEntre(c.date, date) >= 8));
  const auj13 = ajouterJours(date, -13);
  const j13 = preparerAjoutCourse(p, dix(date), ctxDe(auj13));
  assert.equal(j13.preavis.complet, false);
  assert.match(j13.alertes.join(' '), /Préavis inférieur à 14 jours/);
  assert.ok(j13.changements.every((c) => c.date >= auj13), 'aucune date passée modifiée');
  // Les séances passées sont identiques.
  const avant = toutesSeances(p).filter((s) => s.date < auj13).map((s) => JSON.stringify(s));
  assert.deepEqual(toutesSeances(j13.plan).filter((s) => s.date < auj13).map((s) => JSON.stringify(s)), avant);
});

test('séances réalisées préservées, annulation à J−2 recalculée depuis le réalisé', () => {
  const { p, auj, date } = scenario();
  const a = preparerAjoutCourse(p, dix(date), ctxDe(auj));
  const origine = diffPlans(p, a.plan);
  // À J−2, l'athlète a réalisé le rappel du mardi : il reste dans l'historique.
  const j2 = ajouterJours(date, -2);
  const rappel = a.plan.semaines[20].seances.find((s) => s.cle === 'rappel-leger');
  const annul = annulerCourse(a.plan, a.course.id, ctxDe(j2, { realisees: [rappel.id] }), origine);
  const s21 = annul.plan.semaines[20].seances;
  assert.ok(s21.find((s) => s.id === rappel.id && s.cle === 'rappel-leger'), 'séance réalisée conservée');
  assert.equal(s21.some((s) => s.type === 'competition'), false);
  // Le dimanche retrouve sa séance d'origine ; les jours passés gardent la version affûtée.
  const dimanche = s21.find((s) => s.date === date);
  assert.deepEqual(dimanche, toutesSeances(p).find((s) => s.date === date));
  const jeudi = s21.find((s) => jourSemaine(s.date) === 3);
  assert.equal(jeudi.type, 'facile', 'jeudi (J−3, passé) reste le footing court');
  assert.equal(annul.plan.courses.find((c) => c.id === a.course.id).statut, 'annulee');
  // Après la course, rien n'a bougé non plus : les reprises sont annulées.
  const apres = toutesSeances(annul.plan).filter((s) => s.date > date && s.date <= ajouterJours(date, 7));
  assert.deepEqual(apres, toutesSeances(p).filter((s) => s.date > date && s.date <= ajouterJours(date, 7)));
});

test('fuseau de l’épreuve : la date du jour se calcule dans le fuseau de la course', () => {
  const { p, date } = scenario();
  // 4 h UTC le jour J−14 à Toronto correspond encore à la veille (J−15) en heure de l'Est.
  const ms = Date.parse(`${ajouterJours(date, -14)}T03:30:00Z`);
  assert.equal(dateDansFuseau(ms, 'UTC'), ajouterJours(date, -14));
  assert.equal(dateDansFuseau(ms, 'America/Toronto'), ajouterJours(date, -15));
  const toronto = preparerAjoutCourse(p, dix(date), ctxDe(dateDansFuseau(ms, 'America/Toronto')));
  const tokyo = preparerAjoutCourse(p, dix(date, { fuseau: 'Asia/Tokyo' }), ctxDe(dateDansFuseau(ms, 'Asia/Tokyo')));
  assert.equal(toronto.preavis.jours, 15);
  assert.equal(tokyo.preavis.jours, 14);
});

test('conflits : endurance insuffisante, deuxième objectif principal, trop proche de l’objectif', () => {
  const { p, auj, date } = scenario();
  const court = preparerAjoutCourse(p, dix(ajouterJours(auj, 20)), ctxDe(auj, { plusLongueRecenteMin: 25 }));
  const c = court.conflits.find((x) => x.code === 'endurance');
  assert.ok(c && c.options.some((o) => o.id === 'plus_courte'));
  const deux = preparerAjoutCourse(p, dix(date, { type: 'principal' }), ctxDe(auj));
  assert.ok(deux.conflits.some((x) => x.code === 'deux_principaux'));
  const plan = genererPlan({ ...q5k, duree: 'auto', dateObjectif: '2027-09-05' });
  const proche = preparerAjoutCourse(plan, dix('2027-08-22'), ctxDe('2027-06-01'));
  assert.ok(proche.conflits.some((x) => x.code === 'proche_objectif'));
  assert.throws(() => preparerAjoutCourse(p, dix(auj), ctxDe(auj)), /après aujourd’hui/);
});

test('sortie de club : sans affûtage, elle compte dans le quota', () => {
  const { p, auj } = scenario();
  const samedi = ajouterJours(p.semaines[17].debut, 5); // jour sans séance
  const a = preparerAjoutCourse(p, dix(samedi, { type: 'club', nom: 'Sortie du club' }), ctxDe(auj));
  const sem = a.plan.semaines[17];
  assert.equal(sem.seances.length, 3);
  assert.ok(sem.seances.some((s) => s.type === 'competition'));
  assert.ok(a.changements.every((c) => !/J−\d/.test(c.motif)), 'aucun affûtage');
});

test('après la course : bilan, propositions et décisions sur les séances à réévaluer', () => {
  const { p, auj, date } = scenario();
  const a = preparerAjoutCourse(p, dix(date), ctxDe(auj));
  const props = proposerReevaluation(a.plan, a.course.id, { recuperation: 'bonne' }, ajouterJours(date, 1));
  assert.equal(props.length, a.retirees.length);
  const prop = props[0];
  assert.equal(prop.action, 'remplacer');
  assert.ok(prop.date > ajouterJours(date, 5));
  const r = reevaluerSeance(a.plan, prop.retireeId, { action: 'remplacer', cibleId: prop.cibleId }, ajouterJours(date, 1));
  assert.equal(r.plan.retirees.find((x) => x.id === prop.retireeId).statut, 'remplacee');
  assert.equal(toutesSeances(r.plan).filter((s) => s.date === prop.date).length, 1);
  const douleur = proposerReevaluation(a.plan, a.course.id, { recuperation: 'bonne', douleur: true }, ajouterJours(date, 1));
  assert.ok(douleur.every((x) => x.action === 'supprimer'));
  // Replacer sur un créneau libre refusé si la semaine compte déjà trois sorties.
  const libre = ajouterJours(p.semaines[25].debut, 4);
  assert.throws(() => reevaluerSeance(a.plan, prop.retireeId, { action: 'replacer', date: libre }, ajouterJours(date, 1)), /3 sorties/);
  // Annulation ciblée d'une réévaluation : la séance d'origine revient.
  const ann = restaurer(r.plan, diffPlans(a.plan, r.plan), ctxDe(ajouterJours(date, 1)));
  assert.deepEqual(toutesSeances(ann.plan).find((s) => s.date === prop.date), toutesSeances(a.plan).find((s) => s.date === prop.date));
});
