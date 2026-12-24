/** Tables décrites sur le fichier JSON : mêmes refus et mêmes suites d'une suppression que la base. */
import type { Donnees } from '../modele';
import type { NomDecrit } from '../modele-decrit';
import {
  descriptionDe,
  exigerFiltre,
  NOMS_DECRITS,
  type Cible,
  type DepotsDecrits,
  type DepotTable,
  regleEnfreinte,
  type DescriptionLibre,
  type Filtre,
} from './decrites';
import { ErreurConflit } from './conflit';

type Ligne = Record<string, unknown>;

function lignesDe(d: Donnees, nom: NomDecrit): Ligne[] {
  const donnees = d as unknown as Record<string, Ligne[] | undefined>;
  return (donnees[nom] ??= []);
}

function remplacerLignes(d: Donnees, nom: NomDecrit, lignes: Ligne[]): void {
  (d as unknown as Record<string, Ligne[]>)[nom] = lignes;
}

function remplit(ligne: Ligne, filtre: Filtre<Ligne>): boolean {
  return Object.entries(filtre).every(([champ, critere]) => {
    if (critere === undefined) return true;
    const valeur = ligne[champ];
    if (Array.isArray(critere)) return critere.includes(valeur);
    if (critere !== null && typeof critere === 'object') {
      const { min, max } = critere as { min?: string | number; max?: string | number };
      const comparable = valeur as string | number | null;
      return (
        comparable !== null && (min === undefined || comparable >= min) && (max === undefined || comparable <= max)
      );
    }
    return valeur === critere;
  });
}

/** Nom de la première contrainte d'unicité que cette ligne enfreindrait, ou null. */
function conflitDe(description: DescriptionLibre, existantes: readonly Ligne[], ligne: Ligne): string | null {
  const contraintes = [{ nom: `${description.table}_pkey`, champs: description.cle }, ...(description.uniques ?? [])];
  for (const contrainte of contraintes) {
    const si = 'si' in contrainte ? contrainte.si : undefined;
    if (si && !si(ligne)) continue;
    // Comme dans la base, une valeur vide n'entre jamais en conflit.
    if (contrainte.champs.some((champ) => ligne[champ] === null)) continue;
    const prise = existantes.some(
      (autre) => (!si || si(autre)) && contrainte.champs.every((champ) => autre[champ] === ligne[champ]),
    );
    if (prise) return contrainte.nom;
  }
  return null;
}

/** Refuse ce que les contraintes et les clés étrangères de la base refuseraient. */
function verifierLigne(d: Donnees, description: DescriptionLibre, ligne: Ligne): void {
  const regle = regleEnfreinte(description, ligne);
  if (regle !== null) throw new Error(`Ligne refusée par la contrainte « ${regle} ».`);
  for (const [champ, reference] of Object.entries(description.references ?? {})) {
    const id = ligne[champ];
    if (!reference || id === null) continue;
    const cibles = (d as unknown as Record<string, Ligne[] | undefined>)[reference.vers] ?? [];
    if (!cibles.some((cible) => cible.id === id)) {
      throw new Error(`Ligne refusée : ${description.table}.${champ} désigne une ligne absente.`);
    }
  }
}

/** Suite d'une suppression : les lignes qui désignaient ces cibles partent, ou gardent une valeur vide. */
export function retirerLignesLiees(d: Donnees, cible: Cible, ids: ReadonlySet<unknown>): void {
  if (ids.size === 0) return;
  for (const nom of NOMS_DECRITS) {
    for (const [champ, reference] of Object.entries(descriptionDe(nom).references ?? {})) {
      if (reference?.vers !== cible) continue;
      if (reference.siSupprime === 'nul') {
        for (const ligne of lignesDe(d, nom)) if (ids.has(ligne[champ])) ligne[champ] = null;
      } else {
        retirer(d, nom, (ligne) => ids.has(ligne[champ]));
      }
    }
  }
}

function retirer(d: Donnees, nom: NomDecrit, condition: (ligne: Ligne) => boolean): number {
  const lignes = lignesDe(d, nom);
  const parties = lignes.filter(condition);
  if (parties.length === 0) return 0;
  remplacerLignes(
    d,
    nom,
    lignes.filter((ligne) => !parties.includes(ligne)),
  );
  retirerLignesLiees(d, nom, new Set(parties.map((ligne) => ligne.id).filter((id) => id !== undefined)));
  return parties.length;
}

function depotTableJson(d: Donnees, nom: NomDecrit): DepotTable<Ligne> {
  const description = descriptionDe(nom);
  const choisies = (filtre: Filtre<Ligne> = {}) => lignesDe(d, nom).filter((ligne) => remplit(ligne, filtre));
  const conflit = (ligne: Ligne, sauf?: Ligne) =>
    conflitDe(
      description,
      lignesDe(d, nom).filter((autre) => autre !== sauf),
      ligne,
    );
  return {
    async inserer(ligne) {
      verifierLigne(d, description, ligne);
      const contrainte = conflit(ligne);
      if (contrainte !== null) throw new ErreurConflit(contrainte);
      lignesDe(d, nom).push(structuredClone(ligne));
    },
    async insererSiNouveau(ligne) {
      verifierLigne(d, description, ligne);
      if (conflit(ligne) !== null) return false;
      lignesDe(d, nom).push(structuredClone(ligne));
      return true;
    },
    async enregistrer(ligne) {
      verifierLigne(d, description, ligne);
      const cle = Object.fromEntries(description.cle.map((champ) => [champ, ligne[champ]]));
      const existante = choisies(cle)[0];
      const contrainte = conflit(ligne, existante);
      if (contrainte !== null) throw new ErreurConflit(contrainte);
      if (existante) Object.assign(existante, structuredClone(ligne));
      else lignesDe(d, nom).push(structuredClone(ligne));
    },
    async trouver(filtre) {
      const ligne = choisies(filtre)[0];
      return ligne === undefined ? null : structuredClone(ligne);
    },
    async liste(filtre, options = {}) {
      const lignes = choisies(filtre);
      if (options.recentes) lignes.reverse();
      return structuredClone(options.limite === undefined ? lignes : lignes.slice(0, options.limite));
    },
    async modifier(filtre, champs) {
      exigerFiltre(filtre, 'modifier');
      const lignes = choisies(filtre);
      for (const ligne of lignes) {
        verifierLigne(d, description, { ...ligne, ...champs });
        const contrainte = conflit({ ...ligne, ...champs }, ligne);
        if (contrainte !== null) throw new ErreurConflit(contrainte);
        Object.assign(ligne, structuredClone(champs));
      }
      return lignes.length;
    },
    async supprimer(filtre) {
      exigerFiltre(filtre, 'supprimer');
      return retirer(d, nom, (ligne) => remplit(ligne, filtre));
    },
    async compter(filtre) {
      return choisies(filtre).length;
    },
    async sommer(champ, filtre) {
      return choisies(filtre).reduce((total, ligne) => total + Number(ligne[champ] ?? 0), 0);
    },
    async grouper(par, champ, filtre) {
      const groupes = new Map<string, { cle: string; lignes: number; somme: number }>();
      for (const ligne of choisies(filtre)) {
        const cle = String(ligne[par]);
        const groupe = groupes.get(cle) ?? { cle, lignes: 0, somme: 0 };
        groupe.lignes += 1;
        groupe.somme += Number(ligne[champ] ?? 0);
        groupes.set(cle, groupe);
      }
      return [...groupes.values()].sort((a, b) => (a.cle < b.cle ? -1 : a.cle > b.cle ? 1 : 0));
    },
  };
}

export function depotsDecritsJson(d: Donnees): DepotsDecrits {
  return Object.fromEntries(NOMS_DECRITS.map((nom) => [nom, depotTableJson(d, nom)])) as unknown as DepotsDecrits;
}
