// Rapport d'« essai terrain » : mesures objectives d'une vraie sortie sur un vrai téléphone
// (précision et régularité du GPS, coupures, arrière-plan / écran verrouillé, batterie, annonces).
// Aucune coordonnée n'entre dans le rapport : seulement des durées, des précisions et des comptes.
// Un rapport n'a de valeur que s'il vient d'une sortie dehors : un GPS simulé ne vaut pas un essai.

export const VERSION_ESSAI = 'essai-v1';

export function quantile(valeurs, q) {
  const v = valeurs.filter(Number.isFinite).sort((a, b) => a - b);
  if (!v.length) return null;
  const i = (v.length - 1) * q, b = Math.floor(i), h = Math.ceil(i);
  return v[b] + (v[h] - v[b]) * (i - b);
}
const arrondi = (x, n = 1) => (x == null ? null : Math.round(x * 10 ** n) / 10 ** n);

/**
 * entree : { debut, fin, positions: [{ t, acc }], caches: [{ debut, fin }], batterie: { debut, fin } | null,
 *            annonces: { voix, vibrations }, confirmations: { voix, vibrations } (true/false/null),
 *            ecranGarde, appareil, capacites, sport, avecGps }
 */
export function rapportEssai(e) {
  const dureeS = Math.max(0, (e.fin - e.debut) / 1000);
  const pos = (e.positions || []).filter((p) => p.t >= e.debut - 5000 && p.t <= e.fin + 5000).sort((a, b) => a.t - b.t);
  const acc = pos.map((p) => p.acc);
  const intervalles = pos.slice(1).map((p, i) => (p.t - pos[i].t) / 1000);
  // Coupures : plus de 10 s sans position (début et fin de sortie compris).
  const bornes = [e.debut, ...pos.map((p) => p.t), e.fin];
  const coupures = [];
  for (let i = 1; i < bornes.length; i++) {
    const d = (bornes[i] - bornes[i - 1]) / 1000;
    if (d > 10) coupures.push({ aS: arrondi((bornes[i - 1] - e.debut) / 1000, 0), dureeS: arrondi(d, 0), pendantArrierePlan: (e.caches || []).some((c) => c.debut < bornes[i] && (c.fin ?? e.fin) > bornes[i - 1]) });
  }
  const caches = (e.caches || []).map((c) => ({ debut: c.debut, fin: c.fin ?? e.fin }));
  const cacheS = caches.reduce((s, c) => s + Math.max(0, c.fin - c.debut) / 1000, 0);
  // Marge de 2 s : une position arrivée au moment même du verrouillage vient encore du premier plan.
  const posCachees = pos.filter((p) => caches.some((c) => p.t > c.debut + 2000 && p.t <= c.fin)).length;
  const heures = dureeS / 3600;
  const baisse = e.batterie && Number.isFinite(e.batterie.debut) && Number.isFinite(e.batterie.fin) && heures > 0.05 ? (e.batterie.debut - e.batterie.fin) * 100 / heures : null;

  const mesures = {
    dureeS: arrondi(dureeS, 0), nbPositions: pos.length,
    precisionM: { mediane: arrondi(quantile(acc, 0.5)), p90: arrondi(quantile(acc, 0.9)), max: arrondi(quantile(acc, 1)) },
    intervalleS: { median: arrondi(quantile(intervalles, 0.5)), p90: arrondi(quantile(intervalles, 0.9)), max: arrondi(quantile(intervalles, 1)) },
    coupures, arrierePlan: { nb: caches.length, dureeS: arrondi(cacheS, 0), positionsRecues: posCachees, parMinute: cacheS > 0 ? arrondi(posCachees / (cacheS / 60)) : null },
    batterie: e.batterie ? { debutPct: arrondi(e.batterie.debut * 100, 0), finPct: arrondi(e.batterie.fin * 100, 0), baisseParHeurePct: arrondi(baisse) } : null,
    annonces: e.annonces || { voix: 0, vibrations: 0 }, ecranGarde: !!e.ecranGarde,
  };

  const v = [];
  const ajouter = (essai, resultat, detail) => v.push({ essai, resultat, detail });
  if (!e.avecGps) ajouter('GPS', 'non_teste', 'Sortie enregistrée sans GPS.');
  else if (!pos.length) ajouter('GPS', 'echec', 'Aucune position reçue.');
  else {
    const m = mesures.precisionM.mediane;
    ajouter('Précision GPS', m <= 15 ? 'ok' : m <= 30 ? 'a_verifier' : 'echec', `Précision médiane ${m} m (90 % des points sous ${mesures.precisionM.p90} m).`);
    const p = mesures.intervalleS.p90;
    ajouter('Régularité des positions', p == null ? 'a_verifier' : p <= 5 ? 'ok' : p <= 15 ? 'a_verifier' : 'echec', `Une position toutes les ${mesures.intervalleS.median ?? '?'} s en général ; 90 % des écarts sous ${p ?? '?'} s ; ${coupures.length} coupure(s) de plus de 10 s.`);
    if (cacheS < 60) ajouter('Écran verrouillé / arrière-plan', 'non_teste', 'Moins d’une minute écran verrouillé ou application en arrière-plan : refaire l’essai téléphone en poche.');
    else {
      const pm = mesures.arrierePlan.parMinute;
      ajouter('Écran verrouillé / arrière-plan', pm >= 6 ? 'ok' : pm > 0 ? 'a_verifier' : 'echec',
        pm > 0 ? `${posCachees} position(s) pendant ${Math.round(cacheS / 60)} min en arrière-plan (${pm} par minute).` : `Aucune position pendant ${Math.round(cacheS / 60)} min en arrière-plan : le système a suspendu le GPS.`);
    }
  }
  if (baisse == null) ajouter('Batterie', 'non_teste', e.batterie ? 'Sortie trop courte pour mesurer.' : 'Niveau de batterie non exposé par ce navigateur (iPhone notamment) : noter les pourcentages à la main.');
  else ajouter('Batterie', baisse <= 10 ? 'ok' : baisse <= 20 ? 'a_verifier' : 'echec', `Baisse de ${arrondi(baisse)} % par heure.`);
  const conf = e.confirmations || {};
  for (const [cle, essai, nb] of [['voix', 'Annonces vocales', mesures.annonces.voix], ['vibrations', 'Vibrations', mesures.annonces.vibrations]]) {
    if (!nb) ajouter(essai, 'non_teste', 'Aucune annonce déclenchée pendant la sortie (option désactivée ?).');
    else if (conf[cle] == null) ajouter(essai, 'a_verifier', `${nb} déclenchée(s) : confirme si tu les as ${cle === 'voix' ? 'entendues' : 'senties'}.`);
    else ajouter(essai, conf[cle] ? 'ok' : 'echec', `${nb} déclenchée(s), ${conf[cle] ? '' : 'non '}${cle === 'voix' ? 'entendues' : 'senties'} d’après toi.`);
  }
  return { version: VERSION_ESSAI, creeLe: e.fin, sport: e.sport || null, appareil: e.appareil || null, capacites: e.capacites || null, mesures, verdicts: v, confirmations: { voix: conf.voix ?? null, vibrations: conf.vibrations ?? null } };
}
