// Lot 11 : point de forme avant une séance du plan (auto-déclaration, jamais un diagnostic).
//
// Règles :
// - La suggestion est calculée ici avec les mêmes règles que dans le navigateur (shared/point-forme.mjs).
// - Les réponses ne sont enregistrées que si l'athlète a activé le journal des ressentis
//   (consentementSante). Sans ce consentement, la suggestion est donnée et rien n'est gardé.
// - Une douleur qui change la foulée suspend les recommandations d'effort, comme au bilan de course
//   et dans l'assistant ; seul l'athlète peut les reprendre.
// - Le coach ne voit les points de forme que si l'athlète partage son suivi ET a choisi, à part,
//   de lui montrer ses points de forme (profil.formeCoach). Voir /api/coach/athletes/:id/suivi.
// - L'athlète peut relire et supprimer ses points de forme ; ils sont dans l'export et supprimés avec le compte.

import { erreur, lireJson } from './http.mjs';
import { toutesSeances } from '../shared/plan.mjs';
import { dateDansFuseau } from '../shared/replanification.mjs';
import { reponsesValides, suggestionForme } from '../shared/point-forme.mjs';

export const CHOIX_FORME = ['prevue', 'raccourcir', 'repos'];

export function pointJson(p) {
  return { id: p.id, seanceId: p.seance_id, jour: p.jour, type: p.type, libelle: p.libelle, sommeil: p.sommeil, energie: p.energie, jambes: p.jambes, douleur: p.douleur, action: p.action, choix: p.choix, creeLe: p.cree_le, majLe: p.maj_le };
}

export function routesPointForme(r, h) {
  const { base } = h;

  r.post('/api/plan/point-forme', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const reponses = reponsesValides(b.reponses);
    if (!reponses) throw erreur(400, 'champs_invalides', 'Réponds aux quatre questions.');
    const ligne = base.get('SELECT contenu FROM plans WHERE utilisateur_id = ? AND actif = 1', u.id);
    if (!ligne) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    const s = toutesSeances(JSON.parse(ligne.contenu)).find((x) => x.id === String(b.seanceId || ''));
    if (!s || s.retiree || s.type === 'competition') throw erreur(404, 'introuvable', 'Séance introuvable dans ton plan actif.');
    const auj = dateDansFuseau(h.maintenant(), u.profil.fuseau || 'America/Toronto');
    if (s.date !== auj) throw erreur(400, 'date_invalide', 'Le point de forme se fait le jour de la séance.');
    const suggestion = suggestionForme(reponses, s, { effortSuspendu: !!u.profil.effortSuspendu });
    let suspendu = false;
    if (reponses.douleur === 'douleur' && !u.profil.effortSuspendu) {
      const profil = { ...u.profil, effortSuspendu: { depuis: h.maintenant(), raison: 'Douleur signalée au point de forme' } };
      base.run('UPDATE utilisateurs SET profil = ? WHERE id = ?', JSON.stringify(profil), u.id);
      suspendu = true;
    }
    let point = null;
    if (u.profil.consentementSante) {
      const maintenant = h.maintenant();
      const deja = base.get('SELECT id FROM points_forme WHERE utilisateur_id = ? AND seance_id = ?', u.id, s.id);
      const id = deja?.id || h.id();
      if (deja) {
        base.run('UPDATE points_forme SET jour = ?, type = ?, libelle = ?, sommeil = ?, energie = ?, jambes = ?, douleur = ?, action = ?, choix = NULL, maj_le = ? WHERE id = ?',
          s.date, s.type, s.libelle || null, reponses.sommeil, reponses.energie, reponses.jambes, reponses.douleur, suggestion.action, maintenant, id);
      } else {
        base.run('INSERT INTO points_forme (id, utilisateur_id, seance_id, jour, type, libelle, sommeil, energie, jambes, douleur, action, choix, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, ?, ?)',
          id, u.id, s.id, s.date, s.type, s.libelle || null, reponses.sommeil, reponses.energie, reponses.jambes, reponses.douleur, suggestion.action, maintenant, maintenant);
        ctx.statut = 201;
      }
      point = pointJson(base.get('SELECT * FROM points_forme WHERE id = ?', id));
    }
    return { suggestion, point, enregistre: !!point, effortSuspendu: suspendu || !!u.profil.effortSuspendu };
  });

  // Choix final de l'athlète (ce qu'il a fait de la suggestion), pour son propre suivi.
  r.patch('/api/plan/points-forme/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    if (!CHOIX_FORME.includes(b.choix)) throw erreur(400, 'champs_invalides', 'Choix : séance prévue, version courte ou repos.');
    const n = base.run('UPDATE points_forme SET choix = ?, maj_le = ? WHERE id = ? AND utilisateur_id = ?', b.choix, h.maintenant(), ctx.params.id, u.id).changes;
    if (!n) throw erreur(404, 'introuvable', 'Point de forme introuvable.');
    return { point: pointJson(base.get('SELECT * FROM points_forme WHERE id = ?', ctx.params.id)) };
  });

  // Relecture : toujours possible pour ses propres données, même après avoir désactivé le journal.
  r.get('/api/plan/points-forme', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return {
      consentement: !!u.profil.consentementSante,
      partageCoach: !!(u.profil.formeCoach && u.profil.suiviCoach),
      points: base.all('SELECT * FROM points_forme WHERE utilisateur_id = ? ORDER BY jour DESC, maj_le DESC LIMIT 400', u.id).map(pointJson),
    };
  });

  r.delete('/api/plan/points-forme/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const n = base.run('DELETE FROM points_forme WHERE id = ? AND utilisateur_id = ?', ctx.params.id, u.id).changes;
    if (!n) throw erreur(404, 'introuvable', 'Point de forme introuvable.');
    return { ok: true };
  });
}

/** Points de forme visibles par le coach : seulement avec le double choix de l'athlète. */
export function formesPourCoach(base, athleteId, profil, depuis) {
  if (!profil.suiviCoach || !profil.formeCoach || !profil.consentementSante) return null;
  return base.all('SELECT * FROM points_forme WHERE utilisateur_id = ? AND jour >= ? ORDER BY jour DESC LIMIT 60', athleteId, depuis)
    .map((p) => { const j = pointJson(p); delete j.creeLe; delete j.majLe; return j; });
}
