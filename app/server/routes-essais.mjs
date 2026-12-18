// Rapports d'« essai terrain » envoyés volontairement par un athlète à l'équipe BENEX ATHLETIC.
// Le rapport ne contient aucune coordonnée : durées, précisions, comptes, appareil et verdicts.
import { erreur, lireJson } from './http.mjs';

export function routesEssais(r, h) {
  const { base } = h;
  r.post('/api/essais-terrain', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req, 64 * 1024);
    const rap = b.rapport;
    if (!rap || rap.version !== 'essai-v1' || !Array.isArray(rap.verdicts) || !rap.mesures) throw erreur(400, 'champs_invalides', 'Rapport invalide.');
    const { brut, ...sansBrut } = rap; // les instants bruts restent sur l'appareil
    const texte = JSON.stringify(sansBrut);
    if (/"lat"|"lon"/.test(texte)) throw erreur(400, 'champs_invalides', 'Un rapport d’essai ne contient pas de coordonnées.');
    const id = String(rap.id || h.id()).slice(0, 64);
    base.run('INSERT OR IGNORE INTO essais_terrain (id, utilisateur_id, rapport, cree_le) VALUES (?, ?, ?, ?)', id, u.id, texte, h.maintenant());
    ctx.statut = 201;
    return { ok: true, id };
  });
  r.get('/api/admin/essais-terrain', (ctx) => {
    h.exigerRole(ctx, 'admin');
    return base.all('SELECT * FROM essais_terrain ORDER BY cree_le DESC LIMIT 200').map((l) => ({ id: l.id, athlete: h.auteur(l.utilisateur_id), recuLe: l.cree_le, rapport: JSON.parse(l.rapport) }));
  });
}
