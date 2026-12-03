// Entraînement : journal des ressentis (auto-évaluation) et parcours (itinéraires).

import { erreur, lireJson } from './http.mjs';
import { isoValide } from '../shared/dates.mjs';
import { distanceM, coordonneeValide } from '../shared/geo.mjs';
import { sportValide } from '../shared/sports.mjs';
import { profilAltitude } from '../shared/denivele.mjs';

export const ZONES = [
  'Pied', 'Orteils', 'Talon', 'Voûte plantaire', 'Cheville', 'Tendon d’Achille', 'Mollet', 'Tibia', 'Genou',
  'Arrière du genou', 'Cuisse (avant)', 'Cuisse (arrière)', 'Hanche', 'Aine', 'Fessier', 'Bas du dos', 'Haut du dos', 'Épaule', 'Autre',
];

export function routesEntrainement(r, h) {
  const { base } = h;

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
    let d = 0;
    for (const s of segments) for (let i = 1; i < s.length; i++) d += distanceM(s[i - 1], s[i]);
    // Montée cumulée sur le profil lissé (même calcul que le plan de course) : le bruit des altitudes GPS
    // ne s'additionne pas. Sans altitudes (parcours dessiné) : null.
    const profil = profilAltitude({ segments });
    return { distance: Math.round(d), denivele: profil ? profil.monteeM : null };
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
