/**
 * Décodeur FIT (Garmin, Suunto, COROS, Polar) : lit les messages « record » (trace), « lap » (tours) et « session » (totaux).
 * Implémentation minimale du protocole FIT : en-tête, définitions locales, données, en-têtes compressés
 * (horodatage relatif), champs de développeur ignorés. Valeurs invalides détectées et écartées.
 * Non couvert : messages propriétaires, fichiers chiffrés, vérification du CRC.
 */

import { nettoyerTrace, type PointTrace } from './traces';

/** Époque FIT : 31 décembre 1989, 00:00 UTC. */
const EPOQUE_FIT_S = Date.UTC(1989, 11, 31) / 1000;
const MESSAGE_RECORD = 20;
const MESSAGE_LAP = 19;
const MESSAGE_SESSION = 18;

export interface TourFit {
  distanceM: number | null;
  dureeS: number | null;
  fcMoyenne: number | null;
  cadence: number | null;
}

/** Totaux du fichier. Un triathlon a une session par épreuve : elles s'additionnent, et le fichier n'est pas une course. */
export interface SessionFit {
  distanceM?: number;
  dureeS?: number;
  sport?: number;
  sousSport?: number;
  /** Vrai si les sessions ne sont pas du même sport : `sport` et `sousSport` sont alors absents. */
  plusieursSports?: true;
  /** Départ de la première session (instant ISO). Présent même sans aucune position. */
  debut?: string;
}

export interface ResultatFit {
  points: PointTrace[];
  session: SessionFit;
  tours: TourFit[];
}

interface ChampDef {
  num: number;
  taille: number;
  base: number;
}

interface Definition {
  grand: boolean;
  globale: number;
  champs: ChampDef[];
  tailleDev: number;
}

type Valeur = number | undefined;

/**
 * Types de base FIT : les 5 bits de poids faible identifient le type, le bit 7 indique l'endianness.
 * 0x00 enum · 0x01 sint8 · 0x02 uint8 · 0x03 sint16 · 0x04 uint16 · 0x05 sint32 · 0x06 uint32
 * 0x08 float32 · 0x09 float64 · 0x0A uint8z · 0x0B uint16z · 0x0C uint32z · 0x0D byte
 */
const TAILLE_TYPE: Record<number, number> = {
  0x00: 1,
  0x01: 1,
  0x02: 1,
  0x0a: 1,
  0x0d: 1,
  0x03: 2,
  0x04: 2,
  0x0b: 2,
  0x05: 4,
  0x06: 4,
  0x0c: 4,
  0x08: 4,
  0x09: 8,
};

function lireValeur(vue: DataView, offset: number, base: number, grand: boolean): Valeur {
  const le = !grand;
  switch (base & 0x1f) {
    case 0x00: // enum
    case 0x02: {
      // uint8
      const v = vue.getUint8(offset);
      return v === 0xff ? undefined : v;
    }
    case 0x0a: {
      // uint8z
      const v = vue.getUint8(offset);
      return v === 0 || v === 0xff ? undefined : v;
    }
    case 0x0d: // byte
      return vue.getUint8(offset);
    case 0x01: {
      // sint8
      const v = vue.getInt8(offset);
      return v === 0x7f ? undefined : v;
    }
    case 0x03: {
      // sint16
      const v = vue.getInt16(offset, le);
      return v === 0x7fff ? undefined : v;
    }
    case 0x04: {
      // uint16
      const v = vue.getUint16(offset, le);
      return v === 0xffff ? undefined : v;
    }
    case 0x0b: {
      // uint16z
      const v = vue.getUint16(offset, le);
      return v === 0 || v === 0xffff ? undefined : v;
    }
    case 0x05: {
      // sint32
      const v = vue.getInt32(offset, le);
      return v === 0x7fffffff ? undefined : v;
    }
    case 0x06: {
      // uint32
      const v = vue.getUint32(offset, le);
      return v === 0xffffffff ? undefined : v;
    }
    case 0x0c: {
      // uint32z
      const v = vue.getUint32(offset, le);
      return v === 0 || v === 0xffffffff ? undefined : v;
    }
    case 0x08: {
      const v = vue.getFloat32(offset, le);
      return Number.isFinite(v) ? v : undefined;
    }
    case 0x09: {
      const v = vue.getFloat64(offset, le);
      return Number.isFinite(v) ? v : undefined;
    }
    default:
      return undefined;
  }
}

/** Lit les champs d'un message de données. Les tableaux sont réduits à leur premier élément. */
function lireChamps(
  vue: DataView,
  offset: number,
  def: Definition,
  limite: number,
): { valeurs: Map<number, Valeur>; fin: number } {
  // L'en-tête annonce une zone de données ; le CRC ou d'autres octets après
  // cette zone ne sont jamais les octets manquants d'un message.
  const taille = def.champs.reduce((somme, champ) => somme + champ.taille, def.tailleDev);
  if (offset + taille > limite) throw new RangeError('Message FIT tronqué.');
  const valeurs = new Map<number, Valeur>();
  let pos = offset;
  for (const champ of def.champs) {
    const elem = TAILLE_TYPE[champ.base & 0x1f] ?? 0;
    const lisible = elem > 0 && champ.taille >= elem && pos + elem <= limite;
    valeurs.set(champ.num, lisible ? lireValeur(vue, pos, champ.base, def.grand) : undefined);
    pos += champ.taille;
  }
  return { valeurs, fin: pos + def.tailleDev };
}

export function parserFit(octets: Uint8Array): ResultatFit {
  if (octets.length < 14) throw new RangeError('Fichier FIT trop court.');
  const vue = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  const tailleEnTete = octets[0] ?? 0;
  const signature = String.fromCharCode(octets[8] ?? 0, octets[9] ?? 0, octets[10] ?? 0, octets[11] ?? 0);
  if (tailleEnTete < 12 || signature !== '.FIT') throw new RangeError("Ce fichier n'est pas un fichier FIT.");
  const tailleDonnees = vue.getUint32(4, true);
  const fin = tailleEnTete + tailleDonnees;
  if (tailleEnTete > octets.length || fin > octets.length) throw new RangeError('Fichier FIT tronqué.');

  const definitions = new Map<number, Definition>();
  const points: PointTrace[] = [];
  const tours: TourFit[] = [];
  /** Sessions par heure de départ : une session écrite deux fois compte une fois. */
  const sessions = new Map<number, Map<number, Valeur>>();
  let dernierTs: number | undefined;
  let pos = tailleEnTete;

  const traiter = (def: Definition, valeurs: Map<number, Valeur>) => {
    if (def.globale === MESSAGE_RECORD) {
      const ts = valeurs.get(253);
      if (ts !== undefined) dernierTs = ts;
      const lat = valeurs.get(0);
      const lon = valeurs.get(1);
      if (lat === undefined || lon === undefined) return;
      const alt = valeurs.get(2);
      points.push({
        t: ts === undefined ? undefined : (EPOQUE_FIT_S + ts) * 1000,
        lat: lat * (180 / 2147483648),
        lon: lon * (180 / 2147483648),
        ele: alt === undefined ? undefined : alt / 5 - 500,
        fc: valeurs.get(3),
        cad: valeurs.get(4),
      });
    } else if (def.globale === MESSAGE_LAP) {
      if (tours.length >= 200) return;
      const dist = valeurs.get(9);
      const duree = valeurs.get(8) ?? valeurs.get(7);
      const fc = valeurs.get(15);
      const cad = valeurs.get(17);
      tours.push({
        distanceM: dist === undefined ? null : Math.round(dist / 100),
        dureeS: duree === undefined ? null : Math.round(duree / 1000),
        fcMoyenne: fc === undefined || fc < 25 || fc > 250 ? null : fc,
        cadence: cad === undefined || cad < 20 || cad > 300 ? null : cad,
      });
    } else if (def.globale === MESSAGE_SESSION) {
      sessions.set(valeurs.get(2) ?? -1, valeurs);
    }
  };

  while (pos < fin) {
    const entete = octets[pos] ?? 0;
    pos++;
    if (entete & 0x80) {
      // En-tête compressé : type local sur les bits 5-6, décalage d'horodatage sur les bits 0-4.
      const def = definitions.get((entete >> 5) & 0x03);
      if (!def) throw new RangeError('Message FIT sans définition locale.');
      const { valeurs, fin: suite } = lireChamps(vue, pos, def, fin);
      const decalage = entete & 0x1f;
      if (dernierTs !== undefined) {
        const bas = dernierTs & 0x1f;
        dernierTs = (dernierTs - bas + decalage + (decalage < bas ? 0x20 : 0)) >>> 0;
      }
      valeurs.set(253, dernierTs);
      traiter(def, valeurs);
      pos = suite;
      continue;
    }
    const local = entete & 0x0f;
    if (entete & 0x40) {
      // Définition : réservé, architecture (1 = gros-boutiste), numéro global, champs, puis champs de développeur.
      if (pos + 5 > fin) throw new RangeError('Définition FIT tronquée.');
      const grand = octets[pos + 1] === 1;
      const globale = grand ? vue.getUint16(pos + 2, false) : vue.getUint16(pos + 2, true);
      const nombreChamps = octets[pos + 4] ?? 0;
      const champs: ChampDef[] = [];
      let p = pos + 5;
      if (p + nombreChamps * 3 > fin) throw new RangeError('Définition FIT tronquée.');
      for (let i = 0; i < nombreChamps; i++) {
        champs.push({ num: octets[p] ?? 0, taille: octets[p + 1] ?? 0, base: octets[p + 2] ?? 0 });
        p += 3;
      }
      let tailleDev = 0;
      if (entete & 0x20) {
        if (p >= fin) throw new RangeError('Définition développeur FIT tronquée.');
        const nombreDev = octets[p] ?? 0;
        p++;
        if (p + nombreDev * 3 > fin) throw new RangeError('Définition développeur FIT tronquée.');
        for (let i = 0; i < nombreDev; i++) {
          tailleDev += octets[p + 1] ?? 0;
          p += 3;
        }
      }
      definitions.set(local, { grand, globale, champs, tailleDev });
      pos = p;
    } else {
      const def = definitions.get(local);
      if (!def) throw new RangeError('Message FIT sans définition locale.');
      const { valeurs, fin: suite } = lireChamps(vue, pos, def, fin);
      traiter(def, valeurs);
      pos = suite;
    }
  }
  return { points: nettoyerTrace(points), session: totauxDesSessions(sessions), tours };
}

function totauxDesSessions(sessions: ReadonlyMap<number, Map<number, Valeur>>): SessionFit {
  const total: SessionFit = {};
  const sports = new Set<number>();
  for (const valeurs of sessions.values()) {
    const dist = valeurs.get(9);
    const duree = valeurs.get(8);
    const sport = valeurs.get(5);
    const sousSport = valeurs.get(6);
    if (dist !== undefined) total.distanceM = (total.distanceM ?? 0) + dist / 100;
    if (duree !== undefined) total.dureeS = (total.dureeS ?? 0) + duree / 1000;
    if (sport !== undefined) {
      sports.add(sport);
      total.sport = sport;
    }
    if (sousSport !== undefined) total.sousSport = sousSport;
  }
  const debuts = [...sessions.keys()].filter((debut) => debut >= 0);
  if (debuts.length > 0) total.debut = new Date((EPOQUE_FIT_S + Math.min(...debuts)) * 1000).toISOString();
  if (sports.size > 1) {
    delete total.sport;
    delete total.sousSport;
    total.plusieursSports = true;
  }
  return total;
}
