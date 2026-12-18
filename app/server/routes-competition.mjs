// Compétition en direct : dossards, points de contrôle, passages importés du chronométreur partenaire,
// classement provisoire puis officiel, demandes de correction, résultat proposé à l'athlète.
// Aucune position GPS : seuls les temps du chronométreur font foi, et la source est toujours affichée.
// Le jeton du partenaire est fourni par variable d'environnement (RUNAX_CHRONO_JETON), jamais en base.

import { createHash, timingSafeEqual } from 'node:crypto';
import { erreur, lireJson } from './http.mjs';

export const STATUTS_COMPETITION = ['preparation', 'en_cours', 'provisoire', 'officiel'];
export const STATUTS_DOSSARD = ['inscrit', 'en_course', 'arrive', 'dns', 'dnf', 'dsq'];
const LIBELLES_DOSSARD = { inscrit: 'Inscrit', en_course: 'En course', arrive: 'Arrivé', dns: 'Non-partant', dnf: 'Abandon', dsq: 'Disqualifié' };
const MAX_TEMPS_MS = 48 * 3600e3;
const numeroValide = (n) => /^[A-Za-z0-9-]{1,10}$/.test(String(n ?? ''));
const idValide = (n) => /^[A-Za-z0-9_.:-]{1,64}$/.test(String(n ?? ''));

/** Classement : le point le plus avancé d'abord, puis le temps à ce point. Hors course (dns/dnf/dsq) à part. */
export function classer(points, dossards, passages) {
  const ordre = new Map(points.map((p) => [p.id, p.ordre]));
  const arrivee = points.reduce((m, p) => (p.ordre > (m?.ordre ?? -1) ? p : m), null);
  const parDossard = new Map();
  for (const p of passages) {
    const o = ordre.get(p.point_id);
    if (o === undefined) continue;
    const cur = parDossard.get(p.numero);
    if (!cur || o > cur.ordre || (o === cur.ordre && p.temps_ms < cur.temps_ms)) parDossard.set(p.numero, { ordre: o, temps_ms: p.temps_ms, point_id: p.point_id });
  }
  const lignes = dossards.map((d) => {
    const der = parDossard.get(d.numero) || null;
    const statut = ['dns', 'dnf', 'dsq'].includes(d.statut) ? d.statut : der ? (arrivee && der.point_id === arrivee.id ? 'arrive' : 'en_course') : 'inscrit';
    return { numero: d.numero, utilisateurId: d.utilisateur_id, public: !!d.public, statut, dernier: der };
  });
  const enCourse = lignes.filter((l) => l.dernier && !['dns', 'dnf', 'dsq'].includes(l.statut))
    .sort((a, b) => b.dernier.ordre - a.dernier.ordre || a.dernier.temps_ms - b.dernier.temps_ms);
  const tete = new Map();
  enCourse.forEach((l, i) => {
    if (!tete.has(l.dernier.point_id)) tete.set(l.dernier.point_id, l.dernier.temps_ms);
    l.rang = i + 1;
    l.ecartMs = l.dernier.temps_ms - tete.get(l.dernier.point_id);
  });
  return { classes: enCourse, autres: lignes.filter((l) => !enCourse.includes(l)), arrivee };
}

export function routesCompetition(r, h) {
  const { base, conf } = h;
  const comp = (id) => {
    const c = base.get('SELECT * FROM competitions WHERE id = ?', id);
    if (!c) throw erreur(404, 'introuvable', 'Compétition introuvable.');
    return c;
  };
  const pointsDe = (cid) => base.all('SELECT * FROM points_controle WHERE competition_id = ? ORDER BY ordre', cid);
  const statutsMaj = (cid) => {
    // Le statut d'un dossard suit ses passages, sauf décision du chronométreur (dns, dnf, dsq).
    const c = comp(cid);
    const { classes } = classer(pointsDe(cid), base.all('SELECT * FROM dossards WHERE competition_id = ?', cid), base.all('SELECT * FROM passages WHERE competition_id = ?', cid));
    for (const l of classes) base.run("UPDATE dossards SET statut = ? WHERE competition_id = ? AND numero = ? AND statut NOT IN ('dns', 'dnf', 'dsq')", l.statut, c.id, l.numero);
  };

  function vuePublique(c, moiId) {
    const points = pointsDe(c.id);
    const dossards = base.all('SELECT * FROM dossards WHERE competition_id = ?', c.id);
    const { classes, autres, arrivee } = classer(points, dossards, base.all('SELECT * FROM passages WHERE competition_id = ?', c.id));
    const e = base.get('SELECT titre, debut, lieu FROM evenements WHERE id = ?', c.evenement_id);
    // Nom affiché seulement si l'athlète a choisi d'apparaître ; sinon le seul numéro de dossard.
    const nom = (l) => (l.utilisateurId && (l.public || l.utilisateurId === moiId) ? h.auteur(l.utilisateurId).nom : null);
    const ligne = (l) => ({ rang: l.rang ?? null, dossard: l.numero, nom: nom(l), moi: !!moiId && l.utilisateurId === moiId, statut: l.statut, libelleStatut: LIBELLES_DOSSARD[l.statut],
      point: l.dernier ? points.find((p) => p.id === l.dernier.point_id)?.nom : null, tempsMs: l.dernier?.temps_ms ?? null, ecartMs: l.ecartMs ?? null });
    return {
      id: c.id, evenementId: c.evenement_id, titre: e?.titre || 'Compétition', lieu: e?.lieu || null, departLe: c.depart_le, distanceM: c.distance_m,
      statut: c.statut, chronometreur: c.chronometreur, majLe: c.maj_le, officielLe: c.officiel_le, corrigeLe: c.corrige_le,
      source: c.statut === 'officiel' ? `Résultats officiels · ${c.chronometreur}` : `Temps provisoires du chronométreur ${c.chronometreur}, susceptibles de changer`,
      points: points.map((p) => ({ id: p.id, nom: p.nom, distanceM: p.distance_m, arrivee: p.id === arrivee?.id })),
      classement: classes.map(ligne), horsClassement: autres.filter((l) => ['dns', 'dnf', 'dsq'].includes(l.statut)).map(ligne),
      partants: dossards.length,
    };
  }

  // --- Organisation (équipe BENEX ATHLETIC) ----------------------------------------------------------
  r.post('/api/evenements/:id/competition', async (ctx) => {
    h.exigerRole(ctx, 'admin');
    const e = base.get('SELECT * FROM evenements WHERE id = ?', ctx.params.id);
    if (!e) throw erreur(404, 'introuvable', 'Événement introuvable.');
    const b = await lireJson(ctx.req);
    const distanceM = Math.round(Number(b.distanceM));
    if (!(distanceM >= 100 && distanceM <= 400000)) throw erreur(400, 'champs_invalides', 'Distance invalide.');
    const chronometreur = String(b.chronometreur || '').trim().slice(0, 80);
    if (chronometreur.length < 2) throw erreur(400, 'champs_invalides', 'Indique le chronométreur partenaire : sa source s’affiche avec chaque temps.');
    const points = Array.isArray(b.points) ? b.points : [];
    if (points.length < 1 || points.length > 30) throw erreur(400, 'champs_invalides', 'Ajoute au moins le point d’arrivée.');
    const vus = new Set();
    for (const p of points) {
      if (!idValide(p.id) || vus.has(p.id)) throw erreur(400, 'champs_invalides', 'Identifiant de point invalide ou en double.');
      vus.add(p.id);
      if (!String(p.nom || '').trim()) throw erreur(400, 'champs_invalides', 'Chaque point a un nom.');
    }
    const ex = base.get('SELECT * FROM competitions WHERE evenement_id = ?', e.id);
    if (ex && ex.statut !== 'preparation') throw erreur(409, 'deja_lancee', 'La compétition a commencé : le parcours ne change plus.');
    const id = ex?.id || h.id();
    const departLe = Number(b.departLe) || e.debut;
    if (ex) base.run('UPDATE competitions SET distance_m = ?, depart_le = ?, chronometreur = ?, maj_le = ? WHERE id = ?', distanceM, departLe, chronometreur, h.maintenant(), id);
    else base.run("INSERT INTO competitions (id, evenement_id, distance_m, depart_le, chronometreur, statut, maj_le) VALUES (?, ?, ?, ?, ?, 'preparation', ?)", id, e.id, distanceM, departLe, chronometreur, h.maintenant());
    base.run('DELETE FROM points_controle WHERE competition_id = ?', id);
    points.forEach((p, i) => base.run('INSERT INTO points_controle (competition_id, id, nom, distance_m, ordre) VALUES (?, ?, ?, ?, ?)', id, String(p.id), String(p.nom).trim().slice(0, 60), Math.round(Number(p.distanceM)) || null, i));
    ctx.statut = ex ? 200 : 201;
    return { ok: true, id };
  });

  r.post('/api/competitions/:id/dossards', async (ctx) => {
    h.exigerRole(ctx, 'admin');
    const c = comp(ctx.params.id);
    const b = await lireJson(ctx.req);
    const liste = Array.isArray(b.dossards) ? b.dossards : [b];
    const refus = [];
    let ok = 0;
    for (const d of liste) {
      if (!numeroValide(d.numero)) { refus.push({ numero: d.numero, raison: 'Numéro invalide.' }); continue; }
      // Un dossard se relie à un compte BENEX ATHLETIC inscrit à l'événement ; jamais de participant inventé.
      const u = base.get('SELECT id FROM utilisateurs WHERE lower(courriel) = lower(?)', String(d.courriel || ''));
      if (!u || !base.get("SELECT 1 FROM inscriptions WHERE evenement_id = ? AND utilisateur_id = ? AND statut = 'inscrit'", c.evenement_id, u.id)) { refus.push({ numero: d.numero, raison: 'Compte non inscrit à cet événement.' }); continue; }
      base.run('DELETE FROM dossards WHERE competition_id = ? AND utilisateur_id = ? AND numero <> ?', c.id, u.id, String(d.numero));
      base.run(`INSERT INTO dossards (competition_id, numero, utilisateur_id, statut, public) VALUES (?, ?, ?, 'inscrit', 0)
        ON CONFLICT (competition_id, numero) DO UPDATE SET utilisateur_id = excluded.utilisateur_id`, c.id, String(d.numero), u.id);
      h.notifier(u.id, 'evenement', `Ton dossard : n° ${d.numero}.`, `#/competition/${c.id}`);
      ok++;
    }
    return { ok, refus };
  });

  r.post('/api/competitions/:id/statut', async (ctx) => {
    h.exigerRole(ctx, 'admin');
    const c = comp(ctx.params.id);
    const { statut } = await lireJson(ctx.req);
    const i = STATUTS_COMPETITION.indexOf(statut);
    if (i < 0) throw erreur(400, 'champs_invalides', 'Statut inconnu.');
    if (i !== STATUTS_COMPETITION.indexOf(c.statut) + 1) throw erreur(409, 'ordre', 'Étapes : préparation → en cours → provisoire → officiel.');
    base.run(`UPDATE competitions SET statut = ?, maj_le = ?${statut === 'officiel' ? ', officiel_le = ?' : ''} WHERE id = ?`, statut, h.maintenant(), ...(statut === 'officiel' ? [h.maintenant()] : []), c.id);
    if (statut === 'officiel' || statut === 'provisoire') {
      for (const d of base.all('SELECT utilisateur_id FROM dossards WHERE competition_id = ? AND utilisateur_id IS NOT NULL', c.id)) {
        h.notifier(d.utilisateur_id, 'evenement', statut === 'officiel' ? 'Résultat officiel disponible : confirme-le dans ton plan.' : 'Classement provisoire publié. Une erreur ? Demande une correction.', `#/competition/${c.id}`);
      }
    }
    return { ok: true, statut };
  });

  r.get('/api/competitions/:id/corrections', (ctx) => {
    h.exigerRole(ctx, 'admin');
    const c = comp(ctx.params.id);
    return base.all('SELECT * FROM corrections WHERE competition_id = ? ORDER BY cree_le DESC', c.id).map((x) => ({ id: x.id, dossard: x.numero, athlete: h.auteur(x.utilisateur_id), motif: x.motif, statut: x.statut, reponse: x.reponse, creeLe: x.cree_le }));
  });
  r.post('/api/corrections/:id', async (ctx) => {
    const admin = h.exigerRole(ctx, 'admin');
    const x = base.get('SELECT * FROM corrections WHERE id = ?', ctx.params.id);
    if (!x) throw erreur(404, 'introuvable', 'Demande introuvable.');
    const b = await lireJson(ctx.req);
    if (!['acceptee', 'refusee'].includes(b.decision)) throw erreur(400, 'champs_invalides', 'Décision : acceptée ou refusée.');
    const reponse = String(b.reponse || '').trim().slice(0, 500);
    base.run('UPDATE corrections SET statut = ?, reponse = ?, traite_par = ?, traite_le = ? WHERE id = ?', b.decision, reponse || null, admin.id, h.maintenant(), x.id);
    h.notifier(x.utilisateur_id, 'evenement', b.decision === 'acceptee' ? 'Ta demande de correction est acceptée : le chronométreur corrige le temps.' : 'Ta demande de correction est refusée.', `#/competition/${x.competition_id}`);
    return { ok: true };
  });

  // --- Partenaire chronométreur : import des passages ----------------------------------------
  r.post('/api/partenaires/chrono/:id/passages', async (ctx) => {
    const attendu = conf.chrono.jeton;
    if (!attendu) throw erreur(503, 'non_configure', 'Import chronométreur non configuré.');
    const recu = String(ctx.req.headers.authorization || '').replace(/^Bearer\s+/i, '');
    const a = createHash('sha256').update(recu).digest(), z = createHash('sha256').update(attendu).digest();
    if (!recu || !timingSafeEqual(a, z)) throw erreur(401, 'jeton', 'Jeton partenaire invalide.');
    const c = comp(ctx.params.id);
    const b = await lireJson(ctx.req, 512 * 1024);
    if (c.statut === 'preparation') throw erreur(409, 'pas_lancee', 'La compétition n’est pas lancée.');
    if (c.statut === 'officiel' && !b.correction) throw erreur(409, 'resultats_officiels', 'Résultats officiels publiés : envoie une correction explicite (correction: true).');
    const points = new Set(pointsDe(c.id).map((p) => p.id));
    const bilan = { acceptes: 0, deja: 0, corriges: 0, conflits: [], refuses: [] };
    for (const p of (Array.isArray(b.passages) ? b.passages : []).slice(0, 5000)) {
      const t = Math.round(Number(p.tempsMs));
      if (!idValide(p.id)) { bilan.refuses.push({ id: p.id ?? null, raison: 'Identifiant de passage invalide.' }); continue; }
      if (!numeroValide(p.dossard)) { bilan.refuses.push({ id: p.id, raison: 'Dossard invalide.' }); continue; }
      if (!points.has(String(p.point))) { bilan.refuses.push({ id: p.id, raison: 'Point de contrôle inconnu.' }); continue; }
      if (!(t > 0 && t < MAX_TEMPS_MS)) { bilan.refuses.push({ id: p.id, raison: 'Temps invalide.' }); continue; }
      const ex = base.get('SELECT * FROM passages WHERE competition_id = ? AND id = ?', c.id, String(p.id));
      if (ex) {
        const identique = ex.numero === String(p.dossard) && ex.point_id === String(p.point) && ex.temps_ms === t;
        if (identique) { bilan.deja++; continue; }
        if (!b.correction) { bilan.conflits.push({ id: p.id, raison: 'Même identifiant, données différentes : envoie une correction explicite.' }); continue; }
        base.run('UPDATE passages SET numero = ?, point_id = ?, temps_ms = ?, corrige = 1, recu_le = ? WHERE competition_id = ? AND id = ?', String(p.dossard), String(p.point), t, h.maintenant(), c.id, String(p.id));
        bilan.corriges++;
        continue;
      }
      // Un dossard inconnu de BENEX ATHLETIC est gardé sans nom (le chronométreur fait foi sur la course entière).
      base.run("INSERT OR IGNORE INTO dossards (competition_id, numero, utilisateur_id, statut, public) VALUES (?, ?, NULL, 'inscrit', 0)", c.id, String(p.dossard));
      base.run('INSERT INTO passages (competition_id, id, numero, point_id, temps_ms, corrige, recu_le) VALUES (?, ?, ?, ?, ?, ?, ?)', c.id, String(p.id), String(p.dossard), String(p.point), t, b.correction ? 1 : 0, h.maintenant());
      bilan.acceptes++;
    }
    for (const s of (Array.isArray(b.statuts) ? b.statuts : []).slice(0, 5000)) {
      if (!numeroValide(s.dossard) || !['dns', 'dnf', 'dsq', 'en_course'].includes(s.statut)) { bilan.refuses.push({ dossard: s.dossard ?? null, raison: 'Statut invalide.' }); continue; }
      base.run("INSERT OR IGNORE INTO dossards (competition_id, numero, utilisateur_id, statut, public) VALUES (?, ?, NULL, 'inscrit', 0)", c.id, String(s.dossard));
      base.run('UPDATE dossards SET statut = ? WHERE competition_id = ? AND numero = ?', s.statut, c.id, String(s.dossard));
    }
    statutsMaj(c.id);
    base.run(`UPDATE competitions SET maj_le = ?${c.statut === 'officiel' && (bilan.corriges || bilan.acceptes || (b.statuts || []).length) ? ', corrige_le = ?' : ''} WHERE id = ?`, h.maintenant(), ...(c.statut === 'officiel' && (bilan.corriges || bilan.acceptes || (b.statuts || []).length) ? [h.maintenant()] : []), c.id);
    return bilan;
  });

  // --- Public et athlète ----------------------------------------------------------------------
  r.get('/api/competitions/:id/direct', (ctx) => {
    const c = comp(ctx.params.id);
    // En préparation, seule l'équipe (organisation) voit le parcours.
    if (c.statut === 'preparation' && ctx.utilisateur?.role !== 'admin') throw erreur(404, 'introuvable', 'Le direct n’est pas encore ouvert.');
    ctx.entetes['Cache-Control'] = 'no-store';
    return vuePublique(c, ctx.utilisateur?.id || null);
  });

  r.get('/api/competitions/:id/moi', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = comp(ctx.params.id);
    const d = base.get('SELECT * FROM dossards WHERE competition_id = ? AND utilisateur_id = ?', c.id, u.id);
    if (!d) return { dossard: null };
    const points = pointsDe(c.id);
    const passages = base.all('SELECT * FROM passages WHERE competition_id = ? AND numero = ?', c.id, d.numero)
      .map((p) => ({ point: points.find((x) => x.id === p.point_id)?.nom, ordre: points.find((x) => x.id === p.point_id)?.ordre ?? 0, tempsMs: p.temps_ms, corrige: !!p.corrige }))
      .sort((a, b) => a.ordre - b.ordre || a.tempsMs - b.tempsMs);
    const v = vuePublique(c, u.id);
    const l = [...v.classement, ...v.horsClassement].find((x) => x.dossard === d.numero) || null;
    return {
      dossard: d.numero, public: !!d.public, statut: l?.statut || d.statut, libelleStatut: LIBELLES_DOSSARD[l?.statut || d.statut], rang: l?.rang ?? null, passages,
      resultat: resultatOfficiel(c, u.id),
      corrections: base.all('SELECT id, motif, statut, reponse, cree_le FROM corrections WHERE competition_id = ? AND utilisateur_id = ? ORDER BY cree_le DESC', c.id, u.id)
        .map((x) => ({ id: x.id, motif: x.motif, statut: x.statut, reponse: x.reponse, creeLe: x.cree_le })),
    };
  });

  r.post('/api/competitions/:id/visibilite', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = comp(ctx.params.id);
    const b = await lireJson(ctx.req);
    const n = base.run('UPDATE dossards SET public = ? WHERE competition_id = ? AND utilisateur_id = ?', b.public === true ? 1 : 0, c.id, u.id);
    if (!n.changes) throw erreur(404, 'introuvable', 'Pas de dossard à ton nom.');
    return { ok: true, public: b.public === true };
  });

  r.post('/api/competitions/:id/corrections', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = comp(ctx.params.id);
    if (!['provisoire', 'officiel'].includes(c.statut)) throw erreur(409, 'trop_tot', 'Les corrections s’ouvrent avec le classement provisoire.');
    const d = base.get('SELECT * FROM dossards WHERE competition_id = ? AND utilisateur_id = ?', c.id, u.id);
    if (!d) throw erreur(404, 'introuvable', 'Pas de dossard à ton nom.');
    const motif = String((await lireJson(ctx.req)).motif || '').trim().slice(0, 500);
    if (motif.length < 5) throw erreur(400, 'champs_invalides', 'Décris l’erreur (point, temps attendu…).');
    if (base.get("SELECT COUNT(*) n FROM corrections WHERE competition_id = ? AND utilisateur_id = ? AND statut = 'ouverte'", c.id, u.id).n >= 2) throw erreur(429, 'limite', 'Tu as déjà des demandes en cours.');
    const id = h.id();
    base.run("INSERT INTO corrections (id, competition_id, numero, utilisateur_id, motif, statut, cree_le) VALUES (?, ?, ?, ?, ?, 'ouverte', ?)", id, c.id, d.numero, u.id, motif, h.maintenant());
    const e = base.get('SELECT cree_par FROM evenements WHERE id = ?', c.evenement_id);
    if (e?.cree_par) h.notifier(e.cree_par, 'evenement', `Demande de correction (dossard ${d.numero}).`, `#/competition/${c.id}/organiser`, u.id);
    ctx.statut = 201;
    return { ok: true, id };
  });

  /** Résultat officiel d'un athlète, au format du résultat de course du plan (null avant publication). */
  function resultatOfficiel(c, uid) {
    if (c.statut !== 'officiel') return null;
    const d = base.get('SELECT * FROM dossards WHERE competition_id = ? AND utilisateur_id = ?', c.id, uid);
    if (!d) return null;
    const v = vuePublique(c, uid);
    const l = [...v.classement, ...v.horsClassement].find((x) => x.dossard === d.numero);
    const departLe = c.depart_le;
    const chrono = { competitionId: c.id, chronometreur: c.chronometreur, dossard: d.numero, rang: l?.rang ?? null, officielLe: c.officiel_le, corrigeLe: c.corrige_le || null };
    if (l?.statut === 'arrive') return { statut: 'terminee', source: 'officiel', tempsS: Math.round(l.tempsMs / 1000), distanceM: c.distance_m, departLe, chrono };
    if (l?.statut === 'dnf') return { statut: 'abandon', departLe, chrono };
    if (l?.statut === 'dns' || l?.statut === 'inscrit') return { statut: 'non_partant', departLe, chrono };
    return null; // dsq ou course non terminée : pas de proposition automatique
  }
  h.resultatOfficiel = (competitionId, uid) => resultatOfficiel(comp(competitionId), uid);
}
