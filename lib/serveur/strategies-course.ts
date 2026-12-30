/**
 * Stratégies de course gardées pour un objectif (lib/performance-lab/strategies-gardees.ts, table strategies_course). Elles
 * n'appartiennent qu'à la personne : ni son coach ni aucun moteur ne les lit.
 */
import { createHash, randomUUID } from 'node:crypto';
import type { Objectif } from '@/lib/domain/objectifs';
import type { StrategieLue } from '@/lib/performance-lab/strategie';
import {
  memeDistance,
  NOM_STRATEGIE_MAX,
  prevuEtRealise,
  STRATEGIES_MAX,
  type Comparaison,
  type Ravitaillement,
} from '@/lib/performance-lab/strategies-gardees';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { StrategieCourseStockee } from './modele-decrit';
import { objectifsAVenir, objectifsPourCarriere, reprendreLaCourseVisee } from './objectifs';

export interface StrategieGardee extends StrategieLue {
  id: string;
  nom: string;
  ravitaillements: Ravitaillement[];
  /** Empreinte de ce qui se modifie : un changement fait ailleurs la change, et l'envoi suivant est refusé. */
  version: string;
}

const versionDe = ({ nom, ravitaillements }: Pick<StrategieCourseStockee, 'nom' | 'ravitaillements'>) =>
  createHash('sha256')
    .update(JSON.stringify([nom, ravitaillements.items.map(({ placeM, prevu, pris }) => [placeM, prevu, pris])]))
    .digest('hex')
    .slice(0, 16);

const lire = (ligne: StrategieCourseStockee): StrategieGardee => ({
  ...{ id: ligne.id, nom: ligne.nom, distanceM: ligne.distanceM, tempsS: ligne.tempsS, terrain: ligne.terrain },
  ...{ troncons: ligne.troncons.items, ravitaillements: ligne.ravitaillements.items, version: versionDe(ligne) },
  ...(ligne.troncons.profil ? { profil: ligne.troncons.profil } : {}),
});

/** Le parcours et le temps visé, pour reconnaître le même envoi reçu deux fois. */
const parcours = ({ tempsS, terrain, troncons, profil = [] }: StrategieLue) =>
  [terrain, tempsS, ...troncons.flatMap(({ distanceM, monteeM }) => [distanceM, monteeM]), ...profil].join();

function nomLu(nom: string): string {
  const lu = nom.trim();
  if (lu === '' || lu.length > NOM_STRATEGIE_MAX) {
    throw ErreurMetier.traduite('raceStrategy.name', { max: NOM_STRATEGIE_MAX });
  }
  return lu;
}

/** Les stratégies de la personne, de la plus récente à la plus ancienne, et ses courses à venir. */
export async function strategiesDe(
  usagerId: string,
  options?: OptionsStockage,
): Promise<{ strategies: { strategie: StrategieGardee; objectif: Objectif }[]; courses: Objectif[] }> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const objectifs = await objectifsPourCarriere(d, usagerId, maintenant);
    const lignes = await d.strategiesCourse.liste({ usagerId }, { recentes: true });
    return {
      strategies: lignes.flatMap((ligne) => {
        const objectif = objectifs.find(({ id }) => id === ligne.objectifId);
        return objectif ? [{ strategie: lire(ligne), objectif }] : [];
      }),
      courses: (await objectifsAVenir(d, usagerId, maintenant)).filter(({ nature }) => nature === 'course'),
    };
  });
}

export interface FicheStrategie {
  strategie: StrategieGardee;
  objectif: Objectif;
  comparaison: Comparaison;
  /** Les autres scénarios gardés pour la même course. */
  autres: StrategieGardee[];
}

/** Une stratégie de cette personne ; celle d'une autre est inconnue, comme un identifiant inventé. */
export async function strategieDe(
  usagerId: string,
  id: string,
  options?: OptionsStockage,
): Promise<FicheStrategie | null> {
  return stockageDe(options).lire(async (d) => {
    const lignes = await d.strategiesCourse.liste({ usagerId });
    const ligne = lignes.find((l) => l.id === id);
    const objectifs = ligne ? await objectifsPourCarriere(d, usagerId, maintenantDe(options)) : [];
    const objectif = objectifs.find((o) => o.id === ligne?.objectifId);
    if (!ligne || !objectif) return null;
    const sortie = objectif.sortieId === null ? null : await d.sorties.parId(objectif.sortieId);
    const strategie = lire(ligne);
    return {
      strategie,
      objectif,
      comparaison: prevuEtRealise(strategie, objectif, sortie?.auteurId === usagerId ? sortie : null),
      autres: lignes.filter((l) => l.objectifId === ligne.objectifId && l.id !== id).map(lire),
    };
  });
}

/** Garde une stratégie pour une course à venir de la même distance. Le même envoi reçu deux fois n'en garde qu'une. */
export async function garderStrategie(
  usagerId: string,
  { objectifId, nom, strategie }: { objectifId: string; nom: string; strategie: StrategieLue },
  options?: OptionsStockage,
): Promise<string> {
  const lu = nomLu(nom);
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    // La course visée du laboratoire se lit dans les objectifs avant d'y être écrite : elle y entre ici.
    await reprendreLaCourseVisee(d, usagerId, maintenant);
    const courses = await objectifsAVenir(d, usagerId, maintenant);
    const course = courses.find(({ id, nature }) => id === objectifId && nature === 'course');
    if (!course) throw ErreurMetier.traduite('raceStrategy.noRace');
    if (!memeDistance(course.distanceM, strategie.distanceM)) throw ErreurMetier.traduite('raceStrategy.distance');
    const gardees = (await d.strategiesCourse.liste({ usagerId, objectifId })).map(lire);
    const pareille = gardees.find((g) => g.nom === lu && parcours(g) === parcours(strategie));
    if (pareille) return pareille.id;
    if (gardees.length >= STRATEGIES_MAX) throw ErreurMetier.traduite('raceStrategy.max', { max: STRATEGIES_MAX });
    const { distanceM, tempsS, terrain, troncons, profil } = strategie;
    const [id, creeLe] = [randomUUID(), maintenant.toISOString()];
    await d.strategiesCourse.inserer({
      ...{ id, usagerId, objectifId, nom: lu, distanceM, tempsS, terrain },
      troncons: { v: 1, items: troncons, ...(profil ? { profil } : {}) },
      ...{ ravitaillements: { v: 1, items: [] }, creeLe, modifieLe: creeLe },
    });
    return id;
  });
}

async function modifier(
  usagerId: string,
  { id, version }: { id: string; version: string },
  champs: Partial<Pick<StrategieCourseStockee, 'nom' | 'ravitaillements'>>,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const ligne = await d.strategiesCourse.trouver({ id, usagerId });
    if (!ligne) throw ErreurMetier.traduite('raceStrategy.notFound');
    if (versionDe({ ...ligne, ...champs }) === versionDe(ligne)) return;
    if (versionDe(ligne) !== version) throw ErreurMetier.traduite('raceStrategy.changed');
    await d.strategiesCourse.modifier({ id, usagerId }, { ...champs, modifieLe });
  });
}

export async function renommerStrategie(
  usagerId: string,
  cible: { id: string; version: string },
  nom: string,
  options?: OptionsStockage,
): Promise<void> {
  await modifier(usagerId, cible, { nom: nomLu(nom) }, options);
}

/** Remplace la liste des ravitaillements prévus et pris (lireRavitaillements). */
export async function noterRavitaillements(
  usagerId: string,
  cible: { id: string; version: string },
  items: Ravitaillement[],
  options?: OptionsStockage,
): Promise<void> {
  await modifier(usagerId, cible, { ravitaillements: { v: 1, items } }, options);
}

/** Efface la stratégie, ses tronçons et ses ravitaillements. L'objectif et son résultat restent. */
export async function supprimerStrategie(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    if (!(await d.strategiesCourse.trouver({ id, usagerId }))) throw ErreurMetier.traduite('raceStrategy.notFound');
    await d.strategiesCourse.supprimer({ id, usagerId });
  });
}

/** Chaque stratégie telle qu'elle est gardée, pour l'export de la personne. */
export async function strategiesPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  return (await d.strategiesCourse.liste({ usagerId })).map(({ usagerId: _usagerId, ...ligne }) => ({
    ...ligne,
    troncons: ligne.troncons.items,
    profilAltitude: ligne.troncons.profil ?? null,
    ravitaillements: ligne.ravitaillements.items,
  }));
}
