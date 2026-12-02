// Séances personnelles : composées par la personne, privées, modifiables et supprimables par elle seule.

import { randomUUID } from 'node:crypto';
import { erreur, lireJson } from './http.mjs';
import { validerSeancePerso, LIMITES } from '../shared/seance-perso.mjs';

export function routesSeancesPerso(r, h) {
  const { base } = h;

  const versJson = (s) => ({
    id: s.id, nom: s.nom, type: s.type, blocs: JSON.parse(s.blocs), utilisations: s.utilisations,
    utiliseeLe: s.utilisee_le, creeLe: s.cree_le, modifieLe: s.modifie_le,
  });
  function lire(uid, id) {
    const s = base.get('SELECT * FROM seances_perso WHERE id = ? AND utilisateur_id = ?', String(id), uid);
    if (!s) throw erreur(404, 'introuvable', 'Séance introuvable.');
    return s;
  }
  function valider(b) {
    const { valeur, erreurs } = validerSeancePerso(b);
    const champs = Object.keys(erreurs);
    if (champs.length) throw erreur(400, 'seance_invalide', erreurs[champs[0]], erreurs);
    return valeur;
  }

  r.get('/api/seances-perso', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return { seances: base.all('SELECT * FROM seances_perso WHERE utilisateur_id = ? ORDER BY COALESCE(utilisee_le, modifie_le) DESC', u.id).map(versJson) };
  });

  r.get('/api/seances-perso/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return { seance: versJson(lire(u.id, ctx.params.id)) };
  });

  r.post('/api/seances-perso', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    if (base.get('SELECT COUNT(*) AS n FROM seances_perso WHERE utilisateur_id = ?', u.id).n >= LIMITES.parPersonne) {
      throw erreur(400, 'trop', `${LIMITES.parPersonne} séances personnelles au plus : supprime celles que tu n’utilises plus.`);
    }
    const v = valider(await lireJson(ctx.req));
    const id = randomUUID();
    const t = h.maintenant();
    base.run('INSERT INTO seances_perso (id, utilisateur_id, nom, type, blocs, cree_le, modifie_le) VALUES (?, ?, ?, ?, ?, ?, ?)', id, u.id, v.nom, v.type, JSON.stringify(v.blocs), t, t);
    ctx.statut = 201;
    return { ok: true, seance: versJson(base.get('SELECT * FROM seances_perso WHERE id = ?', id)) };
  });

  r.put('/api/seances-perso/:id', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const s = lire(u.id, ctx.params.id);
    const v = valider(await lireJson(ctx.req));
    base.run('UPDATE seances_perso SET nom = ?, type = ?, blocs = ?, modifie_le = ? WHERE id = ?', v.nom, v.type, JSON.stringify(v.blocs), h.maintenant(), s.id);
    return { ok: true, seance: versJson(base.get('SELECT * FROM seances_perso WHERE id = ?', s.id)) };
  });

  // Noté au démarrage : la liste propose d'abord les séances utilisées récemment.
  r.post('/api/seances-perso/:id/utilisee', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const s = lire(u.id, ctx.params.id);
    base.run('UPDATE seances_perso SET utilisations = utilisations + 1, utilisee_le = ? WHERE id = ?', h.maintenant(), s.id);
    return { ok: true };
  });

  r.delete('/api/seances-perso/:id', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const s = lire(u.id, ctx.params.id);
    base.run('DELETE FROM seances_perso WHERE id = ?', s.id);
    return { ok: true };
  });
}
