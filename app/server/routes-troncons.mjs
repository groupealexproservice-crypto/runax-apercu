// Segments : création depuis sa propre sortie, détection automatique des passages, record personnel
// et classement. Le classement ne montre que les efforts dont la sortie est visible par la personne
// qui regarde (mêmes règles que le fil : publication, abonnement, Club, blocages). Un segment partagé
// ne peut pas commencer ni finir dans la zone masquée autour du départ ou de l'arrivée de la sortie.

import { erreur, lireJson } from './http.mjs';
import { creerTroncon, trouverPassages, empriseCroise } from '../shared/troncons.mjs';
import { distanceM, emprise } from '../shared/geo.mjs';

const famille = (sp) => (['course', 'trail', 'piste'].includes(sp) ? 'course' : ['marche', 'randonnee'].includes(sp) ? 'marche' : sp);
const SOURCES_AVEC_TRACE = ['gps', 'gpx', 'fit'];

export function routesTroncons(r, h) {
  const { base } = h;
  const versTroncon = (t) => ({ id: t.id, nom: t.nom, sport: t.sport, distanceM: t.distance_m, public: !!t.public, createur: h.auteur(t.createur_id), creeLe: t.cree_le });
  const tronconLisible = (ctx, id) => {
    const t = base.get('SELECT * FROM troncons WHERE id = ?', id);
    const u = ctx.utilisateur;
    // Visible par sa créatrice ou son créateur ; partagé, par les membres compatibles (même espace, pas de blocage).
    if (!t || t.test !== (u.test ? 1 : 0) || (t.createur_id !== u.id && !(t.public && h.compatibles(ctx, t.createur_id)))) throw erreur(404, 'introuvable', 'Segment introuvable.');
    return t;
  };

  /** Calcule et enregistre les passages d'une sortie sur un tronçon (remplace les anciens). */
  function enregistrerPassages(t, a) {
    const points = JSON.parse(t.points);
    const trace = JSON.parse(a.trace);
    const passages = trouverPassages({ points, distanceM: t.distance_m, depart: points[0], arrivee: points[points.length - 1] }, trace.segments || []);
    base.run('DELETE FROM efforts_troncon WHERE troncon_id = ? AND activite_id = ?', t.id, a.id);
    for (const p of passages) base.run('INSERT OR IGNORE INTO efforts_troncon (troncon_id, activite_id, utilisateur_id, debut, duree_ms) VALUES (?, ?, ?, ?, ?)', t.id, a.id, a.utilisateur_id, p.debut, p.dureeMs);
    return passages.length;
  }
  const empriseActivite = (a) => { const e = emprise(JSON.parse(a.trace).segments || []); return e ? { s: e[0][0], o: e[0][1], n: e[1][0], e: e[1][1] } : null; };

  /** Après l'enregistrement d'une sortie : ses passages sur les segments proches qu'elle peut concerner. */
  h.analyserTroncons = (activiteId) => {
    const a = base.get('SELECT * FROM activites WHERE id = ?', activiteId);
    if (!a || !SOURCES_AVEC_TRACE.includes(a.source)) return 0;
    const e = empriseActivite(a);
    if (!e) return 0;
    const test = h.estTest(base.get('SELECT courriel FROM utilisateurs WHERE id = ?', a.utilisateur_id)?.courriel || '') ? 1 : 0;
    let n = 0;
    for (const t of base.all('SELECT * FROM troncons WHERE test = ? AND (public = 1 OR createur_id = ?)', test, a.utilisateur_id)) {
      if (famille(t.sport) !== famille(a.sport) || !empriseCroise(JSON.parse(t.emprise), e)) continue;
      n += enregistrerPassages(t, a);
    }
    return n;
  };

  r.post('/api/troncons', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const a = base.get('SELECT * FROM activites WHERE id = ? AND utilisateur_id = ?', String(b.activiteId || ''), u.id);
    if (!a) throw erreur(404, 'introuvable', 'Sortie introuvable.');
    if (!SOURCES_AVEC_TRACE.includes(a.source)) throw erreur(400, 'sans_trace', 'Un segment se crée depuis une sortie avec tracé GPS.');
    const nom = String(b.nom || '').trim().slice(0, 60);
    if (nom.length < 3) throw erreur(400, 'champs_invalides', 'Donne un nom au segment (3 caractères au moins).', { nom: 'Au moins 3 caractères.' });
    const trace = JSON.parse(a.trace);
    let tr;
    try { tr = creerTroncon(trace.segments || [], Number(b.debutM), Number(b.finM)); } catch (e) { throw erreur(400, e.code || 'champs_invalides', e.message); }
    const publicDemande = b.public === true;
    if (publicDemande) {
      // Protection du domicile : le segment partagé reste hors des zones masquées de la sortie.
      const pts = (trace.segments || []).flat();
      const rayon = Math.max(200, a.masquage || 0);
      const extremes = [pts[0], pts[pts.length - 1]];
      if ([tr.depart, tr.arrivee].some((x) => extremes.some((p) => distanceM(p, x) < rayon))) {
        throw erreur(400, 'zone_masquee', `Un segment partagé doit commencer et finir à plus de ${rayon} m du départ et de l’arrivée de ta sortie (zone masquée).`);
      }
    }
    const id = h.id();
    base.run('INSERT INTO troncons (id, createur_id, nom, sport, distance_m, points, emprise, public, test, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, u.id, nom, a.sport, tr.distanceM, JSON.stringify(tr.points), JSON.stringify(tr.emprise), publicDemande ? 1 : 0, u.test ? 1 : 0, h.maintenant());
    const t = base.get('SELECT * FROM troncons WHERE id = ?', id);
    // Passages dans les sorties existantes : les siennes (segment privé) ou celles de tous (segment partagé).
    const candidates = publicDemande
      ? base.all(`SELECT a.* FROM activites a JOIN utilisateurs x ON x.id = a.utilisateur_id WHERE a.source IN ('gps', 'gpx', 'fit') ORDER BY a.debut DESC LIMIT 3000`).filter((x) => h.estTest(base.get('SELECT courriel FROM utilisateurs WHERE id = ?', x.utilisateur_id).courriel) === !!u.test)
      : base.all("SELECT * FROM activites WHERE utilisateur_id = ? AND source IN ('gps', 'gpx', 'fit') ORDER BY debut DESC LIMIT 3000", u.id);
    let passages = 0;
    for (const x of candidates) {
      if (famille(x.sport) !== famille(a.sport)) continue;
      const e = empriseActivite(x);
      if (e && empriseCroise(tr.emprise, e)) passages += enregistrerPassages(t, x);
    }
    ctx.statut = 201;
    return { troncon: versTroncon(t), passages };
  });

  r.get('/api/troncons', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const miens = base.all('SELECT * FROM troncons WHERE createur_id = ? ORDER BY cree_le DESC', u.id);
    const parcourus = base.all(`SELECT DISTINCT t.* FROM troncons t JOIN efforts_troncon e ON e.troncon_id = t.id
      WHERE e.utilisateur_id = ? AND t.createur_id <> ? AND t.public = 1 AND t.test = ? ORDER BY t.cree_le DESC LIMIT 100`, u.id, u.id, u.test ? 1 : 0);
    const meilleur = (tid) => base.get('SELECT MIN(duree_ms) m, COUNT(*) n FROM efforts_troncon WHERE troncon_id = ? AND utilisateur_id = ?', tid, u.id);
    return [...miens, ...parcourus].map((t) => { const m = meilleur(t.id); return { ...versTroncon(t), monRecordMs: m.m, mesPassages: m.n }; });
  });

  r.get('/api/troncons/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const t = tronconLisible(ctx, ctx.params.id);
    // Meilleur effort par personne, seulement si la sortie est visible par la personne qui regarde.
    const efforts = base.all('SELECT e.*, a.visibilite, a.publie_le FROM efforts_troncon e JOIN activites a ON a.id = e.activite_id WHERE e.troncon_id = ? ORDER BY e.duree_ms', t.id);
    const vus = new Set();
    const classement = [];
    for (const e of efforts) {
      if (vus.has(e.utilisateur_id)) continue;
      const act = base.get('SELECT * FROM activites WHERE id = ?', e.activite_id);
      if (!h.peutVoir(ctx, act)) continue;
      vus.add(e.utilisateur_id);
      classement.push({ rang: classement.length + 1, athlete: h.auteur(e.utilisateur_id), dureeMs: e.duree_ms, le: e.debut, activiteId: e.activite_id, moi: e.utilisateur_id === u.id });
      if (classement.length >= 50) break;
    }
    const miens = base.all('SELECT activite_id, debut, duree_ms FROM efforts_troncon WHERE troncon_id = ? AND utilisateur_id = ? ORDER BY debut DESC LIMIT 50', t.id, u.id)
      .map((e) => ({ activiteId: e.activite_id, le: e.debut, dureeMs: e.duree_ms }));
    return { ...versTroncon(t), points: JSON.parse(t.points), classement, mesEfforts: miens, monRecordMs: miens.length ? Math.min(...miens.map((x) => x.dureeMs)) : null,
      proprietaire: t.createur_id === u.id };
  });

  r.patch('/api/troncons/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const t = tronconLisible(ctx, ctx.params.id);
    if (t.createur_id !== u.id) throw erreur(403, 'interdit', 'Seule la personne qui a créé le segment peut le modifier.');
    const b = await lireJson(ctx.req);
    const nom = b.nom !== undefined ? String(b.nom).trim().slice(0, 60) : t.nom;
    if (nom.length < 3) throw erreur(400, 'champs_invalides', 'Au moins 3 caractères.');
    // Rendre privé est toujours possible ; rendre public se fait à la création (contrôle de la zone masquée).
    const pub = b.public === false ? 0 : t.public;
    base.run('UPDATE troncons SET nom = ?, public = ? WHERE id = ?', nom, pub, t.id);
    return versTroncon(base.get('SELECT * FROM troncons WHERE id = ?', t.id));
  });

  r.delete('/api/troncons/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const t = tronconLisible(ctx, ctx.params.id);
    if (t.createur_id !== u.id && u.role !== 'admin') throw erreur(403, 'interdit', 'Seule la personne qui a créé le segment peut le supprimer.');
    base.run('DELETE FROM troncons WHERE id = ?', t.id);
    return { ok: true };
  });

  // Passages d'une sortie (sur sa page) : segments visibles par la personne qui regarde.
  r.get('/api/activites/:id/troncons', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = base.get('SELECT * FROM activites WHERE id = ?', ctx.params.id);
    if (!a || !h.peutVoir(ctx, a)) throw erreur(404, 'introuvable', 'Sortie introuvable.');
    return base.all('SELECT e.*, t.nom, t.distance_m, t.public, t.createur_id FROM efforts_troncon e JOIN troncons t ON t.id = e.troncon_id WHERE e.activite_id = ? ORDER BY e.debut', a.id)
      .filter((e) => e.public || e.createur_id === u.id)
      .map((e) => {
        const record = base.get('SELECT MIN(duree_ms) m FROM efforts_troncon WHERE troncon_id = ? AND utilisateur_id = ?', e.troncon_id, e.utilisateur_id).m;
        return { tronconId: e.troncon_id, nom: e.nom, distanceM: e.distance_m, dureeMs: e.duree_ms, le: e.debut, recordPersonnel: e.duree_ms === record };
      });
  });
}
