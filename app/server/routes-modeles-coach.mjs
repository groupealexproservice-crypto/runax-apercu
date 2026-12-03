// Lot 13 : modèles de notes du coach (privés au coach qui les écrit).
//
// Un modèle préremplit une consigne ou un retour ; le coach relit et adapte avant d'enregistrer la note.
// Aucune note n'est envoyée à partir d'un modèle sans action du coach sur la fiche de l'athlète.

import { erreur, lireJson } from './http.mjs';
import { validerModele, MAX_MODELES } from '../shared/modeles-coach.mjs';

const modeleJson = (m) => ({ id: m.id, genre: m.genre, titre: m.titre, texte: m.texte, utilisations: m.utilisations, creeLe: m.cree_le, majLe: m.maj_le });

export function routesModelesCoach(r, h) {
  const { base } = h;
  const lire = (coachId, id) => {
    const m = base.get('SELECT * FROM modeles_coach WHERE id = ? AND coach_id = ?', id, coachId);
    if (!m) throw erreur(404, 'introuvable', 'Modèle introuvable.');
    return m;
  };

  r.get('/api/coach/modeles', (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    return { modeles: base.all('SELECT * FROM modeles_coach WHERE coach_id = ? ORDER BY utilisations DESC, titre', coach.id).map(modeleJson) };
  });

  r.post('/api/coach/modeles', async (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    const { modele, erreurs } = validerModele(await lireJson(ctx.req));
    if (erreurs) throw erreur(400, 'champs_invalides', 'Vérifie le modèle.', erreurs);
    const deja = base.get('SELECT * FROM modeles_coach WHERE coach_id = ? AND texte = ?', coach.id, modele.texte);
    if (deja) return { modele: modeleJson(deja), inchange: true };
    if (base.get('SELECT COUNT(*) n FROM modeles_coach WHERE coach_id = ?', coach.id).n >= MAX_MODELES) {
      throw erreur(400, 'limite_atteinte', `${MAX_MODELES} modèles au plus : retire ceux que tu n’utilises plus.`);
    }
    const id = h.id();
    const maintenant = h.maintenant();
    base.run('INSERT INTO modeles_coach (id, coach_id, genre, titre, texte, utilisations, cree_le, maj_le) VALUES (?, ?, ?, ?, ?, 0, ?, ?)', id, coach.id, modele.genre, modele.titre, modele.texte, maintenant, maintenant);
    ctx.statut = 201;
    return { modele: modeleJson(lire(coach.id, id)) };
  });

  r.put('/api/coach/modeles/:id', async (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    lire(coach.id, ctx.params.id);
    const { modele, erreurs } = validerModele(await lireJson(ctx.req));
    if (erreurs) throw erreur(400, 'champs_invalides', 'Vérifie le modèle.', erreurs);
    base.run('UPDATE modeles_coach SET genre = ?, titre = ?, texte = ?, maj_le = ? WHERE id = ?', modele.genre, modele.titre, modele.texte, h.maintenant(), ctx.params.id);
    return { modele: modeleJson(lire(coach.id, ctx.params.id)) };
  });

  r.delete('/api/coach/modeles/:id', (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    lire(coach.id, ctx.params.id);
    base.run('DELETE FROM modeles_coach WHERE id = ?', ctx.params.id);
    return { ok: true };
  });
}

/** Compte l'utilisation d'un modèle du coach (appelé quand une note est enregistrée à partir de lui). */
export function compterUtilisation(base, coachId, modeleId) {
  if (!modeleId) return;
  base.run('UPDATE modeles_coach SET utilisations = utilisations + 1 WHERE id = ? AND coach_id = ?', String(modeleId), coachId);
}
