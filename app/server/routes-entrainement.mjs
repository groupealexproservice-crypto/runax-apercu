// Entraînement : plan (génération, déplacement, arrêt), validation par un coach,
// journal des ressentis (auto-évaluation) et parcours (itinéraires).

import { erreur, lireJson } from './http.mjs';
import { genererPlan, deplacerSeance, toutesSeances, statutSeance } from '../shared/plan.mjs';
import { TYPES_SEANCE } from '../shared/seances.mjs';
import { isoValide, isoLocal, joursEntre } from '../shared/dates.mjs';
import { distanceM, coordonneeValide } from '../shared/geo.mjs';
import { sportValide } from '../shared/sports.mjs';

export const ZONES = [
  'Pied', 'Orteils', 'Talon', 'Voûte plantaire', 'Cheville', 'Tendon d’Achille', 'Mollet', 'Tibia', 'Genou',
  'Arrière du genou', 'Cuisse (avant)', 'Cuisse (arrière)', 'Hanche', 'Aine', 'Fessier', 'Bas du dos', 'Haut du dos', 'Épaule', 'Autre',
];

export function routesEntrainement(r, h) {
  const { base } = h;

  const planActif = (uid) => {
    const p = base.get('SELECT * FROM plans WHERE utilisateur_id = ? AND actif = 1', uid);
    return p ? { ligne: p, plan: JSON.parse(p.contenu) } : null;
  };

  r.get('/api/plan', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const p = planActif(u.id);
    return { plan: p?.plan || null, archives: base.get('SELECT COUNT(*) n FROM plans WHERE utilisateur_id = ? AND actif = 0', u.id).n };
  });

  r.post('/api/plan', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const q = b.questionnaire || {};
    if (!isoValide(q.debut) || Math.abs(joursEntre(isoLocal(), q.debut)) > 2) {
      throw erreur(400, 'questionnaire_incomplet', 'Date de début invalide.', { debut: 'La date de début doit être aujourd’hui.' });
    }
    const id = h.id();
    let plan;
    try { plan = genererPlan(q, id); } catch (e) {
      if (e.message === 'questionnaire_incomplet') throw erreur(400, 'questionnaire_incomplet', 'Réponds à toutes les questions avant de créer ton plan.', e.erreurs);
      throw e;
    }
    if (b.apercu) return { plan };
    base.transaction(() => {
      base.run('UPDATE plans SET actif = 0 WHERE utilisateur_id = ?', u.id);
      base.run('INSERT INTO plans (id, utilisateur_id, actif, contenu, cree_le, modifie_le) VALUES (?, ?, 1, ?, ?, ?)', id, u.id, JSON.stringify(plan), Date.now(), Date.now());
    });
    ctx.statut = 201;
    return { plan };
  });

  r.post('/api/plan/deplacer', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const p = planActif(u.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    const aujourdhui = isoValide(b.aujourdhui) ? b.aujourdhui : isoLocal();
    const acts = base.all('SELECT id, sport, jour, seance_id seanceId FROM activites WHERE utilisateur_id = ?', u.id);
    const s = toutesSeances(p.plan).find((x) => x.id === b.seanceId);
    if (!s) throw erreur(404, 'introuvable', 'Séance introuvable.');
    const realisee = statutSeance(s, acts, aujourdhui).statut === 'realisee';
    let plan;
    try { plan = deplacerSeance(p.plan, b.seanceId, b.date, aujourdhui, realisee); } catch (e) { throw erreur(400, 'deplacement_refuse', e.message); }
    if (b.apercu) return { plan };
    base.run('UPDATE plans SET contenu = ?, modifie_le = ? WHERE id = ?', JSON.stringify(plan), Date.now(), p.ligne.id);
    return { plan };
  });

  r.delete('/api/plan', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('UPDATE plans SET actif = 0 WHERE utilisateur_id = ?', u.id);
    return { ok: true };
  });

  // --- Coach : validation des plans ---------------------------------------
  r.get('/api/coach/plans', (ctx) => {
    h.exigerRole(ctx, 'coach', 'admin');
    return base.all('SELECT * FROM plans WHERE actif = 1 ORDER BY cree_le DESC LIMIT 200').map((l) => {
      const p = JSON.parse(l.contenu);
      return { id: l.id, athlete: h.auteur(l.utilisateur_id), objectif: p.objectif, debut: p.debut, fin: p.fin, validation: p.validation, questionnaire: p.questionnaire };
    });
  });

  r.post('/api/coach/plans/:id/validation', async (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    const b = await lireJson(ctx.req);
    const l = base.get('SELECT * FROM plans WHERE id = ? AND actif = 1', ctx.params.id);
    if (!l) throw erreur(404, 'introuvable', 'Plan introuvable.');
    if (l.utilisateur_id === coach.id) throw erreur(403, 'interdit', 'Un coach ne valide pas son propre plan.');
    const cibles = {};
    for (const [type, c] of Object.entries(b.cibles || {})) {
      if (!TYPES_SEANCE.some((t) => t.id === type)) continue;
      const min = Number(c?.minSecKm), max = Number(c?.maxSecKm);
      if (!(min >= 120 && max <= 900 && min <= max)) throw erreur(400, 'cible_invalide', `Allure invalide pour « ${type} » (entre 2:00 et 15:00 /km, min ≤ max).`);
      cibles[type] = { minSecKm: Math.round(min), maxSecKm: Math.round(max) };
    }
    const plan = JSON.parse(l.contenu);
    plan.validation = { statut: 'validee', par: coach.nom, le: Date.now(), commentaire: String(b.commentaire || '').trim().slice(0, 600) || null };
    plan.cibles = Object.keys(cibles).length ? cibles : null;
    base.run('UPDATE plans SET contenu = ?, modifie_le = ? WHERE id = ?', JSON.stringify(plan), Date.now(), l.id);
    h.notifier(l.utilisateur_id, 'plan', `${coach.nom} (coach RUNAX) a validé ton plan.`, '#/entrainement');
    return { ok: true };
  });

  // --- Journal des ressentis (zones sensibles) -----------------------------
  function exigerConsentement(u) {
    if (!u.profil.consentementSante) throw erreur(403, 'consentement_requis', 'Active d’abord le journal des ressentis et accepte son usage.');
  }
  r.get('/api/ressentis', (ctx) => {
    const u = h.exigerConnexion(ctx);
    exigerConsentement(u);
    return { zones: ZONES, entrees: base.all('SELECT id, jour, zone, cote, intensite, note, cree_le creeLe FROM ressentis WHERE utilisateur_id = ? ORDER BY jour DESC, cree_le DESC LIMIT 500', u.id) };
  });
  r.post('/api/ressentis', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    exigerConsentement(u);
    const b = await lireJson(ctx.req);
    if (!ZONES.includes(b.zone)) throw erreur(400, 'champs_invalides', 'Choisis une zone.');
    const intensite = Number(b.intensite);
    if (!Number.isInteger(intensite) || intensite < 0 || intensite > 10) throw erreur(400, 'champs_invalides', 'Intensité de 0 à 10.');
    if (!isoValide(b.jour)) throw erreur(400, 'champs_invalides', 'Date invalide.');
    const cote = ['gauche', 'droite', 'les-deux'].includes(b.cote) ? b.cote : null;
    const id = h.id();
    base.run('INSERT INTO ressentis (id, utilisateur_id, jour, zone, cote, intensite, note, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      id, u.id, b.jour, b.zone, cote, intensite, String(b.note || '').trim().slice(0, 500) || null, Date.now());
    ctx.statut = 201;
    return { ok: true, id };
  });
  r.delete('/api/ressentis/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM ressentis WHERE id = ? AND utilisateur_id = ?', ctx.params.id, u.id);
    return { ok: true };
  });

  // --- Parcours (itinéraires) ----------------------------------------------
  function mesurerParcours(segments) {
    let d = 0, plus = 0, alt = true;
    for (const s of segments) {
      for (let i = 1; i < s.length; i++) {
        d += distanceM(s[i - 1], s[i]);
        if (Number.isFinite(s[i].alt) && Number.isFinite(s[i - 1].alt)) { const e = s[i].alt - s[i - 1].alt; if (e > 0) plus += e; } else alt = false;
      }
    }
    return { distance: Math.round(d), denivele: alt ? Math.round(plus) : null };
  }
  r.get('/api/parcours', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT id, nom, origine, sport, distance_m, denivele_m, segments, cree_le FROM parcours WHERE utilisateur_id = ? ORDER BY cree_le DESC', u.id)
      .map((p) => ({ id: p.id, nom: p.nom, origine: p.origine, sport: p.sport, distanceM: p.distance_m, deniveleM: p.denivele_m, creeLe: p.cree_le, segments: JSON.parse(p.segments) }));
  });
  r.post('/api/parcours', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req, 4 * 1024 * 1024);
    const nom = String(b.nom || '').trim().slice(0, 80);
    if (nom.length < 2) throw erreur(400, 'champs_invalides', 'Donne un nom au parcours.');
    if (!['gpx', 'dessin', 'activite'].includes(b.origine)) throw erreur(400, 'champs_invalides', 'Origine invalide.');
    let n = 0;
    const segments = (Array.isArray(b.segments) ? b.segments : []).map((s) => (Array.isArray(s) ? s : []).map((p) => {
      n++;
      const q = { lat: Math.round(Number(p.lat) * 1e6) / 1e6, lon: Math.round(Number(p.lon) * 1e6) / 1e6 };
      if (!coordonneeValide(q.lat, q.lon)) throw erreur(400, 'champs_invalides', 'Point invalide.');
      if (Number.isFinite(Number(p.alt))) q.alt = Math.round(Number(p.alt) * 10) / 10;
      return q;
    })).filter((s) => s.length >= 2);
    if (!segments.length || n > 30000) throw erreur(400, 'champs_invalides', 'Le parcours doit compter de 2 à 30 000 points.');
    const m = mesurerParcours(segments);
    const id = h.id();
    base.run('INSERT INTO parcours (id, utilisateur_id, nom, origine, sport, distance_m, denivele_m, segments, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, u.id, nom, b.origine, sportValide(b.sport) ? b.sport : null, m.distance, m.denivele, JSON.stringify(segments), Date.now());
    ctx.statut = 201;
    return { ok: true, id, distanceM: m.distance, deniveleM: m.denivele };
  });
  r.delete('/api/parcours/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM parcours WHERE id = ? AND utilisateur_id = ?', ctx.params.id, u.id);
    return { ok: true };
  });
}
