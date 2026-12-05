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
export function creerLimiteur({ fenetreMs, max, horloge = Date.now, cles = 10000, base = null, nom = '' }) {
  if (base) return creerLimiteurPersistant({ fenetreMs, max, horloge, base, nom });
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

/**
 * Limiteur persistant : mêmes règles (fenêtre glissante, au plus `max` essais par clé), mais les essais sont gardés dans la
 * base SQLite. Un redémarrage ne remet donc pas les quotas à zéro, et plusieurs exemplaires du serveur qui partagent la même
 * base partagent aussi leurs quotas. La clé (adresse IP, courriel) n'est jamais écrite en clair : seule son empreinte l'est.
 * Mémoire bornée : au plus `max` lignes par clé, lignes expirées purgées régulièrement.
 */
function creerLimiteurPersistant({ fenetreMs, max, horloge, base, nom }) {
  const k = (cle) => createHash('sha256').update(String(cle)).digest('hex').slice(0, 32);
  let compteur = 0;
  const depuis = () => horloge() - fenetreMs;
  const nbRecents = (c) => base.get('SELECT COUNT(*) AS n FROM limites_evenements WHERE limiteur = ? AND cle = ? AND t > ?', nom, c, depuis()).n;
  return {
    depasse: (cle) => nbRecents(k(cle)) >= max,
    noter(cle) {
      const c = k(cle);
      base.transaction(() => {
        if (nbRecents(c) >= max) base.run('DELETE FROM limites_evenements WHERE rowid = (SELECT rowid FROM limites_evenements WHERE limiteur = ? AND cle = ? ORDER BY t LIMIT 1)', nom, c);
        base.run('INSERT INTO limites_evenements (limiteur, cle, t) VALUES (?, ?, ?)', nom, c, horloge());
      });
      if (++compteur % 200 === 0) base.run('DELETE FROM limites_evenements WHERE limiteur = ? AND t <= ?', nom, depuis());
    },
    effacer: (cle) => { base.run('DELETE FROM limites_evenements WHERE limiteur = ? AND cle = ?', nom, k(cle)); },
    taille: () => { base.run('DELETE FROM limites_evenements WHERE limiteur = ? AND t <= ?', nom, depuis()); return base.get('SELECT COUNT(DISTINCT cle) AS n FROM limites_evenements WHERE limiteur = ?', nom).n; },
  };
}

export const nouveauJeton = () => randomBytes(32).toString('base64url');
export const empreinte = (s) => createHash('sha256').update(String(s)).digest('hex');

/**
 * Retire d'un JPEG les blocs de métadonnées (EXIF dont la position GPS, XMP, IPTC, commentaires,
 * images secondaires « MPF » des téléphones) et tout ce qui suit la fin de l'image (EOI) : certains
 * téléphones y ajoutent une seconde image avec son propre EXIF. Garde l'image, le profil de couleur
 * (APP2 « ICC_PROFILE » seulement) et les blocs JFIF/Adobe. Gère les JPEG progressifs (plusieurs scans).
 * Lève une erreur si ce n'est pas un JPEG valide (y compris tronqué).
 */
export function nettoyerJpeg(buf) {
  const invalide = () => new Error('Image JPEG invalide.');
  if (buf.length < 4 || buf[0] !== 0xff || buf[1] !== 0xd8) throw new Error('Seules les images JPEG sont acceptées.');
  const morceaux = [buf.subarray(0, 2)];
  let i = 2;
  let fin = false;
  while (i < buf.length) {
    if (buf[i] !== 0xff || i + 1 >= buf.length) throw invalide();
    const marqueur = buf[i + 1];
    if (marqueur === 0xff) { i += 1; continue; } // octets de remplissage
    if (marqueur === 0xd9) { morceaux.push(buf.subarray(i, i + 2)); fin = true; break; } // fin : le reste est ignoré
    if (marqueur === 0x01 || (marqueur >= 0xd0 && marqueur <= 0xd7)) { morceaux.push(buf.subarray(i, i + 2)); i += 2; continue; }
    if (i + 4 > buf.length) throw invalide();
    const longueur = buf.readUInt16BE(i + 2);
    if (longueur < 2 || i + 2 + longueur > buf.length) throw invalide();
    const bloc = buf.subarray(i, i + 2 + longueur);
    if (marqueur === 0xda) {
      // Début d'un scan : en-tête puis données compressées jusqu'au prochain marqueur réel
      // (FF00 = octet échappé, FFD0 à FFD7 = redémarrage, font partie des données).
      let k = i + 2 + longueur;
      while (k < buf.length - 1 && !(buf[k] === 0xff && buf[k + 1] !== 0x00 && !(buf[k + 1] >= 0xd0 && buf[k + 1] <= 0xd7))) k++;
      if (k >= buf.length - 1) throw invalide();
      morceaux.push(buf.subarray(i, k));
      i = k;
      continue;
    }
    const appn = marqueur >= 0xe0 && marqueur <= 0xef;
    const icc = marqueur === 0xe2 && bloc.subarray(4, 16).toString('latin1') === 'ICC_PROFILE\0';
    const garder = !appn || marqueur === 0xe0 || icc || marqueur === 0xee;
    if (garder && marqueur !== 0xfe) morceaux.push(bloc);
    i += 2 + longueur;
  }
  if (!fin) throw invalide();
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
