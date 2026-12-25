/**
 * Registre des contributions aux challenges collectifs. Une sortie ajoutée, corrigée, masquée ou supprimée remet à jour,
 * dans la même transaction, les lignes de sa personne et le total de chaque challenge où elle est inscrite.
 *
 * Le total est toujours recalculé : sommes figées des semaines closes, plus lignes comptées des semaines ouvertes. Rien
 * ne s'ajoute ni ne se retire au fil de l'eau : il ne peut ni dériver, ni devenir négatif.
 *
 * Ordre des verrous, le même partout : le compte (sans sa clé), sa sortie, puis les compteurs dans l'ordre des
 * challenges. Semaines, règles et registre se lisent après le verrou du compteur : une semaine ne se clôt pas pendant un
 * calcul.
 */
import { jourDeCloture, lireRegles, versionEnVigueur, type ReglesCampagne } from '@/lib/domain/campagnes';
import { evaluerSorties, statutsDesSemaines, type Evaluation, type StatutSemaine } from '@/lib/domain/contributions';
import { jourDans } from '@/lib/domain/fuseaux';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { prevenir } from './avis';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import type { SortieStockee } from './modele';
import type {
  CampagneStockee,
  CompteurCampagneStocke,
  ContributionStockee,
  PeriodeCampagneStockee,
  ReglesCampagneStockees,
} from './modele-decrit';

export interface VersionReglement extends Omit<ReglesCampagneStockees, 'contenu' | 'campagneId'> {
  regles: ReglesCampagne;
}

/** Versions du règlement d'un challenge, de la première à la dernière. */
export async function versionsDe(d: Depots, campagneId: string): Promise<VersionReglement[]> {
  const versions = (await d.campagneRegles.liste({ campagneId })).map((ligne) => {
    const { version, effetLe, contenu, resumeFr, resumeEn, creeLe } = ligne;
    const regles = lireRegles(contenu);
    if (regles === null) throw new Error(`Règlement illisible : version ${version} du challenge ${campagneId}.`);
    return { version, effetLe, regles, resumeFr, resumeEn, creeLe };
  });
  return versions.sort((a, b) => a.version - b.version);
}

/** Challenge prêt pour un calcul : son compteur est verrouillé, et tout a été relu après ce verrou. */
export interface Calcul {
  campagne: CampagneStockee;
  semaines: PeriodeCampagneStockee[];
  versions: VersionReglement[];
}

/** Null si le challenge n'existe pas ou n'a jamais été publié : son compteur naît à la publication. */
export async function ouvrirCalcul(d: Depots, campagneId: string): Promise<Calcul | null> {
  if (!(await d.campagneCompteurs.trouver({ campagneId }, { verrouiller: true }))) return null;
  const campagne = await d.campagnes.trouver({ id: campagneId });
  if (!campagne) return null;
  return {
    campagne,
    semaines: await d.campagnePeriodes.liste({ campagneId }),
    versions: await versionsDe(d, campagneId),
  };
}

const somme = (valeurs: readonly (number | null)[]) => valeurs.reduce<number>((total, v) => total + (v ?? 0), 0);

/** Recalcule le total affiché. À appeler sous le verrou du compteur (ouvrirCalcul). */
export async function recompter(d: Depots, campagneId: string, maintenant: Date): Promise<CompteurCampagneStocke> {
  const semaines = await d.campagnePeriodes.liste({ campagneId });
  const closes = semaines.filter((s) => s.etat === 'close');
  const ouvertes = semaines.filter((s) => s.etat === 'ouverte').map((s) => s.id);
  const [enCours] = await d.campagneContributions.grouper('statut', 'metres', {
    campagneId,
    statut: 'comptee',
    periodeId: ouvertes,
  });
  const compteur: CompteurCampagneStocke = {
    campagneId,
    metres: somme(closes.map((s) => s.metres)) + (enCours?.somme ?? 0),
    activites: somme(closes.map((s) => s.activites)) + (enCours?.lignes ?? 0),
    participants: await d.campagneInscriptions.compter({ campagneId, statut: 'active' }),
    calculeLe: maintenant.toISOString(),
  };
  await d.campagneCompteurs.enregistrer(compteur);
  return compteur;
}

function inchangee(ligne: ContributionStockee, evaluation: Evaluation): boolean {
  return (
    ligne.periodeId === evaluation.periodeId &&
    ligne.statut === evaluation.statut &&
    ligne.raison === evaluation.raison &&
    ligne.metres === evaluation.metres &&
    ligne.versionRegles === evaluation.versionRegles
  );
}

/** Remet à jour les lignes d'une personne pour un challenge, puis le total ; renvoie le nombre de lignes changées. */
async function actualiserUn(d: Depots, campagneId: string, usagerId: string, maintenant: Date): Promise<number> {
  const calcul = await ouvrirCalcul(d, campagneId);
  const inscription = await d.campagneInscriptions.trouver({ campagneId, usagerId });
  if (!calcul || !inscription) return 0;
  const { campagne, semaines, versions } = calcul;

  const idsClos = new Set(semaines.filter((s) => s.etat === 'close').map((s) => s.id));
  const dansUneClose = ({ periodeId }: { periodeId: string | null }) => periodeId !== null && idsClos.has(periodeId);
  const lignes = await d.campagneContributions.liste({ campagneId, usagerId });
  const parSortie = new Map(lignes.map((ligne) => [ligne.sortieId, ligne]));
  // Comptée dans une semaine close, une sortie y reste : ses mètres sont dans le total figé de cette semaine.
  const figees = new Set(lignes.filter((l) => l.statut === 'comptee' && dansUneClose(l)).map((l) => l.sortieId));

  let evaluations: Evaluation[] = [];
  if (inscription.statut === 'active') {
    const { debut, fin, fuseau } = campagne;
    // Un jour de plus de chaque côté : la date écrite d'une sortie peut différer de son jour dans le fuseau du challenge.
    const sorties = await d.sorties.legeresDe(usagerId, ajouterJoursIso(debut, -1), ajouterJoursIso(fin, 1));
    evaluations = evaluerSorties(
      sorties.filter((sortie) => !figees.has(sortie.id)),
      {
        periode: { debut, fin, fuseau },
        semaines: semaines.map((s) => ({ id: s.id, debut: s.debut, fin: s.fin, close: s.etat === 'close' })),
        versions,
        inscritLe: inscription.inscritLe,
      },
    );
  }

  let changees = 0;
  for (const evaluation of evaluations) {
    const avant = parSortie.get(evaluation.sortieId);
    // Écartée puis close, une ligne garde sa raison ; elle n'est rejugée que si la sortie passe dans une semaine ouverte.
    if (avant && (inchangee(avant, evaluation) || (dansUneClose(avant) && dansUneClose(evaluation)))) continue;
    await d.campagneContributions.enregistrer({
      campagneId,
      usagerId,
      ...evaluation,
      revision: (avant?.revision ?? 0) + 1,
      calculeeLe: maintenant.toISOString(),
    });
    changees += 1;
  }
  const jugees = new Set(evaluations.map((e) => e.sortieId));
  const retirees = lignes.filter((l) => !jugees.has(l.sortieId) && !dansUneClose(l)).map((l) => l.sortieId);
  if (retirees.length > 0) {
    changees += await d.campagneContributions.supprimer({ campagneId, sortieId: retirees });
  }
  await recompter(d, campagneId, maintenant);
  return changees;
}

/**
 * À appeler dans la transaction qui change les sorties d'une personne, ou son inscription. Sans `campagneId` : tous ses
 * challenges qui ont encore une semaine ouverte ; les autres ne changent plus. Renvoie le nombre de lignes changées.
 */
export async function actualiserContributions(
  d: Depots,
  usagerId: string,
  maintenant: Date,
  campagneId?: string,
): Promise<number> {
  await d.usagers.verrouiller(usagerId, { sansCle: true });
  let ids = campagneId === undefined ? [] : [campagneId];
  if (campagneId === undefined) {
    const inscriptions = await d.campagneInscriptions.liste({ usagerId, statut: 'active' });
    if (inscriptions.length === 0) return 0;
    const ouverts = await d.campagnePeriodes.grouper('campagneId', 'numero', {
      campagneId: inscriptions.map((i) => i.campagneId),
      etat: 'ouverte',
    });
    ids = ouverts.map((groupe) => groupe.cle);
  }
  let changees = 0;
  for (const id of ids) changees += await actualiserUn(d, id, usagerId, maintenant);
  return changees;
}

/** Masque ou rétablit une sortie. Masquée, elle ne compte plus dans les challenges collectifs de son auteur. */
export async function masquerSortie(
  d: Depots,
  sortie: Pick<SortieStockee, 'id' | 'auteurId'>,
  masque: boolean,
  maintenant: Date,
): Promise<void> {
  await d.sorties.definirMasquee(sortie.id, masque);
  await actualiserContributions(d, sortie.auteurId, maintenant);
}

/** Où en est chaque personne inscrite dans cette semaine, d'après les contributions qu'elle contient. */
export async function semaineDesInscrits(
  d: Depots,
  semaine: Pick<PeriodeCampagneStockee, 'id' | 'campagneId'>,
  lignes: readonly ContributionStockee[],
): Promise<{ usagerId: string; admissible: boolean; raison: StatutSemaine['raison'] }[]> {
  const parPersonne = new Map<string, ContributionStockee[]>();
  for (const ligne of lignes) parPersonne.set(ligne.usagerId, [...(parPersonne.get(ligne.usagerId) ?? []), ligne]);
  const inscrits = await d.campagneInscriptions.liste({ campagneId: semaine.campagneId, statut: 'active' });
  return inscrits.map(({ usagerId }) => {
    const [statut] = statutsDesSemaines(parPersonne.get(usagerId) ?? [], [semaine]);
    const admissible = statut?.admissible ?? false;
    return { usagerId, admissible, raison: admissible ? null : (statut?.raison ?? 'aucune-sortie') };
  });
}

/**
 * Clôt une semaine : fige ses totaux et la liste de qui l'a validée. Ensuite, ni une correction, ni un départ, ni une
 * suppression ne changent ces sommes, qui ne désignent personne. À appeler sous le verrou du compteur (ouvrirCalcul).
 */
export async function figerSemaine(
  d: Depots,
  { campagne, versions }: Calcul,
  semaine: PeriodeCampagneStockee,
  maintenant: Date,
): Promise<void> {
  const figeeLe = maintenant.toISOString();
  const lignes = await d.campagneContributions.liste({ campagneId: campagne.id, periodeId: semaine.id });
  const versionRegles = versionEnVigueur(versions, semaine.fin)?.version ?? 1;
  const validee: string[] = [];
  for (const { usagerId, admissible, raison } of await semaineDesInscrits(d, semaine, lignes)) {
    await d.campagneAdmissibilites.inserer({
      periodeId: semaine.id,
      usagerId,
      admissible,
      raison,
      versionRegles,
      figeeLe,
    });
    if (admissible) validee.push(usagerId);
  }
  const comptees = lignes.filter((ligne) => ligne.statut === 'comptee');
  await d.campagnePeriodes.modifier(
    { id: semaine.id },
    {
      etat: 'close',
      closeLe: figeeLe,
      metres: somme(comptees.map((ligne) => ligne.metres)),
      activites: comptees.length,
      participants: new Set(comptees.map((ligne) => ligne.usagerId)).size,
      admissibles: validee.length,
    },
  );
  // Une semaine manquée ne se dit pas : la page du challenge la montre à qui la cherche.
  const sujet = { type: 'challenge-semaine', campagneId: campagne.id, periodeId: semaine.id } as const;
  await prevenir(d, sujet, validee, maintenant);
}

/**
 * Clôt chaque semaine dont le délai de correction est passé, à l'heure de son challenge (tâche planifiée). Une
 * transaction par semaine : une semaine en échec n'empêche pas les autres, et son erreur est rendue à la fin.
 */
export async function cloreSemainesEchues(options?: OptionsStockage): Promise<number> {
  const stockage = stockageDe(options);
  const maintenant = maintenantDe(options);
  const echues = await stockage.lire(async (d) => {
    // Un jour de marge en UTC : aucun fuseau n'est en avance de plus d'un jour.
    const finies = await d.campagnePeriodes.liste({
      etat: 'ouverte',
      fin: { max: ajouterJoursIso(maintenant.toISOString().slice(0, 10), 1) },
    });
    const parCampagne = new Map<string, { fuseau: string; versions: VersionReglement[] }>();
    for (const id of new Set(finies.map((s) => s.campagneId))) {
      const campagne = await d.campagnes.trouver({ id });
      if (campagne) parCampagne.set(id, { fuseau: campagne.fuseau, versions: await versionsDe(d, id) });
    }
    return finies.filter((semaine) => {
      const campagne = parCampagne.get(semaine.campagneId);
      return (
        campagne !== undefined && jourDans(maintenant, campagne.fuseau) >= jourDeCloture(semaine.fin, campagne.versions)
      );
    });
  });

  let closes = 0;
  let premiereErreur: unknown = null;
  for (const { id, campagneId } of echues) {
    try {
      const close = await stockage.transaction(async (d) => {
        const calcul = await ouvrirCalcul(d, campagneId);
        const semaine = calcul?.semaines.find((s) => s.id === id);
        if (!calcul || semaine?.etat !== 'ouverte') return false;
        await figerSemaine(d, calcul, semaine, maintenant);
        await recompter(d, campagneId, maintenant);
        return true;
      });
      if (close) closes += 1;
    } catch (erreur) {
      premiereErreur ??= erreur;
    }
  }
  if (premiereErreur !== null) throw premiereErreur;
  return closes;
}

/** Avant de retirer un compte : le verrouille, puis les compteurs de ses challenges, dans l'ordre commun. */
export async function verrouillerChallengesDe(d: Depots, usagerId: string): Promise<string[]> {
  await d.usagers.verrouiller(usagerId, { sansCle: true });
  const ids = (await d.campagneInscriptions.liste({ usagerId })).map((i) => i.campagneId).sort();
  for (const campagneId of ids) await d.campagneCompteurs.trouver({ campagneId }, { verrouiller: true });
  return ids;
}
