import type { Locale } from '@/lib/i18n/locales';
import { NUTRIMENTS } from './nutrition-declaree';

/**
 * Liste d'étiquettes gardée par la personne, dans un fichier sur son appareil (docs/nutrition.md). Tout se passe dans le
 * navigateur : le site ne reçoit pas le fichier et n'en garde rien. Les valeurs y sont écrites telles que tapées : rien n'est
 * converti ni complété, et un champ vide reste vide, jamais zéro.
 */
export type NutrimentSaisi = (typeof NUTRIMENTS)[number];
export interface AlimentSaisi {
  nom: string;
  quantite: string;
  unite: 'g' | 'mL';
  base: string;
  valeurs: Partial<Record<NutrimentSaisi, string>>;
}

export const ALIMENTS_MAX = 20;
export const NOM_ALIMENT_MAX = 60;
/** Vingt aliments tiennent largement dedans ; au-delà, ce n'est pas une liste d'ici. */
export const LISTE_OCTETS_MAX = 64 * 1024;
const NOMBRE_MAX = 20;

/** Première ligne du fichier. Changer un mot rendrait illisibles les listes déjà enregistrées : en ajouter une, sans ôter celle-ci. */
const ENTETES: Record<Locale, string[]> = {
  fr: ['Aliment ou boisson', 'Quantité prise', 'Unité', 'Valeurs pour', 'Glucides (g)', 'Sucres (g)', 'Protéines (g)', 'Lipides (g)', 'Fibres (g)', 'Sodium (mg)'], // prettier-ignore
  en: ['Food or drink', 'Amount taken', 'Unit', 'Values for', 'Carbohydrates (g)', 'Sugars (g)', 'Protein (g)', 'Fat (g)', 'Fiber (g)', 'Sodium (mg)'], // prettier-ignore
};
/** Un tableur français attend le point-virgule, un tableur anglais la virgule. */
const SEPARATEUR: Record<Locale, string> = { fr: ';', en: ',' };

/** Un aliment dont rien n'est écrit n'est pas gardé ; « pour 100 » est proposé d'office, donc il ne compte pas. */
export const estVide = (a: AlimentSaisi) =>
  !a.nom.trim() && !a.quantite.trim() && NUTRIMENTS.every((n) => !a.valeurs[n]?.trim());

/** Un tableur prendrait « =… » ou « +… » pour une formule : une apostrophe l'en empêche, retirée à la lecture. */
const proteger = (texte: string) => (/^['=+\-@\t\r]/.test(texte) ? `'${texte}` : texte);
const liberer = (texte: string) => (/^'['=+\-@\t\r]/.test(texte) ? texte.slice(1) : texte);

export function ecrireListe(aliments: readonly AlimentSaisi[], langue: Locale): string {
  const separateur = SEPARATEUR[langue];
  const cellule = (brut: string) => {
    const texte = proteger(brut.trim());
    return /["\n\r]/.test(texte) || texte.includes(separateur) ? `"${texte.replaceAll('"', '""')}"` : texte;
  };
  const lignes = aliments
    .filter((a) => !estVide(a))
    .map((a) => [a.nom, a.quantite, a.unite, a.base, ...NUTRIMENTS.map((n) => a.valeurs[n] ?? '')].map(cellule));
  // La marque du début fait lire les accents correctement par les tableurs.
  return `\ufeff${[ENTETES[langue], ...lignes].map((l) => l.join(separateur)).join('\r\n')}\r\n`;
}

/** Cellules d'un texte CSV : guillemets, guillemets doublés et retours à la ligne entre guillemets compris. */
function decouper(texte: string, separateur: string): string[][] {
  const lignes: string[][] = [[]];
  let cellule = '';
  let entreGuillemets = false;
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (entreGuillemets) {
      if (c !== '"') cellule += c;
      else if (texte[i + 1] === '"') {
        cellule += c;
        i++;
      } else entreGuillemets = false;
    } else if (c === '"') entreGuillemets = true;
    else if (c === separateur || c === '\n') {
      lignes.at(-1)?.push(cellule);
      cellule = '';
      if (c === '\n') lignes.push([]);
    } else cellule += c;
  }
  lignes.at(-1)?.push(cellule);
  return lignes.filter((ligne) => ligne.some((texteCellule) => texteCellule.trim()));
}

export type RefusListe = 'illisible' | 'vide' | 'trop';
export type LectureListe = { ok: true; aliments: AlimentSaisi[] } | { ok: false; raison: RefusListe };

/**
 * Relit une liste enregistrée ici, dans l'une ou l'autre langue. Une seule cellule inattendue et tout est refusé : une liste
 * reprise à moitié passerait pour complète. Un nombre mal écrit est rendu tel quel : le formulaire le signale à sa place.
 */
export function lireListe(contenu: string): LectureListe {
  const texte = contenu.replace(/^\ufeff/, '').replace(/\r\n?/g, '\n');
  const premiere = (texte.split('\n', 1)[0] ?? '').replaceAll('"', '');
  const separateur = [';', ',', '\t'].find((s) => Object.values(ENTETES).some((e) => e.join(s) === premiere));
  if (!separateur) return { ok: false, raison: 'illisible' };
  const aliments: AlimentSaisi[] = [];
  for (const brutes of decouper(texte, separateur).slice(1)) {
    const [nom = '', quantite = '', unite = '', base = '', ...valeurs] = brutes.map((c) => liberer(c.trim()));
    if (
      brutes.length !== ENTETES.fr.length ||
      nom.length > NOM_ALIMENT_MAX ||
      (unite !== 'g' && unite !== 'mL') ||
      [quantite, base, ...valeurs].some((v) => v.length > NOMBRE_MAX)
    ) {
      return { ok: false, raison: 'illisible' };
    }
    aliments.push({
      nom,
      quantite,
      unite,
      base,
      valeurs: Object.fromEntries(NUTRIMENTS.map((n, i) => [n, valeurs[i] ?? ''])),
    });
  }
  if (aliments.length > ALIMENTS_MAX) return { ok: false, raison: 'trop' };
  const remplis = aliments.filter((a) => !estVide(a));
  return remplis.length ? { ok: true, aliments: remplis } : { ok: false, raison: 'vide' };
}
