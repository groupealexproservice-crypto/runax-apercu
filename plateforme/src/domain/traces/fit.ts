/**
 * Décodeur FIT minimal (protocole Garmin) : lit les messages « record » (n° 20) pour en tirer
 * position, altitude, distance et horodatage. Gère les deux boutismes, les champs de développeur
 * et les en-têtes d'horodatage compressés. Les autres messages sont lus puis ignorés.
 */
import { ErreurTrace, type PointTrace } from './types';

const EPOQUE_FIT_S = 631065600; // 1989-12-31T00:00:00Z
const SEMICERCLE = 180 / 2 ** 31;

interface Champ {
  num: number;
  taille: number;
  type: number;
}
interface Definition {
  global: number;
  petitBoutiste: boolean;
  champs: Champ[];
  tailleDev: number;
}

function lireEntier(
  vue: DataView,
  pos: number,
  taille: number,
  type: number,
  le: boolean,
): number | null {
  const base = type & 0x1f;
  switch (taille) {
    case 1: {
      const v = base === 1 ? vue.getInt8(pos) : vue.getUint8(pos);
      return (base === 1 && v === 0x7f) || (base !== 1 && v === 0xff) ? null : v;
    }
    case 2: {
      const signe = base === 3;
      const v = signe ? vue.getInt16(pos, le) : vue.getUint16(pos, le);
      return (signe && v === 0x7fff) || (!signe && v === 0xffff) ? null : v;
    }
    case 4: {
      const signe = base === 5;
      const v = signe ? vue.getInt32(pos, le) : vue.getUint32(pos, le);
      return (signe && v === 0x7fffffff) || (!signe && v === 0xffffffff) ? null : v;
    }
    default:
      return null;
  }
}

export function lireFit(donnees: ArrayBuffer): PointTrace[] {
  const vue = new DataView(donnees);
  if (vue.byteLength < 12) throw new ErreurTrace('Fichier FIT trop court.');
  const tailleEnTete = vue.getUint8(0);
  if (tailleEnTete !== 12 && tailleEnTete !== 14) throw new ErreurTrace('En-tête FIT invalide.');
  const signature = String.fromCharCode(
    vue.getUint8(8),
    vue.getUint8(9),
    vue.getUint8(10),
    vue.getUint8(11),
  );
  if (signature !== '.FIT') throw new ErreurTrace("Ce fichier n'est pas un FIT valide.");
  const fin = Math.min(vue.byteLength, tailleEnTete + vue.getUint32(4, true));

  const definitions = new Map<number, Definition>();
  const points: PointTrace[] = [];
  let dernierHorodatage: number | null = null;
  let pos = tailleEnTete;

  while (pos < fin) {
    const entete = vue.getUint8(pos++);
    let local: number;
    let horodatageCompresse: number | null = null;

    if (entete & 0x80) {
      local = (entete >> 5) & 0x03;
      const decalage = entete & 0x1f;
      if (dernierHorodatage !== null) {
        const socle: number = dernierHorodatage - (dernierHorodatage & 0x1f);
        horodatageCompresse =
          decalage >= (dernierHorodatage & 0x1f) ? socle + decalage : socle + decalage + 0x20;
        dernierHorodatage = horodatageCompresse;
      }
    } else if (entete & 0x40) {
      local = entete & 0x0f;
      const avecDev = (entete & 0x20) !== 0;
      if (pos + 5 > fin) throw new ErreurTrace('Fichier FIT tronqué.');
      const petitBoutiste = vue.getUint8(pos + 1) === 0;
      const global = vue.getUint16(pos + 2, petitBoutiste);
      const nombre = vue.getUint8(pos + 4);
      pos += 5;
      const champs: Champ[] = [];
      for (let i = 0; i < nombre; i++) {
        champs.push({
          num: vue.getUint8(pos),
          taille: vue.getUint8(pos + 1),
          type: vue.getUint8(pos + 2),
        });
        pos += 3;
      }
      let tailleDev = 0;
      if (avecDev) {
        const nombreDev = vue.getUint8(pos++);
        for (let i = 0; i < nombreDev; i++) {
          tailleDev += vue.getUint8(pos + 1);
          pos += 3;
        }
      }
      definitions.set(local, { global, petitBoutiste, champs, tailleDev });
      continue;
    } else {
      local = entete & 0x0f;
    }

    const def = definitions.get(local);
    if (!def) throw new ErreurTrace('Fichier FIT incohérent : message sans définition.');
    const valeurs = new Map<number, number | null>();
    for (const c of def.champs) {
      if (pos + c.taille > fin) throw new ErreurTrace('Fichier FIT tronqué.');
      valeurs.set(c.num, lireEntier(vue, pos, c.taille, c.type, def.petitBoutiste));
      pos += c.taille;
    }
    pos += def.tailleDev;

    const horodatage = valeurs.get(253) ?? horodatageCompresse;
    if (valeurs.get(253) != null) dernierHorodatage = valeurs.get(253) ?? null;

    if (def.global === 20) {
      const lat = valeurs.get(0);
      const lon = valeurs.get(1);
      const altE = valeurs.get(78);
      const alt = valeurs.get(2);
      const dist = valeurs.get(5);
      const point: PointTrace = {};
      if (lat != null && lon != null) {
        point.lat = lat * SEMICERCLE;
        point.lon = lon * SEMICERCLE;
      }
      if (altE != null) point.ele = altE / 5 - 500;
      else if (alt != null) point.ele = alt / 5 - 500;
      if (dist != null) point.dist = dist / 100;
      if (horodatage != null) point.t = (horodatage + EPOQUE_FIT_S) * 1000;
      if (Object.keys(point).length > 0) points.push(point);
    }
  }
  return points;
}
