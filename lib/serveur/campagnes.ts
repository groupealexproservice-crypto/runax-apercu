/**
 * Challenges collectifs de l'équipe : ce que lisent un visiteur, un membre et l'équipe, l'inscription et le départ, et
 * les gestes de l'administration. Le calcul des contributions et la clôture des semaines sont dans ./contributions.ts.
 *
 * Confidentialité : aucune page ne nomme un participant. Le total et le nombre de participants ne s'affichent au public
 * qu'à partir de SEUIL_PUBLIC participants. Seule la personne voit ses propres sorties et leur raison.
 */
import { randomUUID } from 'node:crypto';
import type { Vue } from '@/lib/domain/communaute';
import {
  controlerPublication,
  jourDeCloture,
  lireRegles,
  phaseCampagne,
  PILOTE_MONTREAL,
  REGLES_PAR_DEFAUT,
  RESUME_REGLES_MAX,
  semainesDeCampagne,
  SEUIL_PUBLIC,
  validerCampagne,
  versionEnVigueur,
  type CampagneValidee,
  type ManquePublication,
  type PhaseCampagne,
  type ReglesCampagne,
  type SaisieCampagne,
  type StatutCampagne,
} from '@/lib/domain/campagnes';
import { statutsDesSemaines, type RaisonExclusion, type StatutSemaine } from '@/lib/domain/contributions';
import { jourDans } from '@/lib/domain/fuseaux';
import { ajouterJoursIso, estDateIso, formaterDateLongue, nettoyerTexte } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { prevenir } from './avis';
import {
  actualiserContributions,
  figerSemaine,
  ouvrirCalcul,
  recompter,
  versionsDe,
  type Calcul,
  type VersionReglement,
} from './contributions';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type {
  CampagneStockee,
  CompteurCampagneStocke,
  InscriptionCampagneStockee,
  PeriodeCampagneStockee,
} from './modele-decrit';
import { exigerAdresseConfirmee } from './securite-compte';

const INTROUVABLE = 'Ce challenge est introuvable : rouvrez la liste.';

/** Total montré à tous ; absent sous SEUIL_PUBLIC participants. */
export interface TotalPublic {
  metres: number;
  activites: number;
  participants: number;
  calculeLe: string;
}

export interface CarteCampagne {
  id: string;
  slug: string;
  statut: StatutCampagne;
  phase: PhaseCampagne;
  demonstration: boolean;
  titreFr: string;
  titreEn: string;
  accrocheFr: string;
  accrocheEn: string;
  debut: string;
  fin: string;
  fuseau: string;
  objectifM: number | null;
  total: TotalPublic | null;
}

export type PhaseSemaine = 'finie' | 'en-cours' | 'a-venir';

export interface SemainePublique {
  numero: number;
  debut: string;
  fin: string;
  phase: PhaseSemaine;
  close: boolean;
  /** Somme figée d'une semaine close ; absente sous SEUIL_PUBLIC personnes. */
  metres: number | null;
}

export interface VersionPublique extends VersionReglement {
  enVigueur: boolean;
}

export interface MaSemaine extends Omit<SemainePublique, 'metres'>, Omit<StatutSemaine, 'periodeId'> {}

export interface MaSortieComptee {
  sortieId: string;
  /** Null si la sortie a été déplacée loin des dates du challenge après la clôture de sa semaine. */
  date: string | null;
  distanceM: number | null;
  metres: number;
  raison: RaisonExclusion | null;
}

export interface MaParticipation {
  statut: InscriptionCampagneStockee['statut'];
  inscritLe: string;
  versionRegles: number;
  metres: number;
  comptees: number;
  semaines: MaSemaine[];
  /** De la plus récente à la plus ancienne. */
  sorties: MaSortieComptee[];
}

export interface PageCampagne extends CarteCampagne {
  descriptionFr: string;
  descriptionEn: string;
  semaines: SemainePublique[];
  reglement: VersionPublique[];
  /** Participation de la personne connectée ; null sans inscription ou sans connexion. */
  moi: MaParticipation | null;
}

function totalPublic(compteur: CompteurCampagneStocke | null): TotalPublic | null {
  if (!compteur || compteur.participants < SEUIL_PUBLIC) return null;
  const { metres, activites, participants, calculeLe } = compteur;
  return { metres, activites, participants, calculeLe };
}

/** Un challenge archivé est terminé, même arrêté avant sa dernière date. */
function phaseDe(campagne: CampagneStockee, maintenant: Date): PhaseCampagne {
  return campagne.statut === 'archivee' ? 'terminee' : phaseCampagne(campagne, maintenant);
}

function carteDe(campagne: CampagneStockee, compteur: CompteurCampagneStocke | null, maintenant: Date): CarteCampagne {
  return {
    id: campagne.id,
    slug: campagne.slug,
    statut: campagne.statut,
    phase: phaseDe(campagne, maintenant),
    demonstration: campagne.demonstration,
    titreFr: campagne.titreFr,
    titreEn: campagne.titreEn,
    accrocheFr: campagne.accrocheFr,
    accrocheEn: campagne.accrocheEn,
    debut: campagne.debut,
    fin: campagne.fin,
    fuseau: campagne.fuseau,
    objectifM: campagne.objectifM,
    total: totalPublic(compteur),
  };
}

/** Semaines gardées en base, ou celles qu'aurait un brouillon publié tel quel. */
async function semainesDe(d: Depots, campagne: CampagneStockee): Promise<PeriodeCampagneStockee[]> {
  if (campagne.statut !== 'brouillon') return d.campagnePeriodes.liste({ campagneId: campagne.id });
  return semainesDeCampagne(campagne.debut, campagne.fin).map((semaine) => ({
    ...semaine,
    id: `brouillon-${semaine.numero}`,
    campagneId: campagne.id,
    etat: 'ouverte',
    closeLe: null,
    metres: null,
    activites: null,
    participants: null,
    admissibles: null,
    rappeleeLe: null,
  }));
}

function semainePublique(semaine: PeriodeCampagneStockee, aujourdhui: string): SemainePublique {
  const { numero, debut, fin, etat, metres, participants } = semaine;
  return {
    numero,
    debut,
    fin,
    phase: aujourdhui < debut ? 'a-venir' : aujourdhui > fin ? 'finie' : 'en-cours',
    close: etat === 'close',
    metres: (participants ?? 0) >= SEUIL_PUBLIC ? metres : null,
  };
}

/** Ce qu'une personne inscrite lit d'elle-même : ses semaines, ses sorties, et pourquoi l'une ne compte pas. */
async function participationDe(
  d: Depots,
  campagne: CampagneStockee,
  semaines: readonly PeriodeCampagneStockee[],
  inscription: InscriptionCampagneStockee,
  aujourdhui: string,
): Promise<MaParticipation> {
  const { usagerId, statut, inscritLe, versionRegles } = inscription;
  const lignes = await d.campagneContributions.liste({ campagneId: campagne.id, usagerId }, { recentes: true });
  const legeres = await d.sorties.legeresDe(
    usagerId,
    ajouterJoursIso(campagne.debut, -1),
    ajouterJoursIso(campagne.fin, 1),
  );
  const parId = new Map(legeres.map((sortie) => [sortie.id, sortie]));
  const figees = await d.campagneAdmissibilites.liste({
    usagerId,
    periodeId: semaines.filter((s) => s.etat === 'close').map((s) => s.id),
  });
  const statuts = statutsDesSemaines(lignes, semaines);
  return {
    statut,
    inscritLe,
    versionRegles,
    metres: lignes.reduce((total, ligne) => total + ligne.metres, 0),
    comptees: lignes.filter((ligne) => ligne.statut === 'comptee').length,
    semaines: semaines.map((semaine, rang) => {
      const { numero, debut, fin, phase, close } = semainePublique(semaine, aujourdhui);
      // Une semaine close se lit dans sa liste figée : c'est elle qui fait foi.
      const figee = figees.find((ligne) => ligne.periodeId === semaine.id);
      const calcule = statuts[rang];
      return {
        numero,
        debut,
        fin,
        phase,
        close,
        admissible: figee?.admissible ?? calcule?.admissible ?? false,
        raison: figee ? figee.raison : (calcule?.raison ?? null),
        metres: calcule?.metres ?? 0,
        comptees: calcule?.comptees ?? 0,
      };
    }),
    sorties: lignes
      .map((ligne) => {
        const sortie = parId.get(ligne.sortieId);
        return {
          sortieId: ligne.sortieId,
          date: sortie?.date ?? null,
          distanceM: sortie?.distanceM ?? null,
          metres: ligne.metres,
          raison: ligne.raison,
        };
      })
      .sort((a, b) => (b.date ?? '').localeCompare(a.date ?? '')),
  };
}

const ORDRE_PHASES: Record<PhaseCampagne, number> = { 'en-cours': 0, 'a-venir': 1, terminee: 2 };

/** Ce qui court d'abord (fin la plus proche), puis ce qui vient, puis ce qui est fini, du plus récent au plus ancien. */
function rangerCartes(a: CarteCampagne, b: CarteCampagne): number {
  if (a.phase !== b.phase) return ORDRE_PHASES[a.phase] - ORDRE_PHASES[b.phase];
  if (a.phase === 'en-cours') return a.fin.localeCompare(b.fin);
  return a.phase === 'a-venir' ? a.debut.localeCompare(b.debut) : b.fin.localeCompare(a.fin);
}

async function compteursDe(d: Depots, ids: readonly string[]): Promise<Map<string, CompteurCampagneStocke>> {
  return new Map((await d.campagneCompteurs.liste({ campagneId: ids })).map((c) => [c.campagneId, c]));
}

/** Challenges publiés ou archivés, pour tout visiteur. */
export async function catalogueCampagnes(options?: OptionsStockage): Promise<CarteCampagne[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const campagnes = await d.campagnes.liste({ statut: ['publiee', 'archivee'] });
    const compteurs = await compteursDe(
      d,
      campagnes.map((c) => c.id),
    );
    return campagnes.map((c) => carteDe(c, compteurs.get(c.id) ?? null, maintenant)).sort(rangerCartes);
  });
}

/** Page d'un challenge. Un brouillon n'existe que pour l'équipe. */
export async function campagneParAdresse(
  slug: string,
  vue: Vue,
  options?: OptionsStockage,
): Promise<PageCampagne | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const campagne = await d.campagnes.trouver({ slug });
    if (!campagne || (campagne.statut === 'brouillon' && !vue.estAdmin)) return null;
    const aujourdhui = jourDans(maintenant, campagne.fuseau);
    const semaines = await semainesDe(d, campagne);
    const versions = await versionsDe(d, campagne.id);
    const enVigueur = versionEnVigueur(versions, aujourdhui)?.version;
    const inscription =
      vue.usagerId === null
        ? null
        : await d.campagneInscriptions.trouver({ campagneId: campagne.id, usagerId: vue.usagerId });
    return {
      ...carteDe(campagne, await d.campagneCompteurs.trouver({ campagneId: campagne.id }), maintenant),
      descriptionFr: campagne.descriptionFr,
      descriptionEn: campagne.descriptionEn,
      semaines: semaines.map((semaine) => semainePublique(semaine, aujourdhui)),
      reglement: versions.map((version) => ({ ...version, enVigueur: version.version === enVigueur })),
      moi: inscription ? await participationDe(d, campagne, semaines, inscription, aujourdhui) : null,
    };
  });
}

export interface MaCampagne extends CarteCampagne {
  metres: number;
  /** Semaine en cours ; null avant le début du challenge. */
  semaine: MaSemaine | null;
}

/** Challenges en cours ou à venir où la personne est inscrite (Mon espace). */
export async function mesCampagnes(usagerId: string, options?: OptionsStockage): Promise<MaCampagne[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const inscriptions = await d.campagneInscriptions.liste({ usagerId, statut: 'active' });
    if (inscriptions.length === 0) return [];
    const ids = inscriptions.map((i) => i.campagneId);
    const compteurs = await compteursDe(d, ids);
    const miennes: MaCampagne[] = [];
    for (const campagne of await d.campagnes.liste({ id: ids, statut: 'publiee' })) {
      const inscription = inscriptions.find((i) => i.campagneId === campagne.id);
      if (!inscription || phaseDe(campagne, maintenant) === 'terminee') continue;
      const aujourdhui = jourDans(maintenant, campagne.fuseau);
      const moi = await participationDe(d, campagne, await semainesDe(d, campagne), inscription, aujourdhui);
      miennes.push({
        ...carteDe(campagne, compteurs.get(campagne.id) ?? null, maintenant),
        metres: moi.metres,
        semaine: moi.semaines.find((s) => s.phase === 'en-cours') ?? null,
      });
    }
    return miennes.sort(rangerCartes);
  });
}

/** Section « challengesCollectifs » de l'export d'un compte : ses inscriptions, ses sorties jugées, ses semaines closes. */
export async function campagnesPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  const inscriptions = await d.campagneInscriptions.liste({ usagerId });
  if (inscriptions.length === 0) return [];
  const campagnes = await d.campagnes.liste({ id: inscriptions.map((i) => i.campagneId) });
  const lignes = await d.campagneContributions.liste({ usagerId });
  const sorties = new Map((await d.sorties.deAuteur(usagerId)).map((sortie) => [sortie.id, sortie]));
  const figees = await d.campagneAdmissibilites.liste({ usagerId });
  const semaines = await d.campagnePeriodes.liste({ id: figees.map((figee) => figee.periodeId) });
  return inscriptions.map((inscription) => {
    const campagne = campagnes.find((c) => c.id === inscription.campagneId);
    return {
      titre: campagne?.titreFr ?? null,
      adresse: campagne ? `/challenges/${campagne.slug}` : null,
      debut: campagne?.debut ?? null,
      fin: campagne?.fin ?? null,
      inscritLe: inscription.inscritLe,
      statut: inscription.statut,
      quitteeLe: inscription.quitteeLe,
      versionDuReglementLu: inscription.versionRegles,
      langueDuReglementLu: inscription.langue,
      sorties: lignes
        .filter((ligne) => ligne.campagneId === inscription.campagneId)
        .map((ligne) => ({
          date: sorties.get(ligne.sortieId)?.date ?? null,
          distanceM: sorties.get(ligne.sortieId)?.distanceM ?? null,
          metresComptes: ligne.metres,
          raison: ligne.raison,
          calculeeLe: ligne.calculeeLe,
        })),
      semainesCloses: semaines
        .filter((semaine) => semaine.campagneId === inscription.campagneId)
        .map((semaine) => {
          const figee = figees.find((f) => f.periodeId === semaine.id);
          return {
            debut: semaine.debut,
            fin: semaine.fin,
            validee: figee?.admissible ?? false,
            raison: figee?.raison ?? null,
          };
        }),
    };
  });
}

/**
 * Inscription. Le compteur se verrouille avant l'écriture : deux envois en même temps passent l'un après l'autre, et le
 * second trouve la ligne du premier. Un retour garde la date de première inscription.
 */
export async function rejoindreCampagne(
  usagerId: string,
  campagneId: string,
  langue: Locale,
  options?: OptionsStockage,
): Promise<'inscrit' | 'deja'> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    await exigerAdresseConfirmee(d, usagerId);
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    const calcul = await ouvrirCalcul(d, campagneId);
    if (!calcul) throw ErreurMetier.traduite('campaigns.notFound');
    const { campagne, versions } = calcul;
    if (phaseDe(campagne, maintenant) === 'terminee') throw ErreurMetier.traduite('campaigns.over');
    const avant = await d.campagneInscriptions.trouver({ campagneId, usagerId });
    if (avant?.statut === 'active') return 'deja';
    await d.campagneInscriptions.enregistrer({
      campagneId,
      usagerId,
      inscritLe: avant?.inscritLe ?? maintenant.toISOString(),
      statut: 'active',
      quitteeLe: null,
      versionRegles: versionEnVigueur(versions, jourDans(maintenant, campagne.fuseau))?.version ?? 1,
      langue,
    });
    await actualiserContributions(d, usagerId, maintenant, campagneId);
    return 'inscrit';
  });
}

/** Départ, à tout moment. Ses kilomètres des semaines ouvertes quittent le total ; ceux des semaines closes y restent. */
export async function quitterCampagne(usagerId: string, campagneId: string, options?: OptionsStockage): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    if (!(await ouvrirCalcul(d, campagneId))) throw ErreurMetier.traduite('campaigns.notFound');
    const parti = await d.campagneInscriptions.modifier(
      { campagneId, usagerId, statut: 'active' },
      { statut: 'quittee', quitteeLe: maintenant.toISOString() },
    );
    if (parti === 0) return;
    await actualiserContributions(d, usagerId, maintenant, campagneId);
    // Comme pour un club : ce qu'il disait part avec lui, et un courriel en attente n'a plus d'objet.
    await d.avis.supprimer({ usagerId, campagneId });
  });
}

export interface LigneCampagne extends CarteCampagne {
  /** Nombre réel d'inscriptions actives, sans seuil : page de l'équipe. */
  participants: number;
  metres: number;
}

export async function campagnesPourEquipe(vue: Vue, options?: OptionsStockage): Promise<LigneCampagne[]> {
  exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const campagnes = await d.campagnes.liste({}, { recentes: true });
    const compteurs = await compteursDe(
      d,
      campagnes.map((c) => c.id),
    );
    return campagnes.map((campagne) => {
      const compteur = compteurs.get(campagne.id) ?? null;
      return {
        ...carteDe(campagne, compteur, maintenant),
        participants: compteur?.participants ?? 0,
        metres: compteur?.metres ?? 0,
      };
    });
  });
}

export interface SemaineEquipe extends PeriodeCampagneStockee {
  /** Premier jour où la semaine peut être close. */
  clotureLe: string;
  cloturable: boolean;
}

export interface FicheCampagne extends CampagneStockee {
  phase: PhaseCampagne;
  manque: ManquePublication[];
  versions: VersionReglement[];
  semaines: SemaineEquipe[];
  compteur: CompteurCampagneStocke | null;
  departs: number;
  /** Sorties écartées, par raison : des nombres, sans personne. */
  exclusions: { raison: RaisonExclusion; sorties: number }[];
}

function manqueDe(campagne: CampagneStockee, versions: readonly VersionReglement[], maintenant: Date) {
  return controlerPublication(campagne, versions.at(-1)?.regles ?? null, maintenant);
}

export async function campagnePourEquipe(
  vue: Vue,
  campagneId: string,
  options?: OptionsStockage,
): Promise<FicheCampagne | null> {
  exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const campagne = await d.campagnes.trouver({ id: campagneId });
    if (!campagne) return null;
    const aujourdhui = jourDans(maintenant, campagne.fuseau);
    const versions = await versionsDe(d, campagneId);
    const exclusions = await d.campagneContributions.grouper('raison', 'metres', { campagneId, statut: 'exclue' });
    return {
      ...campagne,
      phase: phaseDe(campagne, maintenant),
      manque: campagne.statut === 'brouillon' ? manqueDe(campagne, versions, maintenant) : [],
      versions,
      semaines: (await semainesDe(d, campagne)).map((semaine) => {
        const clotureLe = jourDeCloture(semaine.fin, versions);
        return {
          ...semaine,
          clotureLe,
          cloturable: campagne.statut === 'publiee' && semaine.etat === 'ouverte' && aujourdhui >= clotureLe,
        };
      }),
      compteur: await d.campagneCompteurs.trouver({ campagneId }),
      departs: await d.campagneInscriptions.compter({ campagneId, statut: 'quittee' }),
      exclusions: exclusions
        .map(({ cle, lignes }) => ({ raison: cle as RaisonExclusion, sorties: lignes }))
        .sort((a, b) => b.sorties - a.sorties),
    };
  });
}

function saisieValide(saisie: SaisieCampagne): CampagneValidee {
  const validation = validerCampagne(saisie);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Saisie incomplète.');
  return validation.valeur;
}

/** Écrit un challenge ; une adresse déjà prise devient un message clair. */
async function ecrire(ecriture: () => Promise<unknown>): Promise<void> {
  try {
    await ecriture();
  } catch (erreur) {
    if (erreur instanceof ErreurConflit) throw new ErreurMetier('Cette adresse est déjà prise par un autre challenge.');
    throw erreur;
  }
}

async function insererBrouillon(
  d: Depots,
  valeur: CampagneValidee,
  creeParId: string,
  instant: string,
): Promise<string> {
  const id = randomUUID();
  await ecrire(() =>
    d.campagnes.inserer({
      id,
      ...valeur,
      statut: 'brouillon',
      demonstration: false,
      creeParId,
      creeLe: instant,
      modifieLe: instant,
      publieeLe: null,
      archiveeLe: null,
      departAnnonceLe: null,
    }),
  );
  await d.campagneRegles.inserer({
    campagneId: id,
    version: 1,
    effetLe: valeur.debut,
    contenu: REGLES_PAR_DEFAUT,
    resumeFr: '',
    resumeEn: '',
    creeLe: instant,
  });
  return id;
}

/** Nouveau brouillon, avec le règlement par défaut. */
export async function creerCampagne(vue: Vue, saisie: SaisieCampagne, options?: OptionsStockage): Promise<string> {
  const acteur = exigerEquipe(vue);
  const valeur = saisieValide(saisie);
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction((d) => insererBrouillon(d, valeur, acteur, instant));
}

/** Brouillon du pilote de Montréal : quatre semaines entières à partir du lundi qui suit, textes et objectif proposés. */
export async function creerPilote(vue: Vue, options?: OptionsStockage): Promise<string> {
  const acteur = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const aujourdhui = jourDans(maintenant, PILOTE_MONTREAL.fuseau);
  const jourSemaine = (new Date(`${aujourdhui}T00:00:00Z`).getUTCDay() + 6) % 7;
  const debut = ajouterJoursIso(aujourdhui, 7 - jourSemaine);
  const saisie = { ...PILOTE_MONTREAL, debut, fin: ajouterJoursIso(debut, 27) };
  return stockageDe(options).transaction(async (d) => {
    let slug = PILOTE_MONTREAL.slug;
    for (let rang = 2; await d.campagnes.trouver({ slug }); rang += 1) slug = `${PILOTE_MONTREAL.slug}-${rang}`;
    return insererBrouillon(d, saisieValide({ ...saisie, slug }), acteur, maintenant.toISOString());
  });
}

async function campagneVerrouillee(d: Depots, id: string): Promise<CampagneStockee> {
  const campagne = await d.campagnes.trouver({ id }, { verrouiller: true });
  if (!campagne) throw new ErreurMetier(INTROUVABLE);
  return campagne;
}

const NOMS_CHAMPS: Record<ManquePublication, string> = {
  slug: 'l’adresse',
  titreFr: 'le titre français',
  titreEn: 'le titre anglais',
  accrocheFr: 'l’accroche française',
  accrocheEn: 'l’accroche anglaise',
  descriptionFr: 'la description française',
  descriptionEn: 'la description anglaise',
  debut: 'le premier jour',
  fin: 'un dernier jour qui n’est pas passé',
  fuseau: 'le fuseau horaire',
  objectifM: 'l’objectif',
  regles: 'le règlement',
};

export function nomsDesManques(manque: readonly ManquePublication[]): string {
  return new Intl.ListFormat('fr-CA', { type: 'conjunction' }).format(manque.map((champ) => NOMS_CHAMPS[champ]));
}

/**
 * Corrige un challenge. Tout change tant qu'il est en brouillon. Publié, ses textes et son objectif se corrigent encore,
 * pas son adresse, ses dates ni son fuseau : des personnes s'y sont inscrites en les lisant.
 */
export async function modifierCampagne(
  vue: Vue,
  campagneId: string,
  saisie: SaisieCampagne,
  options?: OptionsStockage,
): Promise<void> {
  exigerEquipe(vue);
  const valeur = saisieValide(saisie);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const campagne = await campagneVerrouillee(d, campagneId);
    if (campagne.statut !== 'brouillon') {
      const fixes = ['slug', 'debut', 'fin', 'fuseau'] as const;
      if (fixes.some((champ) => campagne[champ] !== valeur[champ])) {
        throw new ErreurMetier('Après la publication, l’adresse, les dates et le fuseau ne changent plus.');
      }
      const textes = { ...campagne, ...valeur };
      // Corriger un texte reste permis une fois le challenge fini : seule sa date de fin est alors passée.
      const vides = manqueDe(textes, await versionsDe(d, campagneId), maintenant).filter((champ) => champ !== 'fin');
      if (vides.length > 0)
        throw new ErreurMetier(`Un challenge publié garde tous ses textes : ${nomsDesManques(vides)}.`);
    }
    await ecrire(() => d.campagnes.modifier({ id: campagneId }, { ...valeur, modifieLe: maintenant.toISOString() }));
    if (campagne.statut === 'brouillon') {
      await d.campagneRegles.modifier({ campagneId, version: 1 }, { effetLe: valeur.debut });
    }
  });
}

/** Date d'effet et résumé de ce qui change ; sans objet pour un brouillon, dont la première version est récrite. */
export interface AnnonceRegles {
  effetLe: string;
  resumeFr: string;
  resumeEn: string;
}

/**
 * Change le règlement. Publié, il gagne une version datée de demain au plus tôt : une sortie déjà faite garde les règles
 * du jour où elle a été courue.
 */
export async function definirRegles(
  vue: Vue,
  campagneId: string,
  regles: ReglesCampagne,
  annonce: AnnonceRegles,
  options?: OptionsStockage,
): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const contenu = lireRegles(regles);
  if (contenu === null)
    throw new ErreurMetier('Ce règlement ne tient pas : vérifiez la distance, le plafond et le délai.');
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const campagne = await campagneVerrouillee(d, campagneId);
    if (campagne.statut === 'brouillon') {
      await d.campagneRegles.modifier({ campagneId, version: 1 }, { contenu });
      await d.campagnes.modifier({ id: campagneId }, { modifieLe: maintenant.toISOString() });
      return;
    }
    if (phaseDe(campagne, maintenant) === 'terminee') {
      throw new ErreurMetier('Ce challenge est terminé : son règlement ne change plus.');
    }
    const effetLe = annonce.effetLe.trim();
    const derniere = (await versionsDe(d, campagneId)).at(-1);
    const demain = ajouterJoursIso(jourDans(maintenant, campagne.fuseau), 1);
    const auPlusTot = [demain, ajouterJoursIso(derniere?.effetLe ?? campagne.debut, 1)].sort().at(-1) ?? demain;
    if (!estDateIso(effetLe) || effetLe < auPlusTot || effetLe > campagne.fin) {
      throw new ErreurMetier(
        `Choisissez une date d’effet entre le ${formaterDateLongue(auPlusTot)}${
          auPlusTot === demain ? ' (demain)' : ''
        } et le ${formaterDateLongue(campagne.fin)}.`,
      );
    }
    const resumeFr = nettoyerTexte(annonce.resumeFr);
    const resumeEn = nettoyerTexte(annonce.resumeEn);
    if (resumeFr === '' || resumeEn === '' || Math.max(resumeFr.length, resumeEn.length) > RESUME_REGLES_MAX) {
      throw new ErreurMetier(
        `Dites ce qui change, en français et en anglais, en ${RESUME_REGLES_MAX} caractères au plus.`,
      );
    }
    await d.campagneRegles.inserer({
      campagneId,
      version: (derniere?.version ?? 0) + 1,
      effetLe,
      contenu,
      resumeFr,
      resumeEn,
      creeLe: maintenant.toISOString(),
    });
    const inscrits = await d.campagneInscriptions.liste({ campagneId, statut: 'active' });
    const sujet = { type: 'challenge-reglement', campagneId, periodeId: null } as const;
    await prevenir(
      d,
      sujet,
      inscrits.map((inscription) => inscription.usagerId),
      maintenant,
    );
    await tracer(d, 'campagne.regler', acteurId, campagneId, maintenant);
  });
}

function tracer(
  d: Depots,
  action: 'campagne.publier' | 'campagne.regler' | 'campagne.archiver' | 'campagne.clore',
  acteurId: string,
  campagneId: string,
  maintenant: Date,
) {
  return noterEvenement(
    d,
    { action, acteurId, acteurRole: 'administrateur', cibleType: 'campagne', cibleId: campagneId },
    maintenant,
  );
}

/** Publie un brouillon complet : ses semaines et son compteur naissent avec lui. */
export async function publierCampagne(vue: Vue, campagneId: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const campagne = await campagneVerrouillee(d, campagneId);
    if (campagne.statut !== 'brouillon') throw new ErreurMetier('Ce challenge est déjà publié.');
    const manque = manqueDe(campagne, await versionsDe(d, campagneId), maintenant);
    if (manque.length > 0) throw new ErreurMetier(`Avant de publier, il manque ${nomsDesManques(manque)}.`);
    for (const semaine of semainesDeCampagne(campagne.debut, campagne.fin)) {
      await d.campagnePeriodes.inserer({
        id: randomUUID(),
        campagneId,
        ...semaine,
        etat: 'ouverte',
        closeLe: null,
        metres: null,
        activites: null,
        participants: null,
        admissibles: null,
        rappeleeLe: null,
      });
    }
    await d.campagneCompteurs.inserer({ campagneId, metres: 0, activites: 0, participants: 0, calculeLe: instant });
    await d.campagnes.modifier({ id: campagneId }, { statut: 'publiee', publieeLe: instant, modifieLe: instant });
    await tracer(d, 'campagne.publier', acteurId, campagneId, maintenant);
  });
}

/** Challenge publié, prêt pour un calcul de l'équipe. */
async function calculPublie(d: Depots, campagneId: string): Promise<Calcul> {
  const calcul = await ouvrirCalcul(d, campagneId);
  if (calcul) return calcul;
  const brouillon = await d.campagnes.trouver({ id: campagneId });
  throw new ErreurMetier(brouillon ? 'Ce challenge n’est pas encore publié.' : INTROUVABLE);
}

/** Arrête un challenge et garde sa page : les semaines encore ouvertes sont closes telles quelles. */
export async function archiverCampagne(vue: Vue, campagneId: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  const instant = maintenant.toISOString();
  await stockageDe(options).transaction(async (d) => {
    const calcul = await calculPublie(d, campagneId);
    if (calcul.campagne.statut === 'archivee') throw new ErreurMetier('Ce challenge est déjà archivé.');
    for (const semaine of calcul.semaines) {
      if (semaine.etat === 'ouverte') await figerSemaine(d, calcul, semaine, maintenant);
    }
    await recompter(d, campagneId, maintenant);
    await d.campagnes.modifier({ id: campagneId }, { statut: 'archivee', archiveeLe: instant, modifieLe: instant });
    await tracer(d, 'campagne.archiver', acteurId, campagneId, maintenant);
  });
}

/** Clôture à la main, une fois le délai de correction passé : le règlement le promet aux participants. */
export async function cloreSemaine(vue: Vue, periodeId: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const campagneId = (await d.campagnePeriodes.trouver({ id: periodeId }))?.campagneId;
    if (campagneId === undefined) throw new ErreurMetier('Cette semaine est introuvable : rouvrez la fiche.');
    const calcul = await calculPublie(d, campagneId);
    const semaine = calcul.semaines.find((s) => s.id === periodeId);
    if (semaine?.etat !== 'ouverte') throw new ErreurMetier('Cette semaine est déjà close.');
    const clotureLe = jourDeCloture(semaine.fin, calcul.versions);
    if (jourDans(maintenant, calcul.campagne.fuseau) < clotureLe) {
      throw new ErreurMetier(
        `Cette semaine se corrige encore, jusqu’au ${formaterDateLongue(ajouterJoursIso(clotureLe, -1))} compris.`,
      );
    }
    await figerSemaine(d, calcul, semaine, maintenant);
    await recompter(d, campagneId, maintenant);
    await tracer(d, 'campagne.clore', acteurId, campagneId, maintenant);
  });
}

export interface BilanReconciliation {
  /** Lignes du registre ajoutées, changées ou retirées. */
  lignes: number;
  /** Total affiché avant et après, en mètres. */
  avant: number;
  apres: number;
}

/**
 * Rejoue tout le calcul depuis les sorties, une personne par transaction, puis le total. Un total juste ne change pas ;
 * un écart se lit dans le bilan. Les semaines closes gardent leurs sommes figées.
 */
export async function reconcilierCampagne(
  vue: Vue,
  campagneId: string,
  options?: OptionsStockage,
): Promise<BilanReconciliation> {
  exigerEquipe(vue);
  const stockage = stockageDe(options);
  const maintenant = maintenantDe(options);
  const { avant, inscrits } = await stockage.lire(async (d) => {
    const compteur = await d.campagneCompteurs.trouver({ campagneId });
    if (!compteur) throw new ErreurMetier(INTROUVABLE);
    const inscriptions = await d.campagneInscriptions.liste({ campagneId });
    return { avant: compteur.metres, inscrits: inscriptions.map((i) => i.usagerId) };
  });
  let lignes = 0;
  for (const usagerId of inscrits) {
    lignes += await stockage.transaction((d) => actualiserContributions(d, usagerId, maintenant, campagneId));
  }
  const { metres } = await stockage.transaction(async (d) => {
    await calculPublie(d, campagneId);
    return recompter(d, campagneId, maintenant);
  });
  return { lignes, avant, apres: metres };
}

/** Retire un brouillon. Un challenge publié s'archive : des personnes l'ont rejoint. */
export async function supprimerBrouillon(vue: Vue, campagneId: string, options?: OptionsStockage): Promise<void> {
  exigerEquipe(vue);
  await stockageDe(options).transaction(async (d) => {
    const campagne = await campagneVerrouillee(d, campagneId);
    if (campagne.statut !== 'brouillon') {
      throw new ErreurMetier('Ce challenge a été publié : archivez-le, il ne se supprime pas.');
    }
    await d.campagnes.supprimer({ id: campagneId });
  });
}
