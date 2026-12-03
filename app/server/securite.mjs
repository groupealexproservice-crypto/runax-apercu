// Mots de passe (scrypt), jetons et nettoyage des photos.

import { scryptSync, randomBytes, timingSafeEqual, createHash } from 'node:crypto';

export function hacherMotDePasse(mdp) {
  const sel = randomBytes(16);
  const h = scryptSync(mdp, sel, 64, { N: 16384, r: 8, p: 1 });
  return `scrypt$${sel.toString('base64')}$${h.toString('base64')}`;
}

export function verifierMotDePasse(mdp, stocke) {
  const [algo, sel, h] = String(stocke).split('$');
  if (algo !== 'scrypt' || !sel || !h) return false;
  const attendu = Buffer.from(h, 'base64');
  const calcule = scryptSync(mdp, Buffer.from(sel, 'base64'), attendu.length, { N: 16384, r: 8, p: 1 });
  return timingSafeEqual(attendu, calcule);
}

/**
 * Limiteur à fenêtre glissante, en mémoire (un seul processus serveur). Chaque clé (adresse IP,
 * courriel…) garde au plus `max` horodatages dans la fenêtre. Les clés expirées sont purgées pour que
 * la mémoire reste bornée (au plus `cles` clés : les plus anciennes sont retirées au-delà).
 */
export function creerLimiteur({ fenetreMs, max, horloge = Date.now, cles = 10000 }) {
  const table = new Map();
  const recents = (cle) => (table.get(cle) || []).filter((t) => horloge() - t < fenetreMs);
  function purger() {
    for (const [cle, liste] of table) if (!liste.some((t) => horloge() - t < fenetreMs)) table.delete(cle);
    while (table.size > cles) table.delete(table.keys().next().value);
  }
  return {
    depasse: (cle) => recents(cle).length >= max,
    noter(cle) {
      const l = recents(cle); l.push(horloge()); table.delete(cle); table.set(cle, l);
      if (table.size > cles || table.size % 500 === 0) purger();
    },
    effacer: (cle) => { table.delete(cle); },
    taille: () => { purger(); return table.size; },
  };
}

export const nouveauJeton = () => randomBytes(32).toString('base64url');
export const empreinte = (s) => createHash('sha256').update(String(s)).digest('hex');

/**
 * Retire d'un JPEG les blocs de métadonnées (EXIF dont la position GPS, XMP, IPTC, commentaires).
 * Garde l'image, le profil de couleur (APP2) et les blocs JFIF/Adobe. Lève une erreur si ce n'est pas un JPEG.
 */
export function nettoyerJpeg(buf) {
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('Seules les images JPEG sont acceptées.');
  const morceaux = [buf.subarray(0, 2)];
  let i = 2;
  while (i < buf.length) {
    if (buf[i] !== 0xff) throw new Error('Image JPEG invalide.');
    const marqueur = buf[i + 1];
    if (marqueur === 0xda) { morceaux.push(buf.subarray(i)); break; } // début des données de l'image
    if (marqueur === 0xd9) { morceaux.push(buf.subarray(i, i + 2)); break; }
    if (marqueur === 0x01 || (marqueur >= 0xd0 && marqueur <= 0xd7)) { morceaux.push(buf.subarray(i, i + 2)); i += 2; continue; }
    const longueur = buf.readUInt16BE(i + 2);
    const bloc = buf.subarray(i, i + 2 + longueur);
    const appn = marqueur >= 0xe0 && marqueur <= 0xef;
    const garder = !appn || marqueur === 0xe0 || marqueur === 0xe2 || marqueur === 0xee;
    if (garder && marqueur !== 0xfe) morceaux.push(bloc);
    i += 2 + longueur;
  }
  return Buffer.concat(morceaux);
}

/** Dimensions d'un JPEG (lues dans le bloc SOF). */
export function dimensionsJpeg(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) return null;
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) {
      return { hauteur: buf.readUInt16BE(i + 5), largeur: buf.readUInt16BE(i + 7) };
    }
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
