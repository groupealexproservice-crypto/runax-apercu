// Recalcul automatique des semaines à venir, une fois par semaine, à partir de ce qui a
// réellement été fait. Le moteur ne fait que maintenir, alléger ou suspendre l'intensité :
// il n'ajoute jamais de séance pour compenser, et ne touche ni au passé, ni aux courses,
// ni à la semaine en cours.

import { joursEntre, ajouterJours } from './dates.mjs';
import { construireEtapes, typeSeance } from './seances.mjs';
import { statutSeance, dureeEstimeeS } from './plan.mjs';
import { signauxRessenti } from './sur-mesure.mjs';

const QUALITE = new Set(['tempo', 'intervalles', 'cotes', 'piste']);
const arrondi5 = (m) => Math.max(5, Math.round(m / 5) * 5);
const etiquette = (s) => s.libelle || typeSeance(s.type)?.libelle || s.type;

/** Indice (0…) de la semaine du plan qui contient la date. */
export function indiceSemaine(plan, date) {
  return Math.floor(joursEntre(plan.debut, date) / 7);
}

/** Assiduité des semaines passées : séances prévues, réalisées, plus longue sortie faite. */
export function bilanSemaines(plan, activites, aujourdhui, nb = 2) {
  const c = indiceSemaine(plan, aujourdhui);
  const semaines = plan.semaines.slice(Math.max(0, c - nb), Math.max(0, c));
  let prevues = 0, faites = 0, longuePrevue = 0, longueFaite = 0;
  for (const sem of semaines) {
    for (const s of sem.seances) {
      if (s.type === 'competition' || s.date >= aujourdhui) continue;
      prevues++;
      const st = statutSeance(s, activites, aujourdhui);
      if (st.statut === 'realisee') {
        faites++;
        if (s.type === 'longue') longueFaite = Math.max(longueFaite, s.dureeMin || 0);
      }
      if (s.type === 'longue') longuePrevue = Math.max(longuePrevue, s.dureeMin || 0);
    }
  }
  return { semaines: semaines.length, prevues, faites, assiduite: prevues ? faites / prevues : null, longuePrevue, longueFaite };
}

function reduire(s, f, sansIntensite) {
  if (sansIntensite && QUALITE.has(s.type)) {
    const dureeMin = Math.min(30, Math.max(15, arrondi5((s.dureeMin || 30) * f)));
    const etapes = construireEtapes('facile', { dureeMin });
    return { ...s, type: 'facile', params: { dureeMin }, etapes, dureeEstimeeS: dureeMin * 60, dureeMin, libelle: 'Footing facile (recalcul)', cle: null, zone: 'facile', variante: null };
  }
  const p = { ...s.params };
  if (p.dureeMin && !p.blocs) p.dureeMin = Math.max(15, arrondi5(p.dureeMin * f));
  if (p.finMin) p.finMin = Math.max(5, arrondi5(p.finMin * f));
  if (p.repetitions > 2) p.repetitions = Math.max(2, Math.round(p.repetitions * f));
  const etapes = construireEtapes(s.type, p);
  const d = s.etapes.some((e) => e.libelle === 'Marche') ? s.dureeEstimeeS : dureeEstimeeS(etapes, s.allureCalculSecKm || 375);
  const n = s.etapes.some((e) => e.libelle === 'Marche') ? s : { ...s, params: p, etapes, dureeEstimeeS: d, dureeMin: Math.round(d / 60) };
  if (n.libelle && p.repetitions !== s.params.repetitions) n.libelle = n.libelle.replace(/^\d+ ×/, `${p.repetitions} ×`);
  return n;
}

/**
 * Recalcule les semaines à venir. ctx : { aujourdhui, activites, effortSuspendu }.
 * Renvoie null si rien à faire cette semaine, sinon { plan, decision, motif, bilan, changements }.
 */
export function recalculerFutur(plan, ctx) {
  const c = indiceSemaine(plan, ctx.aujourdhui);
  if (c < 1 || c >= plan.semaines.length - 1) return null;
  const bilan = bilanSemaines(plan, ctx.activites, ctx.aujourdhui);
  if (bilan.prevues === 0) return null;
  let decision = null, facteur = 1, sansIntensite = false, nbSemaines = 0;
  if (ctx.effortSuspendu) { decision = 'suspension'; facteur = 0.5; sansIntensite = true; nbSemaines = 1; }
  else if (bilan.assiduite < 0.5) { decision = 'consolidation'; facteur = 0.85; nbSemaines = 2; }
  else if (bilan.assiduite < 0.8 || (bilan.longuePrevue && bilan.longueFaite === 0)) { decision = 'maintien'; facteur = 0.92; nbSemaines = 1; }
  // Effort ressenti (auto-évaluation) : des séances nettement plus dures que visé, ou une charge
  // en forte hausse, mettent la progression en pause une semaine. Jamais de hausse automatique.
  const signaux = signauxRessenti(plan, ctx.activites, ctx.aujourdhui);
  if (!decision && (signaux.tropDur || signaux.chargeForte)) { decision = 'maintien'; facteur = 0.92; nbSemaines = 1; }
  if (!decision) decision = 'progression';
  const pct = Math.round(bilan.assiduite * 100);
  const ressenti = signaux.tropDur
    ? `${signaux.plusDur} séance(s) sur ${signaux.notees} notée(s) ressentie(s) nettement plus dure(s) que visé ces deux dernières semaines`
    : signaux.chargeForte ? `charge des 7 derniers jours nettement au-dessus de ta moyenne de 4 semaines (+${Math.round((signaux.ratio - 1) * 100)} %)` : null;
  const assidu = !(bilan.assiduite < 0.8 || (bilan.longuePrevue && bilan.longueFaite === 0));
  const motif = {
    suspension: 'Douleur ou malaise signalé : semaine suivante sans intensité et allégée de moitié.',
    consolidation: `${bilan.faites} séance(s) faite(s) sur ${bilan.prevues} ces deux dernières semaines (${pct} %) : on consolide, sans progresser, pendant deux semaines.`,
    maintien: assidu && ressenti
      ? `${bilan.faites} séance(s) faite(s) sur ${bilan.prevues} (${pct} %), mais ${ressenti} : volume maintenu la semaine prochaine, sans progression.`
      : `${bilan.faites} séance(s) faite(s) sur ${bilan.prevues} (${pct} %)${bilan.longuePrevue && !bilan.longueFaite ? ', sortie longue manquée' : ''}${ressenti ? ` ; ${ressenti}` : ''} : volume maintenu la semaine prochaine.`,
    progression: `${bilan.faites} séance(s) faite(s) sur ${bilan.prevues} (${pct} %) : le plan continue comme prévu.`,
  }[decision];
  const copie = structuredClone(plan);
  const changements = [];
  const debutCible = ajouterJours(plan.debut, (c + 1) * 7);
  for (let k = c + 1; k <= Math.min(copie.semaines.length - 1, c + nbSemaines); k++) {
    const sem = copie.semaines[k];
    sem.seances = sem.seances.map((s) => {
      if (s.type === 'competition' || s.date < debutCible || s.retiree) return s;
      // Les 14 jours avant une course gardent leur affûtage.
      const course = copie.semaines.flatMap((w) => w.seances).find((x) => x.type === 'competition' && joursEntre(s.date, x.date) >= 0 && joursEntre(s.date, x.date) <= 14);
      if (course) return s;
      const n = reduire(s, facteur, sansIntensite);
      if (n.dureeMin !== s.dureeMin || n.type !== s.type) {
        changements.push({ seanceId: s.id, date: s.date, avant: `${etiquette(s)} · ${s.dureeMin} min`, apres: `${etiquette(n)} · ${n.dureeMin} min`, motif: `Recalcul : ${decision}` });
      }
      return n;
    });
    sem.volumeMin = sem.seances.reduce((t, x) => t + (x.type === 'competition' ? 0 : x.dureeMin || 0), 0);
    if (changements.some((x) => joursEntre(sem.debut, x.date) >= 0 && joursEntre(sem.debut, x.date) < 7)) sem.recalcul = { decision, le: ctx.aujourdhui, motif };
  }
  copie.recalcul = { semaine: c, le: ctx.aujourdhui, decision, motif, assiduite: bilan.assiduite, ressenti: signaux.notees ? { notees: signaux.notees, plusDur: signaux.plusDur } : null };
  return { plan: copie, decision, motif, bilan, signaux, changements };
}
