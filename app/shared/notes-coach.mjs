// Notes du coach sur les séances du plan d'un athlète suivi :
//  - « consigne » : sur une séance à venir (aujourd'hui compris), lue avant de partir ;
//  - « retour » : sur une séance passée (aujourd'hui compris), après l'avoir vue dans le suivi partagé.
// Une note par séance et par genre ; écrite, modifiée ou retirée par le coach du dossier actif seulement.
// Pur : règles partagées par le serveur et les écrans.

export const GENRES_NOTE = ['consigne', 'retour'];
export const LONGUEUR_NOTE = 600;
export const LIBELLES_NOTE = { consigne: 'Consigne de ton coach', retour: 'Retour de ton coach' };

/** Genre permis pour une séance datée `date` (AAAA-MM-JJ) le jour `auj` : consigne à venir, retour passé. */
export function genrePermis(genre, date, auj) {
  if (genre === 'consigne') return date >= auj;
  if (genre === 'retour') return date <= auj;
  return false;
}

/** Texte d'une note nettoyé (espaces, longueur) ; '' si vide. */
export function texteNote(t) {
  return String(t ?? '').replace(/\r\n?/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, LONGUEUR_NOTE);
}

/** Index des notes par séance : { [seanceId]: { consigne?, retour? } }. */
export function notesParSeance(notes) {
  const out = {};
  for (const n of notes || []) (out[n.seanceId] ||= {})[n.genre] = n;
  return out;
}
