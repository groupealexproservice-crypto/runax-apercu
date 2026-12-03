// Lot 13 : modèles de notes du coach (consignes et retours réutilisables).
//
// Le coach garde ses formulations habituelles (sa méthode) et les reprend d'un athlète à l'autre :
// un modèle préremplit la note, que le coach relit et adapte avant de l'enregistrer. Rien n'est envoyé
// automatiquement à un athlète à partir d'un modèle. Les modèles sont privés au coach qui les écrit.

import { texteNote, GENRES_NOTE } from './notes-coach.mjs';

export const LONGUEUR_TITRE_MODELE = 60;
export const MAX_MODELES = 100;

/** Titre nettoyé, ou tiré des premiers mots du texte. */
export function titreModele(titre, texte) {
  const t = String(titre || '').replace(/\s+/g, ' ').trim();
  if (t) return t.slice(0, LONGUEUR_TITRE_MODELE);
  const debut = String(texte || '').replace(/\s+/g, ' ').trim();
  if (debut.length <= 40) return debut;
  const coupe = debut.slice(0, 40);
  return `${coupe.slice(0, coupe.lastIndexOf(' ') > 20 ? coupe.lastIndexOf(' ') : 40)}…`;
}

/** Modèle valide { genre, titre, texte } ou erreurs par champ. */
export function validerModele(b = {}) {
  const erreurs = {};
  const genre = b.genre === 'tous' || GENRES_NOTE.includes(b.genre) ? b.genre : null;
  if (!genre) erreurs.genre = 'Consigne, retour ou les deux.';
  const texte = texteNote(b.texte);
  if (!texte) erreurs.texte = 'Texte vide.';
  if (Object.keys(erreurs).length) return { erreurs };
  return { modele: { genre, titre: titreModele(b.titre, texte), texte } };
}

/** Modèles utilisables pour un genre de note, les plus utilisés d'abord. */
export function modelesPour(modeles, genre) {
  return (modeles || []).filter((m) => m.genre === 'tous' || m.genre === genre)
    .sort((a, b) => (b.utilisations || 0) - (a.utilisations || 0) || String(a.titre).localeCompare(String(b.titre), 'fr'));
}
