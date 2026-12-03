// Plafond de coût de l'assistant IA : 1 $ US par mois pour toute l'application (RUNAX_IA_PLAFOND_USD), et un nombre
// maximal de réponses IA par membre et par mois. Le mois suit le fuseau America/Toronto.
//
// Principe : AVANT l'appel, on réserve le coût maximal possible de la requête (entrée estimée prudemment, sortie au
// maximum autorisé, toutes les itérations). Si « dépensé + réservé + ce maximum » dépasse le plafond, l'appel n'a pas
// lieu et le mode règles répond. APRÈS l'appel, la réservation est remplacée par le coût réel (jetons rapportés par
// le fournisseur) ; si l'appel échoue sans rapport d'usage, le maximum réservé est compté (prudence).
// Tarifs : RUNAX_IA_PRIX_ENTREE_USD_MTOK / RUNAX_IA_PRIX_SORTIE_USD_MTOK (dollars US par million de jetons).
// À défaut, des tarifs MAJORANTS par hypothèse sont utilisés (voir config.mjs) : à remplacer par le tarif réel du
// modèle choisi, sans quoi le plafond sera atteint plus tôt que nécessaire (jamais plus tard).

export class ErreurBudgetIA extends Error {
  constructor(code, message) { super(message); this.code = code; }
}

export function moisToronto(ms) {
  const p = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Toronto', year: 'numeric', month: '2-digit' }).formatToParts(new Date(ms));
  return `${p.find((x) => x.type === 'year').value}-${p.find((x) => x.type === 'month').value}`;
}

export function coutUsd(ia, entree, sortie) {
  return (entree * ia.prixEntreeUsdMtok + sortie * ia.prixSortieUsdMtok) / 1e6;
}

/** Coût maximal d'une requête : entrée estimée prudemment (2,5 caractères par jeton), sortie maximale, chaque itération. */
export function coutMaximal(ia, caracteresEntree) {
  const jetons = Math.ceil(caracteresEntree / 2.5);
  let total = 0;
  for (let i = 0; i < ia.maxIterations; i++) total += coutUsd(ia, jetons + i * ia.maxJetonsSortie, ia.maxJetonsSortie);
  return total;
}

export function creerBudgetIA({ base, conf, maintenant }) {
  const ia = conf.ia;
  const arrondi = (x) => Math.round(x * 1e6) / 1e6;
  const ligne = (mois) => { base.run('INSERT OR IGNORE INTO ia_usage (mois) VALUES (?)', mois); return base.get('SELECT * FROM ia_usage WHERE mois = ?', mois); };
  return {
    etat() {
      const mois = moisToronto(maintenant());
      const l = ligne(mois);
      return {
        mois, plafondUsd: ia.plafondUsd, coutUsd: arrondi(l.cout_usd), reserveUsd: arrondi(l.reserve_usd), appels: l.appels, jetonsEntree: l.entree, jetonsSortie: l.sortie,
        maxAppelsParMembre: ia.maxAppelsMembreMois, prixParDefaut: ia.prixParDefaut, // « épuisé » : il ne reste pas de quoi payer même une petite requête.
        epuise: ia.plafondUsd - l.cout_usd - l.reserve_usd < coutMaximal(ia, 6000),
      };
    },
    /** Réserve le coût maximal ; lève ErreurBudgetIA si le plafond mensuel ou la limite du membre est atteint. Atomique (une seule boucle d'événements). */
    reserver(uid, coutMax) {
      const mois = moisToronto(maintenant());
      return base.transaction(() => {
        const l = ligne(mois);
        if (l.cout_usd + l.reserve_usd + coutMax > ia.plafondUsd) throw new ErreurBudgetIA('plafond', 'Le plafond mensuel de l’assistant IA est atteint');
        base.run('INSERT OR IGNORE INTO ia_usage_membre (mois, utilisateur_id) VALUES (?, ?)', mois, uid);
        const m = base.get('SELECT appels FROM ia_usage_membre WHERE mois = ? AND utilisateur_id = ?', mois, uid);
        if (m.appels >= ia.maxAppelsMembreMois) throw new ErreurBudgetIA('membre', 'Limite mensuelle de réponses IA atteinte');
        base.run('UPDATE ia_usage SET reserve_usd = reserve_usd + ? WHERE mois = ?', coutMax, mois);
        base.run('UPDATE ia_usage_membre SET appels = appels + 1 WHERE mois = ? AND utilisateur_id = ?', mois, uid);
        return { mois, coutMax };
      });
    },
    /** Remplace la réservation par le coût réel ; sans usage connu, compte le maximum réservé. */
    regler(ticket, usage) {
      const entree = usage ? usage.entree : 0;
      const sortie = usage ? usage.sortie : 0;
      const reel = usage ? Math.min(coutUsd(ia, entree, sortie), ticket.coutMax * 1.0) : ticket.coutMax;
      base.run('UPDATE ia_usage SET reserve_usd = MAX(0, reserve_usd - ?), cout_usd = cout_usd + ?, appels = appels + 1, entree = entree + ?, sortie = sortie + ? WHERE mois = ?',
        ticket.coutMax, usage ? coutUsd(ia, entree, sortie) : ticket.coutMax, entree, sortie, ticket.mois);
      return reel;
    },
  };
}
