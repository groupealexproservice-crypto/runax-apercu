// Partage d'activité : réglages de partage dédiés (consentements distincts) et liens de sortie.
// Règles : tout est désactivé par défaut ; un lien est secret (seule son empreinte est gardée), expire (7 jours par défaut,
// 30 au plus), se révoque, et ne montre qu'une vue réduite : carte masquée (zone de départ et d'arrivée), jamais de
// pauses, de pertes de signal, de séries, de photos ni de courriel. Une sortie privée ne se partage jamais par lien.
import { erreur, lireJson } from './http.mjs';
import { empreinte, nouveauJeton, creerLimiteur } from './securite.mjs';
import { masquer, apercu } from '../shared/confidentialite.mjs';
import { graineMasque } from './routes-activites.mjs';

const JOUR = 864e5;
const LIENS_MAX = 5;

export function routesPartage(r, h) {
  const { base, conf } = h;
  const lectures = creerLimiteur({ fenetreMs: 60e3, max: 60, base, nom: 'lien-activite-ip' });
  const creations = creerLimiteur({ fenetreMs: 3600e3, max: 30, base, nom: 'lien-activite-creation' });
  const ip = (ctx) => (conf.proxyDeConfiance && ctx.req.headers['x-forwarded-for']
    ? String(ctx.req.headers['x-forwarded-for']).split(',')[0].trim() : ctx.req.socket?.remoteAddress || 'inconnue');

  const reglages = (u) => ({ series: !!u.profil?.partageSeries, seriesLe: u.profil?.partageSeries?.le || null, accusesLecture: u.profil?.accusesLecture === true });

  r.get('/api/partage', (ctx) => reglages(h.exigerConnexion(ctx)));
  r.put('/api/partage', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const profil = { ...u.profil };
    if (b.series !== undefined) profil.partageSeries = b.series === true ? (u.profil?.partageSeries || { le: h.maintenant() }) : null;
    if (b.accusesLecture !== undefined) profil.accusesLecture = b.accusesLecture === true;
    base.run('UPDATE utilisateurs SET profil = ? WHERE id = ?', JSON.stringify(profil), u.id);
    return reglages({ profil });
  });

  function mienne(ctx, id) {
    const a = base.get('SELECT * FROM activites WHERE id = ?', id);
    if (!a || a.utilisateur_id !== ctx.utilisateur.id) throw erreur(404, 'introuvable', 'Sortie introuvable.');
    return a;
  }

  r.get('/api/activites/:id/liens', (ctx) => {
    h.exigerConnexion(ctx);
    const a = mienne(ctx, ctx.params.id);
    const t = h.maintenant();
    return base.all('SELECT id, cree_le, expire_le FROM liens_activite WHERE activite_id = ? AND expire_le > ? ORDER BY cree_le DESC', a.id, t)
      .map((l) => ({ id: l.id, creeLe: l.cree_le, expireLe: l.expire_le }));
  });
  r.post('/api/activites/:id/liens', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = mienne(ctx, ctx.params.id);
    if (a.visibilite === 'prive') throw erreur(400, 'sortie_privee', 'Cette sortie est privée : publie-la d’abord pour la partager par un lien.');
    if (creations.depasse(u.id)) throw erreur(429, 'trop_de_liens', 'Trop de liens créés : réessaie plus tard.');
    const b = await lireJson(ctx.req);
    const jours = Math.min(30, Math.max(1, Math.floor(Number(b.jours)) || 7));
    const t = h.maintenant();
    if (base.get('SELECT COUNT(*) n FROM liens_activite WHERE activite_id = ? AND expire_le > ?', a.id, t).n >= LIENS_MAX) {
      throw erreur(400, 'trop_de_liens_actifs', `Au plus ${LIENS_MAX} liens actifs par sortie : retires-en un d’abord.`);
    }
    creations.noter(u.id);
    const jeton = nouveauJeton(); const id = h.id();
    base.run('INSERT INTO liens_activite (id, activite_id, utilisateur_id, empreinte, cree_le, expire_le) VALUES (?, ?, ?, ?, ?, ?)', id, a.id, u.id, empreinte(jeton), t, t + jours * JOUR);
    ctx.statut = 201;
    return { id, url: `${conf.origine}/#/a/${jeton}`, expireLe: t + jours * JOUR };
  });
  r.delete('/api/activites/:id/liens/:lid', (ctx) => {
    h.exigerConnexion(ctx);
    const a = mienne(ctx, ctx.params.id);
    base.run('DELETE FROM liens_activite WHERE id = ? AND activite_id = ?', ctx.params.lid, a.id);
    return { ok: true };
  });
  r.delete('/api/activites/:id/liens', (ctx) => {
    h.exigerConnexion(ctx);
    const a = mienne(ctx, ctx.params.id);
    base.run('DELETE FROM liens_activite WHERE activite_id = ?', a.id);
    return { ok: true };
  });

  /** Vue publique par lien : réduite, masquée, sans indexation ni cache. */
  r.get('/api/a/:jeton', (ctx) => {
    const cle = ip(ctx);
    if (lectures.depasse(cle)) throw erreur(429, 'trop_de_requetes', 'Trop de requêtes : patiente une minute.');
    lectures.noter(cle);
    ctx.entetes['X-Robots-Tag'] = 'noindex, nofollow, noarchive';
    ctx.entetes['Cache-Control'] = 'no-store';
    ctx.entetes['Referrer-Policy'] = 'no-referrer';
    const introuvable = () => erreur(404, 'introuvable', 'Ce lien n’existe pas, a expiré ou a été retiré.');
    const l = base.get('SELECT * FROM liens_activite WHERE empreinte = ?', empreinte(String(ctx.params.jeton || '')));
    if (!l || l.expire_le <= h.maintenant()) throw introuvable();
    const a = base.get('SELECT * FROM activites WHERE id = ?', l.activite_id);
    if (!a || a.visibilite === 'prive') throw introuvable(); // redevenue privée : le lien ne montre plus rien
    const resume = JSON.parse(a.resume);
    const segs = JSON.parse(a.trace).segments || [];
    return {
      titre: a.titre, sport: a.sport, jour: a.jour, auteur: base.get('SELECT nom FROM utilisateurs WHERE id = ?', a.utilisateur_id)?.nom || '',
      distanceM: resume.distanceM, dureeMs: resume.dureeMs, allureSecKm: resume.allureSecKm,
      masquee: !!a.carte_visible && a.masquage > 0, carteVisible: !!a.carte_visible,
      apercu: a.carte_visible ? apercu(masquer(segs, a.masquage, graineMasque(base, a)), 80) : [],
    };
  });
}
