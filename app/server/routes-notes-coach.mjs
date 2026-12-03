// Lot 10 : notes du coach par séance (consigne avant, retour après).
//
// Règles :
// - Seul le coach du dossier actif écrit, modifie ou retire une note, sur une séance du plan actif.
// - Consigne : séance d'aujourd'hui ou à venir (le plan est déjà visible du coach du dossier).
// - Retour : séance d'aujourd'hui ou passée, et seulement si l'athlète partage son suivi (c'est là
//   que le coach voit ce qui a été fait).
// - L'athlète lit ses notes (signées du coach, datées) ; elles restent lisibles après la fin du suivi,
//   comme le fil privé. Elles sont incluses dans l'export et supprimées avec son compte.

import { erreur, lireJson } from './http.mjs';
import { lireDossier } from './routes-paiement.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { dateDansFuseau } from '../shared/replanification.mjs';
import { GENRES_NOTE, genrePermis, texteNote, LONGUEUR_NOTE } from '../shared/notes-coach.mjs';
import * as F from '../shared/format.mjs';
import { compterUtilisation } from './routes-modeles-coach.mjs';

export function routesNotesCoach(r, h) {
  const { base } = h;

  const noteJson = (n) => ({
    id: n.id, seanceId: n.seance_id, genre: n.genre, date: n.date, libelle: n.libelle, texte: n.texte,
    creeLe: n.cree_le, majLe: n.maj_le, lu: n.lu_le != null,
    coach: n.coach_id ? { id: n.coach_id, nom: h.auteur(n.coach_id).nom } : { id: null, nom: 'Ancien coach' },
  });

  function contexte(ctx, athleteId) {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    const d = lireDossier(base, athleteId, h.maintenant());
    if (!d || d.statut !== 'actif' || d.coach_id !== coach.id) throw erreur(403, 'hors_dossier', 'Cet athlète ne fait pas partie de tes dossiers.');
    const ath = base.get('SELECT profil FROM utilisateurs WHERE id = ?', athleteId);
    const profil = ath ? JSON.parse(ath.profil || '{}') : {};
    const ligne = base.get('SELECT contenu FROM plans WHERE utilisateur_id = ? AND actif = 1', athleteId);
    if (!ligne) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    const auj = dateDansFuseau(h.maintenant(), profil.fuseau || 'America/Toronto');
    return { coach, profil, plan: JSON.parse(ligne.contenu), auj };
  }

  function seanceDe(plan, seanceId) {
    const s = toutesSeances(plan).find((x) => x.id === seanceId);
    if (!s || s.retiree) throw erreur(404, 'introuvable', 'Séance introuvable dans le plan actif.');
    return s;
  }

  // --- Coach --------------------------------------------------------------------------------
  r.get('/api/coach/athletes/:id/notes', (ctx) => {
    const { coach } = contexte(ctx, ctx.params.id);
    return { notes: base.all('SELECT * FROM notes_coach WHERE athlete_id = ? AND coach_id = ? ORDER BY date DESC, genre', ctx.params.id, coach.id).map(noteJson) };
  });

  r.put('/api/coach/athletes/:id/notes/:seanceId/:genre', async (ctx) => {
    const { id: athleteId, seanceId, genre } = ctx.params;
    if (!GENRES_NOTE.includes(genre)) throw erreur(400, 'champs_invalides', 'Genre de note inconnu.');
    const { coach, profil, plan, auj } = contexte(ctx, athleteId);
    const b = await lireJson(ctx.req);
    const texte = texteNote(b.texte);
    if (!texte) throw erreur(400, 'champs_invalides', `Écris ta note (${LONGUEUR_NOTE} caractères au plus).`, { texte: 'Note vide.' });
    const s = seanceDe(plan, seanceId);
    if (!genrePermis(genre, s.date, auj)) {
      throw erreur(400, 'date_invalide', genre === 'consigne' ? 'Une consigne porte sur une séance d’aujourd’hui ou à venir.' : 'Un retour porte sur une séance d’aujourd’hui ou passée.');
    }
    if (genre === 'retour' && !profil.suiviCoach) throw erreur(403, 'suivi_non_partage', 'Cet athlète ne partage pas son suivi : pas de retour sur ses séances.');
    const deja = base.get('SELECT * FROM notes_coach WHERE athlete_id = ? AND seance_id = ? AND genre = ?', athleteId, seanceId, genre);
    const maintenant = h.maintenant();
    const quand = F.jourIso(s.date);
    if (deja) {
      if (deja.texte === texte && deja.coach_id === coach.id) return { note: noteJson(deja), inchange: true };
      compterUtilisation(base, coach.id, b.modeleId);
      base.run('UPDATE notes_coach SET texte = ?, coach_id = ?, date = ?, libelle = ?, maj_le = ?, lu_le = NULL WHERE id = ?', texte, coach.id, s.date, s.libelle || s.type, maintenant, deja.id);
      h.notifier(athleteId, 'coaching', `${coach.nom} (coach RUNAX) a modifié ${genre === 'consigne' ? 'sa consigne' : 'son retour'} pour ta séance du ${quand}.`, `#/entrainement/seance/${seanceId}`, coach.id);
      return { note: noteJson(base.get('SELECT * FROM notes_coach WHERE id = ?', deja.id)) };
    }
    compterUtilisation(base, coach.id, b.modeleId);
    const id = h.id();
    base.run('INSERT INTO notes_coach (id, athlete_id, coach_id, seance_id, genre, date, libelle, texte, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
      id, athleteId, coach.id, seanceId, genre, s.date, s.libelle || s.type, texte, maintenant, maintenant);
    h.notifier(athleteId, 'coaching', genre === 'consigne'
      ? `${coach.nom} (coach RUNAX) a laissé une consigne pour ta séance du ${quand}.`
      : `${coach.nom} (coach RUNAX) a commenté ta séance du ${quand}.`, `#/entrainement/seance/${seanceId}`, coach.id);
    ctx.statut = 201;
    return { note: noteJson(base.get('SELECT * FROM notes_coach WHERE id = ?', id)) };
  });

  r.delete('/api/coach/athletes/:id/notes/:seanceId/:genre', (ctx) => {
    const { id: athleteId, seanceId, genre } = ctx.params;
    const { coach } = contexte(ctx, athleteId);
    const n = base.get('SELECT id FROM notes_coach WHERE athlete_id = ? AND seance_id = ? AND genre = ? AND coach_id = ?', athleteId, seanceId, genre, coach.id);
    if (!n) throw erreur(404, 'introuvable', 'Note introuvable.');
    base.run('DELETE FROM notes_coach WHERE id = ?', n.id);
    return { ok: true };
  });

  // --- Athlète ------------------------------------------------------------------------------
  r.get('/api/plan/notes-coach', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return { notes: base.all('SELECT * FROM notes_coach WHERE athlete_id = ? ORDER BY date DESC, genre LIMIT 500', u.id).map(noteJson) };
  });

  r.post('/api/plan/notes-coach/lues', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const ids = (Array.isArray(b.ids) ? b.ids : []).map(String).slice(0, 100);
    let n = 0;
    for (const id of ids) n += base.run('UPDATE notes_coach SET lu_le = ? WHERE id = ? AND athlete_id = ? AND lu_le IS NULL', h.maintenant(), id, u.id).changes || 0;
    return { ok: true, lues: n };
  });
}
