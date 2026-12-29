/**
 * Analyse des données du fichier JSON avant leur import dans PostgreSQL (A2.5).
 *
 * Elle relève tout ce que la base refuserait (contrainte, type, clé étrangère) et tout ce qui serait perdu ou modifié
 * sans erreur visible : champ inconnu du schéma, doublon qu'une insertion « sans effet si déjà présent » écarterait,
 * caractère que l'écriture remplacerait, précision qu'une relecture tronquerait. Un seul problème bloque l'import.
 *
 * Les transformations sans perte (horodatage réécrit au format UTC, champ facultatif absent lu comme vide) ne bloquent
 * pas : elles sont comptées dans les remarques, pour que la personne qui migre les voie.
 *
 * Un rapport ne contient aucune valeur lue dans les données : ni courriel, ni pseudo, ni texte, ni empreinte de session.
 * Il désigne un enregistrement par sa collection, sa position et, quand c'est un identifiant technique, son identifiant.
 */
import { AGE_MAX_PERMIS, AGE_MIN_PERMIS, CODE_PAYS } from '@/lib/domain/age';
import { estContenuAvis } from '@/lib/domain/avis-incident';
import { FC_MAX, FC_MIN } from '@/lib/domain/consentements';
import { descriptionDe, NOMS_DECRITS, regleEnfreinte } from '../depots/decrites';
import {
  CHAMPS_COMMENTAIRE,
  COLLECTIONS,
  NOMS_COLLECTIONS,
  type Champs,
  type Nature,
  type NomCollection,
} from './schema';

export type RegleProbleme =
  | 'forme'
  | 'enregistrement'
  | 'champ-manquant'
  | 'champ-inconnu'
  | 'type'
  | 'caractere-nul'
  | 'substitut-isole'
  | 'horodatage-invalide'
  | 'precision-perdue'
  | 'date-invalide'
  | 'nombre-non-fini'
  | 'valeur-hors-liste'
  | 'doublon'
  | 'reference-absente'
  | 'meme-compte'
  | 'hors-bornes'
  | 'sans-accord'
  | 'incoherent';

export interface Probleme {
  collection: string;
  /** Position dans la collection (à partir de 0), ou null pour un problème de forme générale. */
  position: number | null;
  /** Identifiant technique de l'enregistrement, quand la collection en a un et qu'il est lisible. */
  id: string | null;
  champ: string | null;
  regle: RegleProbleme;
  message: string;
}

export type RegleRemarque = 'horodatage-reecrit' | 'champ-absent';

export interface Remarque {
  collection: string;
  champ: string;
  regle: RegleRemarque;
  nombre: number;
  message: string;
}

export type Effectifs = Record<NomCollection | 'commentaires' | 'bravos', number>;

export interface RapportAnalyse {
  effectifs: Effectifs;
  problemes: Probleme[];
  remarques: Remarque[];
}

const ISO_8601 = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2})(?:\.(\d+))?)?(?:Z|[+-](\d{2}):(\d{2}))$/;
const DATE_CALENDAIRE = /^(\d{4})-(\d{2})-(\d{2})$/;
/** Moitié de paire UTF-16 sans l'autre : l'écriture en UTF-8 la remplacerait par U+FFFD sans erreur. */
const SUBSTITUT_ISOLE = /[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/;

const LIBELLES_TYPE: Record<Nature['type'], string> = {
  texte: 'un texte',
  booleen: 'vrai ou faux',
  nombre: 'un nombre',
  horodatage: 'un horodatage ISO 8601 (texte)',
  date: 'une date AAAA-MM-JJ (texte)',
  liste: 'une valeur de la liste admise (texte)',
  objet: 'un objet JSON',
  identifiants: 'une liste de textes',
  commentaires: 'une liste de commentaires',
};

/** Calendrier grégorien proleptique, comme PostgreSQL ; l'an 0 n'existe pas. */
function dateReelle(annee: number, mois: number, jour: number): boolean {
  if (annee < 1 || mois < 1 || mois > 12 || jour < 1) return false;
  const bissextile = (annee % 4 === 0 && annee % 100 !== 0) || annee % 400 === 0;
  const jours = [31, bissextile ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][mois - 1] ?? 0;
  return jour <= jours;
}

type Examen = 'invalide' | 'precision' | 'canonique' | 'reecrit';

/**
 * Un horodatage doit avoir un fuseau explicite et désigner une date et une heure réelles (le moteur JavaScript accepte
 * le 30 février, pas PostgreSQL). Il est relu au format de toISOString() : s'il est écrit autrement, il est réécrit,
 * à instant égal ; une fraction plus fine que la milliseconde serait perdue.
 */
export function examinerHorodatage(valeur: string): Examen {
  const morceaux = ISO_8601.exec(valeur);
  if (!morceaux) return 'invalide';
  const [, annee, mois, jour, heure, minute, seconde = '00', fraction = '', heureFuseau, minuteFuseau] = morceaux;
  if (!dateReelle(Number(annee), Number(mois), Number(jour))) return 'invalide';
  if (Number(heure) > 23 || Number(minute) > 59 || Number(seconde) > 59) return 'invalide';
  if (heureFuseau !== undefined && (Number(heureFuseau) > 15 || Number(minuteFuseau) > 59)) return 'invalide';
  const instant = Date.parse(valeur);
  if (!Number.isFinite(instant)) return 'invalide';
  if (/[1-9]/.test(fraction.slice(3))) return 'precision';
  return new Date(instant).toISOString() === valeur ? 'canonique' : 'reecrit';
}

function dateValide(valeur: string): boolean {
  const morceaux = DATE_CALENDAIRE.exec(valeur);
  return morceaux !== null && dateReelle(Number(morceaux[1]), Number(morceaux[2]), Number(morceaux[3]));
}

function estObjet(valeur: unknown): valeur is Record<string, unknown> {
  return typeof valeur === 'object' && valeur !== null && !Array.isArray(valeur);
}

interface Contexte {
  collection: NomCollection;
  position: number;
  id: string | null;
}

class Analyse {
  readonly problemes: Probleme[] = [];
  private readonly remarques = new Map<string, Remarque>();

  probleme(contexte: Contexte | null, collection: string, champ: string | null, regle: RegleProbleme, message: string) {
    this.problemes.push({
      collection,
      position: contexte?.position ?? null,
      id: contexte?.id ?? null,
      champ,
      regle,
      message,
    });
  }

  remarque(collection: string, champ: string, regle: RegleRemarque) {
    const cle = `${collection}|${champ}|${regle}`;
    const existante = this.remarques.get(cle);
    if (existante) {
      existante.nombre += 1;
      return;
    }
    this.remarques.set(cle, {
      collection,
      champ,
      regle,
      nombre: 1,
      message:
        regle === 'horodatage-reecrit'
          ? 'Horodatage écrit autrement que toISOString() : il sera relu au format UTC canonique, au même instant.'
          : 'Champ facultatif absent : il sera importé vide (null).',
    });
  }

  listeRemarques(): Remarque[] {
    return [...this.remarques.values()];
  }

  /** Vérifie un texte destiné à une colonne text de PostgreSQL. */
  texte(contexte: Contexte, champ: string, valeur: string) {
    if (valeur.includes('\u0000')) {
      this.probleme(
        contexte,
        contexte.collection,
        champ,
        'caractere-nul',
        'Contient le caractère nul (U+0000), que PostgreSQL refuse dans un texte.',
      );
    }
    if (SUBSTITUT_ISOLE.test(valeur)) {
      this.probleme(
        contexte,
        contexte.collection,
        champ,
        'substitut-isole',
        "Contient une moitié de paire UTF-16 isolée : l'écriture la remplacerait par « � » sans erreur.",
      );
    }
  }

  valeur(contexte: Contexte, champ: string, nature: Nature, valeur: unknown) {
    const nul = 'nul' in nature && nature.nul === true;
    if (valeur === null && nul) return;
    const type = (attendu: string) =>
      this.probleme(
        contexte,
        contexte.collection,
        champ,
        'type',
        `Valeur attendue : ${attendu}${nul ? ' ou vide (null)' : ''}.`,
      );
    switch (nature.type) {
      case 'texte':
        if (typeof valeur !== 'string') return type(LIBELLES_TYPE.texte);
        return this.texte(contexte, champ, valeur);
      case 'booleen':
        if (typeof valeur !== 'boolean') type(LIBELLES_TYPE.booleen);
        return;
      case 'nombre':
        if (typeof valeur !== 'number') return type(LIBELLES_TYPE.nombre);
        if (!Number.isFinite(valeur)) {
          this.probleme(contexte, contexte.collection, champ, 'nombre-non-fini', 'Nombre infini ou indéfini.');
        }
        return;
      case 'horodatage': {
        if (typeof valeur !== 'string') return type(LIBELLES_TYPE.horodatage);
        const examen = examinerHorodatage(valeur);
        if (examen === 'invalide') {
          this.probleme(
            contexte,
            contexte.collection,
            champ,
            'horodatage-invalide',
            'Horodatage invalide : ISO 8601 avec fuseau attendu (par exemple 2026-12-13T00:49:24.123Z), à une date et une heure réelles.',
          );
        } else if (examen === 'precision') {
          this.probleme(
            contexte,
            contexte.collection,
            champ,
            'precision-perdue',
            'Horodatage plus précis que la milliseconde : la fraction serait perdue à la relecture.',
          );
        } else if (examen === 'reecrit') {
          this.remarque(contexte.collection, champ.replace(/\[\d+\]/g, '[]'), 'horodatage-reecrit');
        }
        return;
      }
      case 'date':
        if (typeof valeur !== 'string') return type(LIBELLES_TYPE.date);
        if (!dateValide(valeur)) {
          this.probleme(
            contexte,
            contexte.collection,
            champ,
            'date-invalide',
            'Date invalide : AAAA-MM-JJ attendu, à une date réelle (an 1 à 9999).',
          );
        }
        return;
      case 'liste':
        if (typeof valeur !== 'string') return type(LIBELLES_TYPE.liste);
        if (!nature.valeurs.includes(valeur)) {
          this.probleme(
            contexte,
            contexte.collection,
            champ,
            'valeur-hors-liste',
            `Valeur hors de la liste admise par la base : ${nature.valeurs.join(', ')}.`,
          );
        }
        return;
      case 'objet':
        // Colonne json : le texte JSON est gardé tel quel (y compris \u0000 et les moitiés de paire échappées).
        if (!estObjet(valeur)) type(LIBELLES_TYPE.objet);
        return;
      case 'identifiants':
        if (!Array.isArray(valeur) || !valeur.every((v) => typeof v === 'string')) {
          return type(LIBELLES_TYPE.identifiants);
        }
        valeur.forEach((v: string, rang) => this.texte(contexte, `${champ}[${rang}]`, v));
        return;
      case 'commentaires':
        if (!Array.isArray(valeur)) return type(LIBELLES_TYPE.commentaires);
        valeur.forEach((commentaire: unknown, rang) =>
          this.enregistrement(contexte, CHAMPS_COMMENTAIRE, commentaire, `${champ}[${rang}].`),
        );
        return;
    }
  }

  /** Champs présents, manquants et inconnus d'un enregistrement ; renvoie faux s'il n'est pas un objet. */
  enregistrement(contexte: Contexte, champs: Champs, brut: unknown, prefixe = ''): brut is Record<string, unknown> {
    if (!estObjet(brut)) {
      this.probleme(
        contexte,
        contexte.collection,
        prefixe === '' ? null : prefixe.slice(0, -1),
        'enregistrement',
        "L'enregistrement n'est pas un objet.",
      );
      return false;
    }
    for (const [nom, nature] of Object.entries(champs)) {
      if (!(nom in brut) || brut[nom] === undefined) {
        if ('nul' in nature && nature.nul === true) {
          this.remarque(contexte.collection, `${prefixe.replace(/\[\d+\]/g, '[]')}${nom}`, 'champ-absent');
        } else {
          this.probleme(
            contexte,
            contexte.collection,
            `${prefixe}${nom}`,
            'champ-manquant',
            'Champ obligatoire absent.',
          );
        }
        continue;
      }
      this.valeur(contexte, `${prefixe}${nom}`, nature, brut[nom]);
    }
    for (const nom of Object.keys(brut)) {
      if (!(nom in champs)) {
        this.probleme(
          contexte,
          contexte.collection,
          `${prefixe}${nom}`,
          'champ-inconnu',
          "Champ inconnu du schéma : il serait perdu à l'import.",
        );
      }
    }
    return true;
  }
}

function texteOuNull(valeur: unknown): string | null {
  return typeof valeur === 'string' ? valeur : null;
}

/** Relève les doublons d'une clé : la première occurrence garde sa place, les suivantes sont signalées. */
class Unicite {
  private readonly vues = new Map<string, number>();
  private readonly analyse: Analyse;
  private readonly champ: string;
  private readonly message: (premiere: number) => string;

  // Champs déclarés à part : Node retire les types sans compiler, et refuse les propriétés de paramètre.
  constructor(analyse: Analyse, champ: string, message: (premiere: number) => string) {
    this.analyse = analyse;
    this.champ = champ;
    this.message = message;
  }

  verifier(contexte: Contexte, valeurs: readonly unknown[]) {
    if (!valeurs.every((v) => typeof v === 'string' || typeof v === 'number')) return;
    const cle = JSON.stringify(valeurs);
    const premiere = this.vues.get(cle);
    if (premiere === undefined) {
      this.vues.set(cle, contexte.position);
      return;
    }
    this.analyse.probleme(contexte, contexte.collection, this.champ, 'doublon', this.message(premiere));
  }
}

/**
 * Analyse un contenu lu dans donnees.json. Le résultat ne bloque rien par lui-même : migrerVersPostgres et
 * ecrireDonneesJson refusent d'écrire tant qu'il reste un problème.
 */
export function analyserDonnees(donnees: unknown): RapportAnalyse {
  const analyse = new Analyse();
  const effectifs = Object.fromEntries([...NOMS_COLLECTIONS, 'commentaires', 'bravos'].map((n) => [n, 0])) as Effectifs;

  if (!estObjet(donnees) || donnees.version !== 1) {
    analyse.probleme(null, 'donnees', 'version', 'forme', 'Les données doivent être un objet de version 1.');
    return { effectifs, problemes: analyse.problemes, remarques: [] };
  }
  for (const cle of Object.keys(donnees)) {
    if (cle !== 'version' && !(NOMS_COLLECTIONS as string[]).includes(cle)) {
      analyse.probleme(null, 'donnees', cle, 'forme', "Collection inconnue du schéma : elle serait perdue à l'import.");
    }
  }

  const collections = {} as Record<NomCollection, Record<string, unknown>[]>;
  for (const nom of NOMS_COLLECTIONS) {
    const description = COLLECTIONS[nom];
    const brute = donnees[nom];
    collections[nom] = [];
    if (brute === undefined && 'facultative' in description) continue;
    if (!Array.isArray(brute)) {
      analyse.probleme(null, nom, null, 'forme', 'La collection doit être une liste.');
      continue;
    }
    effectifs[nom] = brute.length;
    brute.forEach((enregistrement: unknown, position) => {
      const id =
        description.identifiant && estObjet(enregistrement)
          ? texteOuNull(enregistrement[description.identifiant])
          : null;
      const contexte: Contexte = { collection: nom, position, id };
      if (analyse.enregistrement(contexte, description.champs, enregistrement)) {
        collections[nom].push(enregistrement);
      } else {
        collections[nom].push({});
      }
    });
  }

  verifierUnicites(analyse, collections);
  verifierReferences(analyse, collections, effectifs);
  verifierContraintesPartielles(analyse, collections);
  verifierSortiesDeSource(analyse, collections);
  verifierTablesDecrites(analyse, collections);

  return { effectifs, problemes: analyse.problemes, remarques: analyse.listeRemarques() };
}

function contexteDe(nom: NomCollection, position: number, enregistrement: Record<string, unknown>): Contexte {
  const identifiant = COLLECTIONS[nom].identifiant;
  return { collection: nom, position, id: identifiant ? texteOuNull(enregistrement[identifiant]) : null };
}

function verifierUnicites(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  for (const nom of NOMS_COLLECTIONS) {
    for (const groupe of COLLECTIONS[nom].uniques) {
      const unicite = new Unicite(
        analyse,
        groupe.join('+'),
        (premiere) => `Déjà présent à la position ${premiere} (unicité de ${groupe.join(' + ')} dans la base).`,
      );
      collections[nom].forEach((enregistrement, position) =>
        unicite.verifier(
          contexteDe(nom, position, enregistrement),
          groupe.map((champ) => enregistrement[champ]),
        ),
      );
    }
  }

  // Les commentaires ont un identifiant unique dans toute la base ; un bravo est unique par sortie.
  const commentaires = new Map<string, string>();
  collections.sorties.forEach((sortie, position) => {
    const contexte = contexteDe('sorties', position, sortie);
    if (Array.isArray(sortie.commentaires)) {
      sortie.commentaires.forEach((commentaire: unknown, rang) => {
        const id = estObjet(commentaire) ? texteOuNull(commentaire.id) : null;
        if (id === null) return;
        const premier = commentaires.get(id);
        if (premier === undefined) {
          commentaires.set(id, `sortie en position ${position}, commentaire ${rang}`);
          return;
        }
        analyse.probleme(
          contexte,
          'sorties',
          `commentaires[${rang}].id`,
          'doublon',
          `Identifiant de commentaire déjà utilisé (${premier}) : il est unique dans toute la base.`,
        );
      });
    }
    if (Array.isArray(sortie.bravos)) {
      const vus = new Map<unknown, number>();
      sortie.bravos.forEach((usagerId: unknown, rang) => {
        const premier = vus.get(usagerId);
        if (premier === undefined) {
          vus.set(usagerId, rang);
          return;
        }
        analyse.probleme(
          contexte,
          'sorties',
          `bravos[${rang}]`,
          'doublon',
          `Bravo déjà donné par le même compte (rang ${premier}) : la base l'écarterait sans erreur.`,
        );
      });
    }
  });
}

function verifierReferences(
  analyse: Analyse,
  collections: Record<NomCollection, Record<string, unknown>[]>,
  effectifs: Effectifs,
) {
  const comptes = new Set(collections.usagers.map((u) => u.id).filter((id) => typeof id === 'string'));
  const absent = (contexte: Contexte, champ: string) =>
    analyse.probleme(
      contexte,
      contexte.collection,
      champ,
      'reference-absente',
      'Désigne un compte absent des données : la base refuserait cette référence.',
    );

  for (const nom of NOMS_COLLECTIONS) {
    collections[nom].forEach((enregistrement, position) => {
      const contexte = contexteDe(nom, position, enregistrement);
      for (const champ of COLLECTIONS[nom].comptes) {
        const valeur = enregistrement[champ];
        if (typeof valeur === 'string' && !comptes.has(valeur)) absent(contexte, champ);
      }
    });
  }

  // Un message « avis-incident » désigne un avis de la collection avisIncidents (clé étrangère de la base).
  const avis = new Set(collections.avisIncidents.map((a) => a.id).filter((id) => typeof id === 'string'));
  collections.courriels.forEach((courriel, position) => {
    if (typeof courriel.avisId === 'string' && !avis.has(courriel.avisId)) {
      analyse.probleme(
        contexteDe('courriels', position, courriel),
        'courriels',
        'avisId',
        'reference-absente',
        'Désigne un avis d’incident absent des données : la base refuserait cette référence.',
      );
    }
  });

  collections.sorties.forEach((sortie, position) => {
    const contexte = contexteDe('sorties', position, sortie);
    if (Array.isArray(sortie.bravos)) {
      effectifs.bravos += sortie.bravos.length;
      sortie.bravos.forEach((usagerId: unknown, rang) => {
        if (typeof usagerId === 'string' && !comptes.has(usagerId)) absent(contexte, `bravos[${rang}]`);
      });
    }
    if (Array.isArray(sortie.commentaires)) {
      effectifs.commentaires += sortie.commentaires.length;
      sortie.commentaires.forEach((commentaire: unknown, rang) => {
        const auteurId = estObjet(commentaire) ? commentaire.auteurId : undefined;
        if (typeof auteurId === 'string' && !comptes.has(auteurId)) absent(contexte, `commentaires[${rang}].auteurId`);
      });
    }
  });
}

/**
 * Socle des sorties (migrations 0021 et 0022) : un fuseau accompagne une heure de départ ; un connecteur, son
 * identifiant et sa version vont ensemble, et une activité d'un connecteur n'existe qu'une fois par personne.
 */
function verifierSortiesDeSource(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  const externes = new Unicite(
    analyse,
    'sourceExterne+identifiantExterne',
    (premiere) => `Activité du connecteur déjà présente à la position ${premiere} : la base n'en admet qu'une.`,
  );
  collections.sorties.forEach((sortie, position) => {
    const contexte = contexteDe('sorties', position, sortie);
    if (typeof sortie.fuseau === 'string' && sortie.debutLe === null) {
      analyse.probleme(contexte, 'sorties', 'fuseau', 'incoherent', 'Un fuseau accompagne une heure de départ.');
    }
    if ((typeof sortie.sourceExterne === 'string') !== (typeof sortie.identifiantExterne === 'string')) {
      analyse.probleme(
        contexte,
        'sorties',
        'identifiantExterne',
        'incoherent',
        'Un connecteur et l’identifiant qu’il donne vont ensemble.',
      );
    }
    if (typeof sortie.versionSource === 'string' && sortie.sourceExterne === null) {
      analyse.probleme(contexte, 'sorties', 'versionSource', 'incoherent', 'Une version vient d’un connecteur.');
    }
    externes.verifier(contexte, [sortie.auteurId, sortie.sourceExterne, sortie.identifiantExterne]);
  });
}

/** Tables décrites : références, unicités partielles et cohérence, d'après leur description. */
function verifierTablesDecrites(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  const connus = (nom: NomCollection) => new Set(collections[nom].map((ligne) => ligne.id));
  for (const nom of NOMS_DECRITS) {
    const description = descriptionDe(nom);
    for (const [champ, reference] of Object.entries(description.references ?? {})) {
      // Les comptes absents sont déjà relevés avec ceux des autres collections.
      if (!reference || reference.vers === 'usagers') continue;
      const cibles = connus(reference.vers);
      collections[nom].forEach((ligne, position) => {
        if (typeof ligne[champ] !== 'string' || cibles.has(ligne[champ])) return;
        analyse.probleme(
          contexteDe(nom, position, ligne),
          nom,
          champ,
          'reference-absente',
          `Désigne une ligne absente de « ${reference.vers} » : la base refuserait cette référence.`,
        );
      });
    }
    for (const { nom: contrainte, champs, si } of description.uniques ?? []) {
      if (!si) continue;
      const unicite = new Unicite(
        analyse,
        champs.join('+'),
        (premiere) => `Déjà présent à la position ${premiere} (contrainte ${contrainte} de la base).`,
      );
      collections[nom].forEach((ligne, position) => {
        if (!si(ligne)) return;
        unicite.verifier(
          contexteDe(nom, position, ligne),
          champs.map((champ) => ligne[champ]),
        );
      });
    }
    collections[nom].forEach((ligne, position) => {
      // Un champ absent ou d'un autre type est déjà signalé : la cohérence ne se juge que sur une ligne complète.
      if (Object.keys(description.champs).some((champ) => ligne[champ] === undefined)) return;
      const contexte = contexteDe(nom, position, ligne);
      if (analyse.problemes.some((p) => p.collection === nom && p.position === position)) return;
      const regle = regleEnfreinte(description, ligne);
      if (regle === null) return;
      analyse.probleme(
        contexte,
        nom,
        null,
        'incoherent',
        `La contrainte « ${regle} » de la base refuserait cette ligne.`,
      );
    });
  }
}

function verifierContraintesPartielles(
  analyse: Analyse,
  collections: Record<NomCollection, Record<string, unknown>[]>,
) {
  const ouvertes = new Unicite(
    analyse,
    'athleteId',
    (premiere) =>
      `Deuxième affectation proposée ou active pour le même compte athlète (première en position ${premiere}) : la base n'en admet qu'une.`,
  );
  collections.affectations.forEach((affectation, position) => {
    const contexte = contexteDe('affectations', position, affectation);
    if (typeof affectation.coachId === 'string' && affectation.coachId === affectation.athleteId) {
      analyse.probleme(
        contexte,
        'affectations',
        'coachId+athleteId',
        'meme-compte',
        'Le coach et le compte athlète sont le même compte : la base le refuse.',
      );
    }
    if (affectation.statut === 'proposee' || affectation.statut === 'active') {
      ouvertes.verifier(contexte, [affectation.athleteId]);
    }
  });

  const signalementsOuverts = new Unicite(
    analyse,
    'signaleParId+cibleType+cibleId',
    (premiere) =>
      `Deuxième signalement ouvert de la même personne sur la même cible (premier en position ${premiere}) : la base n'en admet qu'un.`,
  );
  collections.signalements.forEach((signalement, position) => {
    // Comme dans la base : un signalement sans auteur (compte supprimé) n'entre pas dans cette contrainte.
    if (signalement.statut !== 'ouvert' || signalement.signaleParId === null) return;
    signalementsOuverts.verifier(contexteDe('signalements', position, signalement), [
      signalement.signaleParId,
      signalement.cibleType,
      signalement.cibleId,
    ]);
  });

  verifierConformite(analyse, collections);
  verifierModeration(analyse, collections);
  verifierChangementAdresse(analyse, collections);
  verifierSecondFacteur(analyse, collections);
  verifierAvisIncidents(analyse, collections);
}

/**
 * Règles de conformité (C1). Les bornes (« hors-bornes ») sont celles de la migration 0003 : la base refuserait
 * chacune de ces valeurs. « sans-accord » vient des règles de l'application : une fréquence cardiaque ne se garde que
 * sur un fichier importé, par une personne dont l'accord « sante » est actif ; l'importer sans cet accord ferait
 * entrer dans la base une donnée de santé que l'application n'aurait jamais gardée.
 */
function verifierConformite(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  const horsBornes = (contexte: Contexte, champ: string, message: string) =>
    analyse.probleme(contexte, contexte.collection, champ, 'hors-bornes', message);
  const accordSanteActif = new Set(
    collections.consentements
      .filter((c) => c.type === 'sante' && c.retireLe === null && typeof c.usagerId === 'string')
      .map((c) => c.usagerId as string),
  );

  collections.usagers.forEach((usager, position) => {
    const contexte = contexteDe('usagers', position, usager);
    const age = usager.ageMinimum;
    if (typeof age === 'number' && !(Number.isInteger(age) && age >= AGE_MIN_PERMIS && age <= AGE_MAX_PERMIS)) {
      horsBornes(
        contexte,
        'ageMinimum',
        `Âge minimal attendu : un entier de ${AGE_MIN_PERMIS} à ${AGE_MAX_PERMIS} ans.`,
      );
    }
    if (typeof usager.pays === 'string' && !CODE_PAYS.test(usager.pays)) {
      horsBornes(
        contexte,
        'pays',
        'Code de pays non conforme (attendu : code ISO à deux lettres, subdivision ou AUTRE).',
      );
    }
  });

  collections.sorties.forEach((sortie, position) => {
    const contexte = contexteDe('sorties', position, sortie);
    for (const champ of ['fcMoyenne', 'fcMax'] as const) {
      const valeur = sortie[champ];
      if (typeof valeur === 'number' && !(Number.isInteger(valeur) && valeur >= FC_MIN && valeur <= FC_MAX)) {
        horsBornes(
          contexte,
          champ,
          `Fréquence cardiaque attendue : un entier de ${FC_MIN} à ${FC_MAX} battements par minute.`,
        );
      }
    }
    if (typeof sortie.rpe === 'number' && !(Number.isInteger(sortie.rpe) && sortie.rpe >= 1 && sortie.rpe <= 10)) {
      horsBornes(contexte, 'rpe', 'Effort ressenti attendu : un entier de 1 à 10, ou vide.');
    }
    if (typeof sortie.fcMoyenne === 'number' && typeof sortie.fcMax === 'number' && sortie.fcMax < sortie.fcMoyenne) {
      horsBornes(contexte, 'fcMax', 'Fréquence cardiaque maximale inférieure à la moyenne.');
    }
    const champFc =
      typeof sortie.fcMoyenne === 'number' ? 'fcMoyenne' : typeof sortie.fcMax === 'number' ? 'fcMax' : null;
    if (champFc === null) return;
    if (sortie.origine !== 'fichier') {
      analyse.probleme(
        contexte,
        'sorties',
        champFc,
        'sans-accord',
        'Fréquence cardiaque sur une sortie qui ne vient pas d’un fichier importé.',
      );
    } else if (typeof sortie.auteurId === 'string' && !accordSanteActif.has(sortie.auteurId)) {
      analyse.probleme(
        contexte,
        'sorties',
        champFc,
        'sans-accord',
        'Fréquence cardiaque gardée sans accord « sante » actif de la personne.',
      );
    }
  });

  const accordsActifs = new Unicite(
    analyse,
    'usagerId+type',
    (premiere) =>
      `Deuxième accord actif du même type pour le même compte (premier en position ${premiere}) : la base n'en admet qu'un.`,
  );
  collections.consentements.forEach((consentement, position) => {
    const contexte = contexteDe('consentements', position, consentement);
    const { accordeLe, retireLe, causeFin } = consentement;
    if (typeof accordeLe === 'string' && typeof retireLe === 'string' && Date.parse(retireLe) < Date.parse(accordeLe)) {
      horsBornes(contexte, 'retireLe', "Retrait antérieur à l'accord.");
    }
    if (retireLe === null) accordsActifs.verifier(contexte, [consentement.usagerId, consentement.type]);
    if (retireLe === null && (causeFin === 'retrait' || causeFin === 'renouvellement')) {
      horsBornes(contexte, 'causeFin', 'Un accord encore actif ne peut pas avoir de cause de fermeture.');
    }
  });
}

/**
 * Modération motivée (C2) : contraintes des migrations 0004 et 0007. Un signalement porte une date de fermeture si et
 * seulement s'il est fermé, et jamais avant sa création ; une décision a des dates et des textes cohérents avec son
 * état et sa contestation ; un seul contenu n'a qu'une décision en vigueur (un profil peut en avoir plusieurs) ; une
 * décision sur un profil vise le compte de son auteur, sans sortie, avec au moins une mesure et des textes cohérents
 * avec ses mesures. Un champ absent ou mal typé est déjà signalé par la vérification des champs : il n'est pas compté
 * deux fois ici.
 */
function verifierModeration(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  const signaler = (contexte: Contexte, champ: string, regle: RegleProbleme, message: string) =>
    analyse.probleme(contexte, contexte.collection, champ, regle, message);
  const avant = (a: unknown, b: unknown) =>
    typeof a === 'string' && typeof b === 'string' && Date.parse(a) < Date.parse(b);
  const datesLisibles = (...valeurs: unknown[]) => valeurs.every((v) => v === null || typeof v === 'string');
  const textesLisibles = (...valeurs: unknown[]) => valeurs.every((v) => typeof v === 'string');

  collections.signalements.forEach((g, position) => {
    const contexte = contexteDe('signalements', position, g);
    if (!datesLisibles(g.fermeLe) || typeof g.statut !== 'string') return;
    if ((g.statut === 'ouvert') !== (g.fermeLe === null)) {
      signaler(
        contexte,
        'fermeLe',
        'incoherent',
        'Un signalement ouvert n’a pas de date de fermeture ; un signalement fermé en a une.',
      );
    }
    if (avant(g.fermeLe, g.creeLe))
      signaler(contexte, 'fermeLe', 'hors-bornes', 'Fermeture antérieure au signalement.');
  });

  const enVigueur = new Unicite(
    analyse,
    'cibleType+cibleId',
    (premiere) =>
      `Deuxième décision en vigueur sur le même contenu (première en position ${premiere}) : la base n'en admet qu'une.`,
  );
  collections.decisions.forEach((x, position) => {
    const contexte = contexteDe('decisions', position, x);
    if (x.cibleType === 'sortie' && typeof x.sortieId === 'string' && x.sortieId !== x.cibleId) {
      signaler(contexte, 'sortieId', 'incoherent', 'Décision sur une sortie : sortieId doit désigner cette sortie.');
    }
    verifierMesuresProfil(x, contexte, signaler);
    if (x.explication === '') {
      signaler(contexte, 'explication', 'hors-bornes', 'Explication vide : la base exige un exposé des motifs.');
    }
    if (datesLisibles(x.leveeLe) && typeof x.etat === 'string') {
      if ((x.etat === 'levee') !== (x.leveeLe !== null)) {
        signaler(
          contexte,
          'leveeLe',
          'incoherent',
          'Une décision levée a une date de levée ; une décision en vigueur n’en a pas.',
        );
      }
      if (avant(x.leveeLe, x.decideLe)) signaler(contexte, 'leveeLe', 'hors-bornes', 'Levée antérieure à la décision.');
    }
    if (datesLisibles(x.contesteLe) && textesLisibles(x.contestation, x.contestationTexte)) {
      const contestee = x.contestation !== 'aucune';
      if (contestee !== (x.contesteLe !== null) || contestee !== (x.contestationTexte !== '')) {
        signaler(
          contexte,
          'contestation',
          'incoherent',
          'Une contestation a une date et un texte ; sans contestation, ni date ni texte.',
        );
      }
      if (avant(x.contesteLe, x.decideLe)) {
        signaler(contexte, 'contesteLe', 'hors-bornes', 'Contestation antérieure à la décision.');
      }
    }
    if (datesLisibles(x.reponduLe) && textesLisibles(x.contestation, x.reponse)) {
      const repondue = x.contestation === 'acceptee' || x.contestation === 'rejetee';
      if (repondue !== (x.reponduLe !== null) || repondue !== (x.reponse !== '')) {
        signaler(
          contexte,
          'reponse',
          'incoherent',
          'Une contestation acceptée ou rejetée a une réponse datée ; sinon, ni réponse ni date.',
        );
      }
      if (avant(x.reponduLe, x.contesteLe)) {
        signaler(contexte, 'reponduLe', 'hors-bornes', 'Réponse antérieure à la contestation.');
      }
    }
    if (x.contestation === 'acceptee' && x.etat === 'en-vigueur') {
      signaler(contexte, 'etat', 'incoherent', 'Contestation acceptée : la décision doit être levée.');
    }
    if (x.etat === 'en-vigueur' && x.cibleType !== 'membre') enVigueur.verifier(contexte, [x.cibleType, x.cibleId]);
  });
}

/** Décision sur un profil (migration 0007) : les contraintes de la base, une à une. */
function verifierMesuresProfil(
  x: Record<string, unknown>,
  contexte: Contexte,
  signaler: (contexte: Contexte, champ: string, regle: RegleProbleme, message: string) => void,
) {
  if (typeof x.cibleType !== 'string') return;
  const profil = x.cibleType === 'membre';
  if ((x.sortieId === null || typeof x.sortieId === 'string') && profil !== (x.sortieId === null)) {
    signaler(
      contexte,
      'sortieId',
      'incoherent',
      'Une décision sur un profil ne vise aucune sortie ; une décision sur un contenu vise sa sortie.',
    );
  }
  if (profil && typeof x.cibleId === 'string' && typeof x.auteurId === 'string' && x.cibleId !== x.auteurId) {
    signaler(contexte, 'cibleId', 'incoherent', 'Une décision sur un profil vise le compte de son auteur.');
  }
  const { pseudoRemplace, ancienPseudo, pseudoAttribue, presentationRetiree, anciennePresentation } = x;
  if (typeof pseudoRemplace !== 'boolean' || typeof presentationRetiree !== 'boolean') return;
  if (profil !== (pseudoRemplace || presentationRetiree)) {
    signaler(
      contexte,
      'pseudoRemplace',
      'incoherent',
      'Une décision sur un profil prend au moins une mesure ; une décision sur un contenu n’en prend aucune.',
    );
  }
  if (typeof ancienPseudo === 'string' && typeof pseudoAttribue === 'string') {
    if (pseudoRemplace !== (pseudoAttribue !== '') || (!pseudoRemplace && ancienPseudo !== '')) {
      signaler(
        contexte,
        'pseudoAttribue',
        'incoherent',
        'Un pseudo remplacé a son pseudo attribué ; sans remplacement, ni pseudo attribué ni pseudo retiré.',
      );
    }
    if (pseudoRemplace && x.etat === 'en-vigueur' && ancienPseudo === '') {
      signaler(
        contexte,
        'ancienPseudo',
        'incoherent',
        'Le pseudo retiré reste connu tant que la décision est en vigueur.',
      );
    }
  }
  if (typeof anciennePresentation === 'string' && !presentationRetiree && anciennePresentation !== '') {
    signaler(
      contexte,
      'anciennePresentation',
      'incoherent',
      'Sans présentation retirée, aucun texte de présentation n’est gardé.',
    );
  }
}

/**
 * Second facteur (migration 0009) : secret et codes ensemble, ou rien. La date d'activation n'existe qu'avec un secret.
 */
function verifierSecondFacteur(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  collections.usagers.forEach((usager, position) => {
    const contexte = contexteDe('usagers', position, usager);
    const { secondFacteurSecret, secondFacteurCodes, secondFacteurActiveLe, secondFacteurDernierPas } = usager;
    if (
      secondFacteurSecret === undefined &&
      secondFacteurCodes === undefined &&
      secondFacteurActiveLe === undefined &&
      secondFacteurDernierPas === undefined
    ) {
      return;
    }
    const secret = typeof secondFacteurSecret === 'string';
    const codes = typeof secondFacteurCodes === 'string';
    if (
      secret !== codes ||
      (typeof secondFacteurActiveLe === 'string' && !secret) ||
      (typeof secondFacteurDernierPas === 'number' && !secret)
    ) {
      analyse.probleme(
        contexte,
        contexte.collection,
        'secondFacteurSecret',
        'incoherent',
        'Le second facteur a un secret et des codes ensemble, ou rien. Il ne s’active qu’avec ce secret.',
      );
    }
  });
}

/**
 * Changement d'adresse (migration 0005) : une demande en cours a une adresse et une date, ou ni l'une ni l'autre ; la
 * nouvelle adresse diffère de celle du compte ; seul l'avis envoyé à l'ancienne adresse garde un destinataire dans la
 * file. La base refuserait chacun de ces cas.
 */
function verifierChangementAdresse(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  const incoherent = (contexte: Contexte, champ: string, message: string) =>
    analyse.probleme(contexte, contexte.collection, champ, 'incoherent', message);
  collections.usagers.forEach((usager, position) => {
    const contexte = contexteDe('usagers', position, usager);
    const { courrielEnAttente, courrielEnAttenteLe } = usager;
    if (courrielEnAttente === undefined || courrielEnAttenteLe === undefined) return;
    if ((courrielEnAttente === null) !== (courrielEnAttenteLe === null)) {
      incoherent(
        contexte,
        'courrielEnAttenteLe',
        'Une demande de changement d’adresse a une adresse et une date ; sans demande, ni l’une ni l’autre.',
      );
    }
    if (typeof courrielEnAttente === 'string' && courrielEnAttente === usager.courriel) {
      incoherent(contexte, 'courrielEnAttente', 'La nouvelle adresse en attente est déjà celle du compte.');
    }
  });
  collections.courriels.forEach((courriel, position) => {
    if (
      typeof courriel.destinataire === 'string' &&
      courriel.modele !== 'adresse-modifiee' &&
      courriel.modele !== 'adresse-retablie'
    ) {
      incoherent(
        contexteDe('courriels', position, courriel),
        'destinataire',
        'Seuls les avis de changement (adresse-modifiee) et de rétablissement (adresse-retablie) gardent un destinataire.',
      );
    }
  });
  collections.jetons.forEach((jeton, position) => {
    if (jeton.courrielARetablir === undefined) return;
    if ((jeton.type === 'retablissement-adresse') !== (typeof jeton.courrielARetablir === 'string')) {
      incoherent(
        contexteDe('jetons', position, jeton),
        'courrielARetablir',
        'Un lien de rétablissement (retablissement-adresse) garde l’adresse qu’il rétablit ; aucun autre jeton n’en garde.',
      );
    }
  });
}

/**
 * Avis d'incident (migration 0006) : un avis envoyé a une date d'envoi, postérieure à sa préparation, et un nombre de
 * messages entier ; une version préparée n'a ni l'un ni l'autre. Seule une version préparée pour des comptes choisis
 * garde une liste de comptes. Le texte compte deux langues (fr, en) de six rubriques non vides. Seuls les messages
 * « avis-incident » désignent un avis, et chacun en désigne un. La base refuserait chacun de ces cas, sauf la forme du
 * texte, que l'application ne saurait pas envoyer.
 */
function verifierAvisIncidents(analyse: Analyse, collections: Record<NomCollection, Record<string, unknown>[]>) {
  const signaler = (contexte: Contexte, champ: string, regle: RegleProbleme, message: string) =>
    analyse.probleme(contexte, contexte.collection, champ, regle, message);
  collections.avisIncidents.forEach((avis, position) => {
    const contexte = contexteDe('avisIncidents', position, avis);
    const { statut, cible, envoyeLe, nombre, destinataires } = avis;
    if (typeof statut === 'string' && (envoyeLe === null || typeof envoyeLe === 'string')) {
      if ((statut === 'envoye') !== (envoyeLe !== null) || (statut === 'envoye') !== (nombre !== null)) {
        signaler(
          contexte,
          'statut',
          'incoherent',
          'Un avis envoyé a une date d’envoi et un nombre de messages ; une version préparée n’a ni l’un ni l’autre.',
        );
      }
    }
    if (
      typeof envoyeLe === 'string' &&
      typeof avis.creeLe === 'string' &&
      Date.parse(envoyeLe) < Date.parse(avis.creeLe)
    ) {
      signaler(contexte, 'envoyeLe', 'hors-bornes', 'Envoi antérieur à la préparation de l’avis.');
    }
    if (typeof nombre === 'number' && !(Number.isInteger(nombre) && nombre >= 0)) {
      signaler(contexte, 'nombre', 'hors-bornes', 'Nombre de messages attendu : un entier positif ou nul.');
    }
    if (typeof statut === 'string' && typeof cible === 'string' && Array.isArray(destinataires)) {
      if ((statut === 'brouillon' && cible === 'choisis') !== destinataires.length > 0) {
        signaler(
          contexte,
          'destinataires',
          'incoherent',
          'Seule une version préparée pour des comptes choisis garde une liste de comptes, jamais vide.',
        );
      }
    }
    if (avis.contenu !== undefined && !estContenuAvis(avis.contenu)) {
      signaler(
        contexte,
        'contenu',
        'incoherent',
        'Le texte d’un avis compte deux langues (fr, en) de six rubriques non vides.',
      );
    }
  });
  collections.courriels.forEach((courriel, position) => {
    if (courriel.avisId === undefined) return;
    if ((courriel.modele === 'avis-incident') !== (typeof courriel.avisId === 'string')) {
      signaler(
        contexteDe('courriels', position, courriel),
        'avisId',
        'incoherent',
        'Un message « avis-incident » désigne son avis d’incident ; aucun autre message n’en désigne.',
      );
    }
  });
}
