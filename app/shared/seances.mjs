// Types de séance, construction des étapes et moteur de guidage.
// Les contenus sont des propositions de RUNAX : aucune allure cible n'est fixée ici.
// Une cible n'apparaît que si un coach RUNAX l'a validée (voir plan.validation).

export const MENTION_PROPOSITION = 'Proposition RUNAX, non validée par un coach.';

export const GROUPES_SEANCE = [
  { id: 'endurance', libelle: 'Endurance' },
  { id: 'qualite', libelle: 'Travail d’intensité' },
  { id: 'hors-course', libelle: 'Hors course' },
];

export const TYPES_SEANCE = [
  { id: 'facile', libelle: 'Course facile', groupe: 'endurance', intensite: 2, sport: 'course', effort: '3 à 4 sur 10',
    conseil: 'Tu peux parler en phrases complètes. Si tu n’y arrives plus, ralentis.' },
  { id: 'longue', libelle: 'Sortie longue', groupe: 'endurance', intensite: 3, sport: 'course', effort: '3 à 5 sur 10',
    conseil: 'Régulière et facile : l’objectif est la durée, pas la vitesse.' },
  { id: 'tempo', libelle: 'Tempo', groupe: 'qualite', intensite: 4, sport: 'course', effort: '6 à 7 sur 10',
    conseil: 'Soutenu mais contrôlé : tu peux dire quelques mots, pas tenir une conversation.' },
  { id: 'intervalles', libelle: 'Intervalles', groupe: 'qualite', intensite: 5, sport: 'course', effort: '8 sur 10 pendant les efforts',
    conseil: 'Des efforts courts et rapides, entrecoupés de récupérations en trottinant ou en marchant.' },
  { id: 'cotes', libelle: 'Côtes', groupe: 'qualite', intensite: 4, sport: 'course', effort: '7 à 8 sur 10 en montée',
    conseil: 'Monte buste droit, pas courts ; redescends en trottinant.' },
  { id: 'piste', libelle: 'Piste', groupe: 'qualite', intensite: 5, sport: 'piste', effort: '8 à 9 sur 10 pendant les efforts',
    conseil: 'Sur un anneau de 400 m, le GPS est souvent imprécis : appuie sur « Tour » à chaque passage.' },
  { id: 'trail', libelle: 'Trail', groupe: 'endurance', intensite: 3, sport: 'trail', effort: '3 à 6 sur 10 selon le terrain',
    conseil: 'En montée raide, marcher est normal. Fie-toi à la durée plutôt qu’à l’allure.' },
  { id: 'competition', libelle: 'Compétition', groupe: 'qualite', intensite: 5, sport: 'course', effort: 'Course',
    conseil: 'Pars prudemment et garde de l’énergie pour la fin.' },
  { id: 'renforcement', libelle: 'Force', groupe: 'hors-course', intensite: 3, sport: 'renforcement', effort: 'Contrôlé',
    conseil: 'Mouvements lents et maîtrisés. Arrête si une douleur apparaît.' },
  { id: 'mobilite', libelle: 'Mobilité', groupe: 'hors-course', intensite: 1, sport: 'mobilite', effort: 'Doux',
    conseil: 'Amplitude confortable, sans forcer, respiration calme.' },
  { id: 'recuperation', libelle: 'Récupération', groupe: 'hors-course', intensite: 1, sport: 'course', effort: '2 sur 10',
    conseil: 'Très lent, sans aucun effort. Marcher est permis à tout moment.' },
];

const PAR_ID = new Map(TYPES_SEANCE.map((t) => [t.id, t]));
export const typeSeance = (id) => PAR_ID.get(id) || null;

const min = (m) => Math.round(m * 60);
const et = (nature, libelle, mesure, valeur, consigne, extra = {}) => ({ nature, libelle, mesure, valeur, consigne, ...extra });

function repetitions(n, effort, recup) {
  const out = [];
  for (let i = 1; i <= n; i++) {
    out.push({ ...effort, repetition: { n: i, total: n } });
    if (recup && i < n) out.push({ ...recup, repetition: { n: i, total: n } });
  }
  return out;
}

const RENFO = [
  ['Squats', 40], ['Fentes alternées', 40], ['Pont fessier', 40], ['Gainage ventral', 30],
  ['Gainage latéral gauche', 30], ['Gainage latéral droit', 30], ['Montées sur la pointe des pieds', 40],
];
const MOBILITE = [
  ['Cercles de hanches', 45], ['Fente basse, côté gauche', 45], ['Fente basse, côté droit', 45],
  ['Ischio-jambiers, jambe tendue', 45], ['Mollets contre un mur', 45], ['Rotations du haut du dos', 45], ['Cercles de chevilles', 45],
];

/** Paramètres par défaut de chaque type (modifiables avant de démarrer). */
export const PARAMETRES_DEFAUT = {
  facile: { dureeMin: 30 }, longue: { dureeMin: 60 }, tempo: { dureeMin: 20 }, trail: { dureeMin: 60 }, recuperation: { dureeMin: 20 },
  intervalles: { repetitions: 6, effortS: 120, recupS: 90 }, cotes: { repetitions: 8, effortS: 45, recupS: 90 },
  piste: { repetitions: 8, effortM: 400, recupS: 90 }, competition: { distanceM: 5000 },
  renforcement: { tours: 2 }, mobilite: {},
};

/** Étapes d'une séance. Chaque étape se mesure en durée (s) ou en distance (m). */
export function construireEtapes(typeId, params = {}) {
  const p = { ...PARAMETRES_DEFAUT[typeId], ...params };
  const ech = (m = 10) => et('echauffement', 'Échauffement', 'duree', min(m), 'Trottine très facilement.');
  const ret = (m = 10) => et('retour', 'Retour au calme', 'duree', min(m), 'Ralentis progressivement.');
  switch (typeId) {
    case 'facile': return [et('course', 'Course facile', 'duree', min(p.dureeMin), 'Allure de conversation.')];
    case 'longue': return [et('course', 'Sortie longue', 'duree', min(p.dureeMin), 'Régulière, sans accélérer.')];
    case 'trail': return [et('course', 'Trail', 'duree', min(p.dureeMin), 'Effort régulier, marche en montée raide.')];
    case 'recuperation': return [et('course', 'Footing de récupération', 'duree', min(p.dureeMin), 'Très lent, sans effort.')];
    case 'tempo': return [ech(), et('effort', 'Tempo', 'duree', min(p.dureeMin), 'Soutenu et régulier.'), ret()];
    case 'intervalles': return [ech(15), ...repetitions(p.repetitions,
      et('effort', 'Effort', 'duree', p.effortS, 'Rapide mais contrôlé.'),
      et('recuperation', 'Récupération', 'duree', p.recupS, 'Trottine ou marche.')), ret()];
    case 'cotes': return [ech(15), ...repetitions(p.repetitions,
      et('effort', 'Montée', 'duree', p.effortS, 'Pas courts, bras actifs.'),
      et('recuperation', 'Descente et récupération', 'duree', p.recupS, 'Redescends en trottinant.')), ret()];
    case 'piste': return [ech(15), ...repetitions(p.repetitions,
      et('effort', 'Répétition', 'distance', p.effortM, 'Appuie sur « Tour » à l’arrivée.'),
      et('recuperation', 'Récupération', 'duree', p.recupS, 'Marche ou trottine.')), ret()];
    case 'competition': return [et('course', 'Course', 'distance', p.distanceM, 'Pars prudemment.')];
    case 'renforcement': {
      const out = [];
      for (let t = 1; t <= p.tours; t++) {
        RENFO.forEach(([nom, s], i) => {
          out.push(et('exercice', nom, 'duree', s, `Tour ${t} sur ${p.tours}`));
          if (i < RENFO.length - 1) out.push(et('recuperation', 'Repos', 'duree', 20, 'Respire.'));
        });
        if (t < p.tours) out.push(et('recuperation', 'Repos entre les tours', 'duree', 60, 'Bois un peu d’eau.'));
      }
      return out;
    }
    case 'mobilite': return MOBILITE.map(([nom, s]) => et('exercice', nom, 'duree', s, 'Sans forcer.'));
    default: return [];
  }
}

/** Durée totale des étapes mesurées en temps (s) et distance totale des étapes en distance (m). */
export function totalEtapes(etapes) {
  let s = 0, m = 0;
  for (const e of etapes) (e.mesure === 'duree' ? (s += e.valeur) : (m += e.valeur));
  return { dureeS: s, distanceM: m };
}

// --- Guidage --------------------------------------------------------------

export function creerGuidage(etapes) {
  return { etapes, index: 0, debutMs: 0, debutM: 0, termine: etapes.length === 0 };
}

function fini(e, g, dureeMs, distanceM) {
  if (e.mesure === 'duree') return (dureeMs - g.debutMs) / 1000 >= e.valeur;
  return distanceM != null && distanceM - g.debutM >= e.valeur;
}

/** Fait avancer le guidage. Renvoie les changements d'étape survenus. */
export function avancerGuidage(g, dureeMs, distanceM) {
  const evts = [];
  while (!g.termine && fini(g.etapes[g.index], g, dureeMs, distanceM)) {
    const e = g.etapes[g.index];
    g.debutMs += e.mesure === 'duree' ? e.valeur * 1000 : dureeMs - g.debutMs;
    g.debutM = distanceM ?? g.debutM;
    g.index++;
    if (g.index >= g.etapes.length) { g.termine = true; evts.push({ type: 'fin' }); }
    else evts.push({ type: 'etape', index: g.index, etape: g.etapes[g.index] });
  }
  return evts;
}

export function passerEtape(g, dureeMs, distanceM) {
  if (g.termine) return [];
  g.index++;
  g.debutMs = dureeMs;
  g.debutM = distanceM ?? g.debutM;
  if (g.index >= g.etapes.length) { g.termine = true; return [{ type: 'fin' }]; }
  return [{ type: 'etape', index: g.index, etape: g.etapes[g.index] }];
}

export function etatGuidage(g, dureeMs, distanceM) {
  if (g.termine) return { termine: true, total: g.etapes.length };
  const e = g.etapes[g.index];
  const tempsEtapeMs = dureeMs - g.debutMs;
  const distanceEtapeM = distanceM == null ? null : distanceM - g.debutM;
  let reste = null, fait = 0;
  if (e.mesure === 'duree') { reste = Math.max(0, e.valeur - tempsEtapeMs / 1000); fait = 1 - reste / e.valeur; }
  else if (distanceEtapeM != null) { reste = Math.max(0, e.valeur - distanceEtapeM); fait = 1 - reste / e.valeur; }
  return {
    termine: false, index: g.index, total: g.etapes.length, etape: e, suivante: g.etapes[g.index + 1] || null,
    reste, fait: Math.max(0, Math.min(1, fait)), tempsEtapeMs, distanceEtapeM,
  };
}

function dureeParlee(s) {
  const m = Math.floor(s / 60), r = Math.round(s % 60);
  if (!m) return `${r} secondes`;
  return `${m} minute${m > 1 ? 's' : ''}${r ? ` ${r}` : ''}`;
}

/** Phrase lue à voix haute au début d'une étape. */
export function phraseEtape(e) {
  const mesure = e.mesure === 'duree' ? dureeParlee(e.valeur) : `${Math.round(e.valeur)} mètres`;
  const rep = e.repetition && e.nature === 'effort' ? ` ${e.repetition.n} sur ${e.repetition.total}` : '';
  return `${e.libelle}${rep} : ${mesure}. ${e.consigne || ''}`.trim();
}
