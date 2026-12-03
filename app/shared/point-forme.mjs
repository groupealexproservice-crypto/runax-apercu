// Lot 11 : point de forme avant une séance du plan.
//
// Quatre questions rapides (nuit, énergie, jambes, douleur), auto-déclarées. Une règle simple et
// transparente en tire une suggestion : séance prévue, version courte, repos, ou arrêt en cas de
// douleur. Ce n'est ni un avis du coach ni un avis médical : RUNAX ne pose aucun diagnostic et
// l'athlète décide. Les mêmes règles tournent dans le navigateur et sur le serveur.

import { typeSeance } from './seances.mjs';

export const QUESTIONS_FORME = [
  { id: 'sommeil', libelle: 'Ta nuit', choix: [{ id: 'bien', libelle: 'Bonne', points: 0 }, { id: 'moyen', libelle: 'Moyenne', points: 1 }, { id: 'mal', libelle: 'Courte ou agitée', points: 2 }] },
  { id: 'energie', libelle: 'Ton énergie', choix: [{ id: 'bonne', libelle: 'Bonne', points: 0 }, { id: 'moyenne', libelle: 'Moyenne', points: 1 }, { id: 'basse', libelle: 'Basse', points: 2 }] },
  { id: 'jambes', libelle: 'Tes jambes', choix: [{ id: 'fraiches', libelle: 'Fraîches', points: 0 }, { id: 'raides', libelle: 'Un peu lourdes', points: 1 }, { id: 'lourdes', libelle: 'Lourdes ou courbaturées', points: 2 }] },
  { id: 'douleur', libelle: 'Une douleur ?', choix: [{ id: 'aucune', libelle: 'Aucune', points: 0 }, { id: 'gene', libelle: 'Légère gêne, sans effet sur ma foulée', points: 1 }, { id: 'douleur', libelle: 'Douleur qui change ma foulée ou qui augmente', points: 0 }] },
];

export const MENTION_FORME = 'Suggestion automatique de RUNAX à partir de tes réponses : ce n’est ni un avis de ton coach ni un avis médical. C’est toi qui décides.';
export const MESSAGE_DOULEUR = 'Une douleur qui change ta foulée ou qui augmente est un signal pour ne pas courir aujourd’hui. Si elle persiste ou s’aggrave, demande l’avis d’un professionnel de santé (au Québec : Info-Santé 811 ; urgence : 911). RUNAX ne pose aucun diagnostic.';

const SIGNAUX = { sommeil: { mal: 'nuit courte ou agitée', moyen: 'nuit moyenne' }, energie: { basse: 'énergie basse', moyenne: 'énergie moyenne' }, jambes: { lourdes: 'jambes lourdes', raides: 'jambes un peu lourdes' }, douleur: { gene: 'légère gêne' } };

/** Réponses complètes et connues, ou null. */
export function reponsesValides(r) {
  if (!r || typeof r !== 'object') return null;
  const out = {};
  for (const q of QUESTIONS_FORME) {
    if (!q.choix.some((c) => c.id === r[q.id])) return null;
    out[q.id] = r[q.id];
  }
  return out;
}

/** Score de fatigue de 0 à 7 (la douleur franche est traitée à part). */
export function scoreForme(r) {
  let n = 0;
  for (const q of QUESTIONS_FORME) n += q.choix.find((c) => c.id === r[q.id])?.points || 0;
  return n;
}

/** Séance exigeante : qualité (tempo, intervalles, côtes, piste) ou sortie longue. */
export function seanceExigeante(seance) {
  const t = typeSeance(seance?.type);
  return t?.groupe === 'qualite' || seance?.type === 'longue';
}
const seanceDouce = (seance) => ['mobilite', 'recuperation'].includes(seance?.type);

/**
 * Suggestion pour la séance du jour.
 * action : 'prevue' (garder la séance), 'raccourcir' (version courte), 'repos', 'douleur' (ne pas courir).
 * niveau : 'vert', 'orange', 'rouge' (pour la couleur seulement).
 */
export function suggestionForme(reponses, seance, { effortSuspendu = false } = {}) {
  const r = reponsesValides(reponses);
  if (!r) return null;
  const score = scoreForme(r);
  const raisons = QUESTIONS_FORME.map((q) => SIGNAUX[q.id]?.[r[q.id]]).filter(Boolean);
  const exigeante = seanceExigeante(seance);
  const base = { score, raisons, exigeante };
  if (r.douleur === 'douleur') {
    return { ...base, action: 'douleur', niveau: 'rouge', titre: 'Pas de course aujourd’hui', texte: `${MESSAGE_DOULEUR} Prends du repos à la place de cette séance.` };
  }
  if (effortSuspendu) {
    return { ...base, action: 'repos', niveau: 'rouge', titre: 'Recommandations d’effort suspendues', texte: 'Depuis ton signalement de douleur, RUNAX ne propose plus d’effort : repos ou marche facile. Tu pourras reprendre depuis l’onglet Entraînement quand ça va mieux, après avis d’un professionnel si besoin.' };
  }
  if (seanceDouce(seance)) {
    return { ...base, action: 'prevue', niveau: score >= 3 ? 'orange' : 'vert', titre: 'Séance douce : tu peux la garder', texte: 'Mobilité et récupération aident à récupérer. Reste dans un effort très facile et arrête si quelque chose fait mal.' };
  }
  if (score >= 5) {
    return { ...base, action: 'repos', niveau: 'rouge', titre: 'Repos conseillé aujourd’hui', texte: 'Plusieurs signaux de fatigue en même temps. Une séance manquée ne se rattrape pas : le repos fait partie du plan.' };
  }
  const gene = r.douleur === 'gene';
  if (score >= 3 && (exigeante || score >= 4)) {
    return { ...base, action: 'raccourcir', niveau: 'orange', titre: 'Version courte conseillée', texte: `Même séance, environ un tiers plus courte.${gene ? ' Arrête si la gêne augmente ou change ta foulée.' : ' Si ça va mieux après l’échauffement, garde quand même la version courte.'}` };
  }
  if (gene && exigeante) {
    return { ...base, action: 'raccourcir', niveau: 'orange', titre: 'Version courte conseillée', texte: 'Avec une gêne, mieux vaut réduire le volume d’effort. Arrête si la gêne augmente ou change ta foulée.' };
  }
  if (score >= 2 || gene) {
    return { ...base, action: 'prevue', niveau: 'orange', titre: 'Séance prévue, en restant à l’écoute', texte: `${exigeante ? 'Allonge un peu l’échauffement ; si les premiers efforts sont plus durs que prévu, passe à la version courte.' : 'Reste à l’effort le plus facile de la séance ; tu peux couper si ça ne vient pas.'}${gene ? ' Arrête si la gêne augmente ou change ta foulée.' : ''}` };
  }
  return { ...base, action: 'prevue', niveau: 'vert', titre: 'Feu vert pour la séance prévue', texte: 'Rien ne signale une fatigue particulière : suis la séance et l’effort indiqués.' };
}

export const LIBELLES_ACTION = { prevue: 'Séance prévue', raccourcir: 'Version courte', repos: 'Repos', douleur: 'Pas de course (douleur)' };

/**
 * Résumé des points de forme sur une période (les plus récents d'abord en entrée) :
 * nombre, signaux fréquents, suggestions et choix.
 */
export function resumeFormes(points, { depuis } = {}) {
  const l = (points || []).filter((p) => !depuis || p.jour >= depuis);
  const compte = (f) => l.filter(f).length;
  return {
    n: l.length,
    nuits: compte((p) => p.sommeil === 'mal'),
    energieBasse: compte((p) => p.energie === 'basse'),
    jambesLourdes: compte((p) => p.jambes === 'lourdes'),
    genes: compte((p) => p.douleur === 'gene'),
    douleurs: compte((p) => p.douleur === 'douleur'),
    allege: compte((p) => ['raccourcir', 'repos', 'douleur'].includes(p.action)),
    suivies: compte((p) => p.choix && p.choix === (p.action === 'douleur' ? 'repos' : p.action)),
  };
}

/** Phrase de synthèse, sans jugement, pour Mon suivi et la fiche du coach. */
export function phraseFormes(res, { vous = true } = {}) {
  if (!res.n) return vous ? 'Aucun point de forme sur cette période.' : 'Aucun point de forme partagé sur cette période.';
  const signaux = [
    res.nuits && `${res.nuits} nuit${res.nuits > 1 ? 's' : ''} courte${res.nuits > 1 ? 's' : ''} ou agitée${res.nuits > 1 ? 's' : ''}`,
    res.energieBasse && `énergie basse ${res.energieBasse} fois`,
    res.jambesLourdes && `jambes lourdes ${res.jambesLourdes} fois`,
    res.genes && `gêne légère ${res.genes} fois`,
    res.douleurs && `douleur signalée ${res.douleurs} fois`,
  ].filter(Boolean);
  const debut = `${res.n} point${res.n > 1 ? 's' : ''} de forme`;
  return `${debut}${signaux.length ? ` : ${signaux.join(', ')}` : ', sans signal de fatigue'}. Séance allégée suggérée ${res.allege} fois.`;
}
