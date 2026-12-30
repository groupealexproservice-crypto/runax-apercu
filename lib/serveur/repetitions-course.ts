/**
 * Répétitions d'une course (lib/performance-lab/repetitions.ts, table repetitions_course). Elles n'appartiennent qu'à la
 * personne : ni son coach ni aucun moteur ne les lit.
 */
import { createHash, randomUUID } from 'node:crypto';
import { uneFois } from '@/lib/domain/comptage';
import type { Objectif } from '@/lib/domain/objectifs';
import { allureEssayee, peutRepeter, type AllureEssayee } from '@/lib/performance-lab/repetitions';
import { REPETITIONS_MAX, SORTIES_A_CHOISIR, type NotesRepetition } from '@/lib/performance-lab/repetitions-bornes';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { versJournal } from './journal';
import type { RepetitionCourseStockee } from './modele-decrit';
import { objectifsPourCarriere, reprendreLaCourseVisee } from './objectifs';

/** Ce que la page montre d'une sortie, à choisir ou déjà notée. */
export interface SortieRepetee {
  id: string;
  titre: string;
  date: string;
  distanceM: number;
  dureeS: number;
}

export interface Repetition extends NotesRepetition {
  id: string;
  /** Empreinte des notes : un changement fait ailleurs la change, et l'envoi suivant est refusé. */
  version: string;
  sortie: SortieRepetee;
  allure: AllureEssayee;
}

const notesDe = ({ essais, ravitaillement, bilan }: RepetitionCourseStockee): NotesRepetition => ({
  ...{ essais: essais.items, ravitaillement, bilan },
});
const versionDe = ({ essais, ravitaillement, bilan }: NotesRepetition) =>
  createHash('sha256')
    .update(JSON.stringify([essais, ravitaillement, bilan]))
    .digest('hex')
    .slice(0, 16);
const aGarder = ({ essais, ravitaillement, bilan }: NotesRepetition) => ({
  ...{ essais: { v: 1 as const, items: essais }, ravitaillement, bilan },
});

/** Une course de cette personne, passée ou à venir ; celle d'une autre est inconnue, comme un identifiant inventé. */
async function courseDe(d: Depots, usagerId: string, id: string, maintenant: Date): Promise<Objectif | null> {
  const objectifs = await objectifsPourCarriere(d, usagerId, maintenant);
  return objectifs.find((o) => o.id === id && o.nature === 'course') ?? null;
}

/** Les répétitions d'une course, de la plus récente à la plus ancienne, et les sorties qui peuvent encore en devenir une. */
export async function repetitionsDe(
  usagerId: string,
  objectifId: string,
  options?: OptionsStockage,
): Promise<{ repetitions: Repetition[]; candidates: SortieRepetee[] } | null> {
  return stockageDe(options).lire(async (d) => {
    const course = await courseDe(d, usagerId, objectifId, maintenantDe(options));
    if (!course) return null;
    const lignes = await d.repetitionsCourse.liste({ usagerId, objectifId });
    const sorties = await d.sorties.deAuteur(usagerId);
    const montrer = ({ id, titre, date, distanceM, dureeS }: SortieRepetee): SortieRepetee => ({
      ...{ id, titre, date, distanceM, dureeS },
    });
    const prises = new Set(lignes.map(({ sortieId }) => sortieId));
    return {
      repetitions: lignes
        .flatMap((ligne) => {
          const sortie = sorties.find(({ id }) => id === ligne.sortieId);
          if (!sortie) return [];
          const notes = notesDe(ligne);
          const allure = allureEssayee(course, sortie);
          return [{ id: ligne.id, version: versionDe(notes), ...notes, sortie: montrer(sortie), allure }];
        })
        .sort((a, b) => b.sortie.date.localeCompare(a.sortie.date)),
      candidates: uneFois(versJournal(sorties))
        .filter((sortie) => peutRepeter(course, sortie) && !prises.has(sortie.id))
        .sort((a, b) => b.date.localeCompare(a.date))
        .slice(0, SORTIES_A_CHOISIR)
        .map(montrer),
    };
  });
}

/** Note une sortie comme répétition d'une course. Le même envoi reçu deux fois n'en garde qu'une. */
export async function noterRepetition(
  usagerId: string,
  { objectifId, sortieId, notes }: { objectifId: string; sortieId: string; notes: NotesRepetition },
  options?: OptionsStockage,
): Promise<string> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    // La course visée du laboratoire se lit dans les objectifs avant d'y être écrite : elle y entre ici.
    await reprendreLaCourseVisee(d, usagerId, maintenant);
    const course = await courseDe(d, usagerId, objectifId, maintenant);
    if (!course) throw ErreurMetier.traduite('rehearsal.noRace');
    const lignes = await d.repetitionsCourse.liste({ usagerId, objectifId });
    const deja = lignes.find((ligne) => ligne.sortieId === sortieId);
    if (deja) {
      if (versionDe(notesDe(deja)) === versionDe(notes)) return deja.id;
      throw ErreurMetier.traduite('rehearsal.already');
    }
    const sortie = await d.sorties.parId(sortieId);
    if (sortie?.auteurId !== usagerId || !peutRepeter(course, sortie)) throw ErreurMetier.traduite('rehearsal.noRun');
    if (lignes.length >= REPETITIONS_MAX) throw ErreurMetier.traduite('rehearsal.max', { max: REPETITIONS_MAX });
    const [id, creeLe] = [randomUUID(), maintenant.toISOString()];
    await d.repetitionsCourse.inserer({
      ...{ id, usagerId, objectifId, sortieId, ...aGarder(notes), creeLe, modifieLe: creeLe },
    });
    return id;
  });
}

/** Remplace les notes d'une répétition ; sa sortie et sa course ne changent pas. */
export async function modifierRepetition(
  usagerId: string,
  { id, version }: { id: string; version: string },
  notes: NotesRepetition,
  options?: OptionsStockage,
): Promise<void> {
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    const ligne = await d.repetitionsCourse.trouver({ id, usagerId });
    if (!ligne) throw ErreurMetier.traduite('rehearsal.notFound');
    const gardee = versionDe(notesDe(ligne));
    if (versionDe(notes) === gardee) return;
    if (gardee !== version) throw ErreurMetier.traduite('rehearsal.changed');
    await d.repetitionsCourse.modifier({ id, usagerId }, { ...aGarder(notes), modifieLe });
  });
}

/** Efface une répétition et ses notes. La sortie et la course restent. */
export async function supprimerRepetition(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId);
    if (!(await d.repetitionsCourse.trouver({ id, usagerId }))) throw ErreurMetier.traduite('rehearsal.notFound');
    await d.repetitionsCourse.supprimer({ id, usagerId });
  });
}

/** Chaque répétition telle qu'elle est gardée, pour l'export de la personne. */
export async function repetitionsPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  return (await d.repetitionsCourse.liste({ usagerId })).map(({ usagerId: _usagerId, ...ligne }) => ({
    ...ligne,
    essais: ligne.essais.items,
  }));
}
