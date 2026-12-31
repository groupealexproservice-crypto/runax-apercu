import type { Depots, OptionsStockage } from './depots';
import { stockageDe } from './depots';
import type { Filtre } from './depots/decrites';
import type { AffectationStockee, ConsentementStocke } from './modele';
import type { LabRapportPartageStocke } from './modele-decrit';
import { noterRevocation } from './revocations/noter';
import { dateDuJour } from '@/lib/domain/validation';
import { CATEGORIES_PARTAGE, type CategoriePartage } from '@/lib/domain/partages-suivi';

/** Garde acteur/sujet dans le même snapshot que la lecture protégée. */
export async function coachSuitAthlete(d: Depots, coachId: string, athleteId: string): Promise<boolean> {
  return (await suiviActifDe(d, coachId, athleteId)) !== null;
}

/** Début du suivi, à son acceptation. */
export function debutDuSuivi(affectation: AffectationStockee): string {
  return affectation.repondueLe ?? affectation.proposeeLe;
}

/** Le même, en jour civil. */
export function jourDebutDuSuivi(affectation: AffectationStockee): string {
  return dateDuJour(new Date(debutDuSuivi(affectation)));
}

interface Rattachee {
  affectationId?: string | null;
}

/** Écrite pendant ce suivi, d'après son identifiant et non sa date. Sans identifiant, on l'ignore : la réponse est non. */
export function duSuivi(suivi: AffectationStockee, ligne: Rattachee): boolean {
  return ligne.affectationId === suivi.id;
}

/** Suivi actif de la personne, quel que soit le coach : la base n'en permet qu'un à la fois. */
export async function suiviEnCours(d: Depots, athleteId: string): Promise<AffectationStockee | null> {
  return (await d.affectations.deAthlete(athleteId)).find((affectation) => affectation.statut === 'active') ?? null;
}

/** Catégories d'avant ce suivi que l'athlète a choisi de montrer à son coach, et n'a pas retirées. */
export async function partagesDuSuivi(d: Depots, suivi: AffectationStockee): Promise<CategoriePartage[]> {
  const lignes = await d.partagesSuivi.liste({ affectationId: suivi.id, retireLe: null });
  return CATEGORIES_PARTAGE.filter((categorie) => lignes.some((ligne) => ligne.categorie === categorie));
}

/** Ce que le coach lit d'une catégorie : ce qui date de son suivi, et le reste seulement si l'athlète le partage. */
export async function lisiblesParCoach<T extends Rattachee>(
  d: Depots,
  suivi: AffectationStockee,
  categorie: CategoriePartage,
  lignes: readonly T[],
): Promise<T[]> {
  if ((await partagesDuSuivi(d, suivi)).includes(categorie)) return [...lignes];
  return lignes.filter((ligne) => duSuivi(suivi, ligne));
}

/**
 * Ferme des partages de rapports du laboratoire et le note au journal des révocations. Chaque ligne reste, avec sa date.
 * Appelée dans la transaction du geste qui les ferme : retrait, suppression du rapport, blocage.
 */
export async function fermerPartagesRapports(
  d: Depots,
  ou: Filtre<LabRapportPartageStocke>,
  instant: string,
): Promise<void> {
  for (const { id, usagerId } of await d.labRapportsPartages.liste({ ...ou, retireLe: null })) {
    noterRevocation(d, { type: 'partage', compteId: usagerId, objetId: id });
    await d.labRapportsPartages.modifier({ id }, { retireLe: instant });
  }
}

/** L'instant présent, ou une milliseconde après la plus récente de ces dates si l'horloge n'a pas avancé ou recule. */
export function instantApres(dates: readonly (string | null)[], maintenant: Date): string {
  const passees = dates.map((date) => (date === null ? Number.NaN : Date.parse(date))).filter(Number.isFinite);
  return new Date(Math.max(maintenant.getTime(), ...passees.map((date) => date + 1))).toISOString();
}

/** Date d'une écriture faite pendant ce suivi. */
export function instantDuSuivi(affectation: AffectationStockee, maintenant: Date): string {
  return instantApres([debutDuSuivi(affectation)], maintenant);
}

/**
 * Début d'un nouveau suivi, après tout ce que la personne a déjà reçu de ce coach ou de ses alertes : l'historique reste
 * dans l'ordre, même avec une horloge en retard. Appelée sous le verrou du compte de la personne.
 */
export async function debutNouveauSuivi(d: Depots, coachId: string, athleteId: string, maintenant: Date) {
  const [suivis, programmes, messages, alertes, avis] = [
    await d.affectations.deAthlete(athleteId),
    await d.programmes.dePaire(coachId, athleteId),
    await d.messagesCoach.duFil(athleteId, coachId),
    await d.alertesSuivi.deAthlete(athleteId),
    await d.labAvis.liste({ athleteId }),
  ];
  return instantApres(
    [
      ...suivis.flatMap((a) => [a.repondueLe, a.termineeLe]),
      ...programmes.map((p) => p.creeLe),
      ...messages.map((m) => m.creeLe),
      ...avis.map((a) => a.creeLe),
      ...alertes.flatMap((a) => [a.detecteeLe, a.decideeLe]),
    ],
    maintenant,
  );
}

/** Suivi actif de ce couple, ou null : rôle retiré, suivi terminé, ou jamais accepté. */
export async function suiviActifDe(d: Depots, coachId: string, athleteId: string): Promise<AffectationStockee | null> {
  if (!(await d.coachs.parUsager(coachId))) return null;
  return (
    (await d.affectations.deAthlete(athleteId)).find((a) => a.coachId === coachId && a.statut === 'active') ?? null
  );
}

const accordDeRecuperation = (accords: readonly ConsentementStocke[]) =>
  accords
    .filter((c) => c.type === 'recuperation')
    .map((c) => `${c.id} ${c.retireLe}`)
    .sort();

/**
 * Tout ce qui autorise une réponse au coach de ce suivi : son rôle, le suivi, les partages, l'accord « recuperation »,
 * les séances choisies pour le laboratoire et les rapports partagés. Null si le suivi n'est pas le sien ou n'est plus en cours.
 *
 * Une page fait plusieurs lectures. Elle prend cette empreinte avant la première et la compare après la dernière : égale,
 * chaque lecture s'est faite sous les mêmes autorisations, encore en vigueur à la fin. Différente, rien de cette passe
 * n'est rendu : la fiche détail et la vue d'ensemble relisent dans la même réponse. Suivi fini, l'empreinte est nulle.
 * Les retraits gardent leur ligne : un partage donné puis retiré entre-temps change aussi l'empreinte.
 */
export async function empreinteAcces(
  coachId: string,
  affectationId: string,
  options?: OptionsStockage,
): Promise<string | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await d.coachs.parUsager(coachId))) return null;
    const suivi = await d.affectations.parId(affectationId);
    if (suivi === null || suivi.coachId !== coachId || suivi.statut !== 'active') return null;
    const partages = await d.partagesSuivi.liste({ affectationId });
    const accords = await d.consentements.de(suivi.athleteId);
    const seances = await d.labSelection.liste({ usagerId: suivi.athleteId });
    const rapports = await d.labRapportsPartages.liste({ affectationId });
    return JSON.stringify([
      partages.map((p) => `${p.id} ${p.retireLe}`).sort(),
      accordDeRecuperation(accords),
      seances.map((s) => s.sortieId).sort(),
      rapports.map((p) => `${p.id} ${p.retireLe}`).sort(),
    ]);
  });
}

/**
 * La même garde pour une page qui montre tous les athlètes d'un coach : ses suivis en cours, leurs partages et leurs accords
 * « recuperation ». Le choix d'une seule personne la change, qu'elle soit ouverte à l'écran ou non. Null sans le rôle.
 */
export async function empreinteDesAcces(coachId: string, options?: OptionsStockage): Promise<string | null> {
  return stockageDe(options).lire(async (d) => {
    if (!(await d.coachs.parUsager(coachId))) return null;
    const suivis = (await d.affectations.deCoach(coachId)).filter((suivi) => suivi.statut === 'active');
    const partages = await d.partagesSuivi.liste({ affectationId: suivis.map((suivi) => suivi.id) });
    const accords: string[][] = [];
    for (const { id, athleteId } of suivis)
      accords.push([id, ...accordDeRecuperation(await d.consentements.de(athleteId))]);
    return JSON.stringify([partages.map((p) => `${p.id} ${p.retireLe}`).sort(), accords.map(String).sort()]);
  });
}
