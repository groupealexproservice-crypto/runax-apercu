// Matériel : chaussures et autre équipement, avec le kilométrage réellement parcouru.
// Données personnelles : visibles et modifiables par la personne seule.

import { randomUUID } from 'node:crypto';
import { erreur, lireJson } from './http.mjs';
import { SPORTS } from '../shared/sports.mjs';
import { TYPES_MATERIEL, niveauUsure } from '../shared/materiel.mjs';
import { distance } from '../shared/format.mjs';

export function routesMateriel(r, h) {
  const { base } = h;

  // Une sortie « à vérifier » (doublon possible) n'use pas deux fois les chaussures.
  const stats = (uid) => new Map(base.all(`SELECT materiel_id AS id, COUNT(*) AS nb, COALESCE(SUM(json_extract(resume, '$.distanceM')), 0) AS m, MAX(debut) AS derniere
    FROM activites WHERE utilisateur_id = ? AND materiel_id IS NOT NULL AND doublon_de IS NULL GROUP BY materiel_id`, uid).map((x) => [x.id, x]));
  const distanceDe = (m) => m.distance_initiale_m + (base.get(`SELECT COALESCE(SUM(json_extract(resume, '$.distanceM')), 0) AS m FROM activites
    WHERE materiel_id = ? AND doublon_de IS NULL`, m.id).m || 0);

  function versJson(m, s) {
    const distanceM = Math.round(m.distance_initiale_m + (s?.m || 0));
    return {
      id: m.id, nom: m.nom, marque: m.marque, type: m.type, sports: JSON.parse(m.sports),
      distanceInitialeM: m.distance_initiale_m, limiteM: m.limite_m, distanceM, nbSorties: s?.nb || 0, derniereSortie: s?.derniere || null,
      retire: !!m.retire_le, retireLe: m.retire_le, creeLe: m.cree_le, usure: niveauUsure(distanceM, m.limite_m),
    };
  }
  function lire(uid, id) {
    const m = base.get('SELECT * FROM materiel WHERE id = ? AND utilisateur_id = ?', String(id), uid);
    if (!m) throw erreur(404, 'introuvable', 'Matériel introuvable.');
    return m;
  }
  function valider(b, actuel = null) {
    const nom = b.nom !== undefined ? String(b.nom || '').trim().slice(0, 60) : actuel?.nom;
    if (!nom) throw erreur(400, 'nom_requis', 'Donne un nom à ce matériel (par exemple « Chaussures de route »).', { nom: 'Obligatoire.' });
    const type = b.type !== undefined ? b.type : actuel?.type || 'chaussures';
    if (!TYPES_MATERIEL.some((t) => t.id === type)) throw erreur(400, 'type_invalide', 'Type de matériel inconnu.');
    const marque = b.marque !== undefined ? String(b.marque || '').trim().slice(0, 60) || null : actuel?.marque ?? null;
    const sports = Array.isArray(b.sports) ? [...new Set(b.sports.filter((s) => SPORTS.some((x) => x.id === s)))] : actuel ? JSON.parse(actuel.sports) : [];
    const km = (v, min, max, champ, msg) => {
      if (v === '' || v == null) return null;
      const n = Number(v);
      if (!(n >= min && n <= max)) throw erreur(400, 'valeur_invalide', msg, { [champ]: msg });
      return Math.round(n);
    };
    const initiale = b.distanceInitialeM !== undefined ? km(b.distanceInitialeM, 0, 20000e3, 'distanceInitiale', 'Entre 0 et 20 000 km.') ?? 0 : actuel?.distance_initiale_m ?? 0;
    const defaut = TYPES_MATERIEL.find((t) => t.id === type).limiteDefautM;
    const limite = b.limiteM !== undefined ? km(b.limiteM, 50e3, 5000e3, 'limite', 'Limite entre 50 et 5 000 km, ou vide.') : actuel ? actuel.limite_m : defaut;
    return { nom, type, marque, sports, initiale, limite };
  }
  /** Un sport n'a qu'un matériel par défaut : le dernier choisi le reprend aux autres. */
  function libererSports(uid, id, sports) {
    if (!sports.length) return;
    for (const m of base.all('SELECT id, sports FROM materiel WHERE utilisateur_id = ? AND id <> ?', uid, id)) {
      const s = JSON.parse(m.sports);
      const reste = s.filter((x) => !sports.includes(x));
      if (reste.length !== s.length) base.run('UPDATE materiel SET sports = ? WHERE id = ?', JSON.stringify(reste), m.id);
    }
  }

  h.materielParDefaut = (uid, sport) => base.all("SELECT id, sports FROM materiel WHERE utilisateur_id = ? AND retire_le IS NULL ORDER BY cree_le DESC", uid)
    .find((m) => JSON.parse(m.sports).includes(sport))?.id || null;
  /** Matériel choisi pour une sortie : null pour aucun, sinon un matériel de la personne (retiré accepté pour une ancienne sortie). */
  h.verifierMateriel = (uid, id) => {
    if (id == null || id === '') return null;
    return lire(uid, id).id;
  };
  /** Alerte d'usure, une fois par seuil (80 %, puis 100 % de la limite fixée par la personne). */
  h.alerterUsure = (uid, materielId) => {
    if (!materielId) return;
    const m = base.get('SELECT * FROM materiel WHERE id = ? AND utilisateur_id = ?', materielId, uid);
    if (!m || m.retire_le || !m.limite_m) return;
    const d = distanceDe(m);
    const { niveau } = niveauUsure(d, m.limite_m);
    if (niveau <= m.alerte_niveau) return;
    base.run('UPDATE materiel SET alerte_niveau = ? WHERE id = ?', niveau, m.id);
    const u = JSON.parse(base.get('SELECT profil FROM utilisateurs WHERE id = ?', uid)?.profil || '{}').unites === 'mi' ? 'mi' : 'km';
    const texte = niveau === 2
      ? `« ${m.nom} » : ${distance(d, u)}, la limite que tu as fixée (${distance(m.limite_m, u)}) est atteinte. Vérifie leur usure.`
      : `« ${m.nom} » : ${distance(d, u)}, soit 80 % de la limite que tu as fixée (${distance(m.limite_m, u)}).`;
    h.notifier(uid, 'materiel', texte, `#/materiel/${m.id}`);
  };

  r.get('/api/materiel', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const s = stats(u.id);
    return { materiel: base.all('SELECT * FROM materiel WHERE utilisateur_id = ? ORDER BY retire_le IS NOT NULL, cree_le DESC', u.id).map((m) => versJson(m, s.get(m.id))) };
  });

  r.get('/api/materiel/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const m = lire(u.id, ctx.params.id);
    const sorties = base.all(`SELECT id, titre, sport, debut, jour, json_extract(resume, '$.distanceM') AS distanceM, json_extract(resume, '$.dureeMs') AS dureeMs, doublon_de
      FROM activites WHERE materiel_id = ? ORDER BY debut DESC LIMIT 200`, m.id).map((a) => ({ id: a.id, titre: a.titre, sport: a.sport, debut: a.debut, jour: a.jour, distanceM: a.distanceM, dureeMs: a.dureeMs, aVerifier: !!a.doublon_de }));
    return { materiel: versJson(m, stats(u.id).get(m.id)), sorties };
  });

  r.post('/api/materiel', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (base.get('SELECT COUNT(*) AS n FROM materiel WHERE utilisateur_id = ?', u.id).n >= 100) throw erreur(400, 'trop', '100 éléments de matériel au plus.');
    const v = valider(await lireJson(ctx.req));
    const id = randomUUID();
    base.transaction(() => {
      libererSports(u.id, id, v.sports);
      base.run('INSERT INTO materiel (id, utilisateur_id, nom, marque, type, sports, distance_initiale_m, limite_m, alerte_niveau, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)',
        id, u.id, v.nom, v.marque, v.type, JSON.stringify(v.sports), v.initiale, v.limite, h.maintenant());
      const m = base.get('SELECT * FROM materiel WHERE id = ?', id);
      base.run('UPDATE materiel SET alerte_niveau = ? WHERE id = ?', niveauUsure(distanceDe(m), m.limite_m).niveau, id);
    });
    ctx.statut = 201;
    return { ok: true, materiel: versJson(base.get('SELECT * FROM materiel WHERE id = ?', id), null) };
  });

  r.patch('/api/materiel/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const m = lire(u.id, ctx.params.id);
    const b = await lireJson(ctx.req);
    const v = valider(b, m);
    const retire = b.retire === undefined ? m.retire_le : b.retire ? m.retire_le || h.maintenant() : null;
    const sports = retire ? [] : v.sports; // un matériel retiré n'est plus proposé par défaut
    base.transaction(() => {
      libererSports(u.id, m.id, sports);
      base.run('UPDATE materiel SET nom = ?, marque = ?, type = ?, sports = ?, distance_initiale_m = ?, limite_m = ?, retire_le = ? WHERE id = ?',
        v.nom, v.marque, v.type, JSON.stringify(sports), v.initiale, v.limite, retire, m.id);
      // Limite relevée ou kilométrage corrigé : l'alerte pourra revenir au bon moment.
      const apres = base.get('SELECT * FROM materiel WHERE id = ?', m.id);
      base.run('UPDATE materiel SET alerte_niveau = ? WHERE id = ?', Math.min(m.alerte_niveau, niveauUsure(distanceDe(apres), apres.limite_m).niveau), m.id);
    });
    return { ok: true, materiel: versJson(base.get('SELECT * FROM materiel WHERE id = ?', m.id), stats(u.id).get(m.id)) };
  });

  r.delete('/api/materiel/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const m = lire(u.id, ctx.params.id);
    base.transaction(() => {
      base.run('UPDATE activites SET materiel_id = NULL WHERE materiel_id = ?', m.id);
      base.run('DELETE FROM materiel WHERE id = ?', m.id);
    });
    return { ok: true };
  });
}
