/**
 * Stages de course (docs/stages.md) : ce que lisent un visiteur, une personne connectée et l'équipe, la demande d'intérêt
 * et son retrait, les gestes de l'administration.
 *
 * Confidentialité : le nombre de demandes n'est montré qu'à l'équipe ; la liste des personnes s'ouvre à part, et chaque
 * lecture est inscrite au journal. Une demande n'est ni une inscription ni une réservation : elle ne prend aucune place.
 */
import { randomUUID } from 'node:crypto';
import type { ActionAudit } from '@/lib/domain/audit';
import { initialiserInteret, modifierInteret } from '@/lib/domain/camps-interet';
import type { Vue } from '@/lib/domain/communaute';
import {
  ACCORD_INTERET,
  campDe,
  changeLEssentiel,
  finDeGarde,
  joursDuStage,
  joursIncomplets,
  manquesStage,
  MOTIFS_FERMETURE,
  phaseStage,
  TEXTES_JOUR,
  validerStage,
  type FicheStage,
  type JourStage,
  type ManqueStage,
  type PhaseStage,
  type SaisieStage,
} from '@/lib/domain/stages';
import type { Locale } from '@/lib/i18n/locales';
import { textesStages } from '@/lib/i18n/textes/stages';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { ErreurConflit, maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { InteretStageStocke, StageStocke } from './modele-decrit';
import { exigerAdresseConfirmee } from './securite-compte';

export type RefusStage = keyof (typeof textesStages)['fr']['refus'];

/** Refus montré à une personne connectée, dans la langue de sa page. */
export class ErreurStage extends ErreurMetier {
  readonly raison: RefusStage;

  constructor(raison: RefusStage) {
    super(textesStages.fr.refus[raison]);
    this.raison = raison;
  }

  override dans(langue: Locale): string {
    return textesStages[langue].refus[this.raison];
  }
}

const CARTE = [
  'id',
  'slug',
  'titreFr',
  'titreEn',
  'resumeFr',
  'resumeEn',
  'lieuFr',
  'lieuEn',
  'debut',
  'fin',
  'fuseau',
  'niveau',
  'places',
] as const satisfies readonly (keyof StageStocke)[];
const DETAILS = [
  'descriptionFr',
  'descriptionEn',
  'encadrementFr',
  'encadrementEn',
  'conditionsFr',
  'conditionsEn',
  'contact',
  'version',
] as const satisfies readonly (keyof StageStocke)[];

const choisir = <T extends object, C extends keyof T>(objet: T, champs: readonly C[]) =>
  Object.fromEntries(champs.map((champ) => [champ, objet[champ]])) as Pick<T, C>;

export type CarteStage = Pick<StageStocke, (typeof CARTE)[number]> & { phase: PhaseStage };

/** Demande de la personne connectée. */
export interface MaDemande {
  creeLe: string;
  /** Jour où l'équipe a noté lui avoir écrit. */
  contacteLe: string | null;
  /** Faux si elle est à refaire : les dates, le lieu ou le niveau ont changé depuis, ou elle est suspendue. */
  aJour: boolean;
  /** Suspendue par une reprise après sauvegarde : l'équipe ne la lit ni ne la compte. */
  suspendue: boolean;
}

export type PageStage = CarteStage &
  Pick<StageStocke, (typeof DETAILS)[number]> & { jours: JourStage[]; moi: MaDemande | null };

const estPublic = (stage: StageStocke) => stage.statut === 'publie' || stage.statut === 'ferme';

function carteDe(stage: StageStocke, demandes: number, maintenant: Date): CarteStage {
  return { ...choisir(stage, CARTE), phase: phaseStage(stage, demandes, maintenant) };
}

function demandeDe({ creeLe, contacteLe, versionLue, suspendueLe }: InteretStageStocke, stage: StageStocke): MaDemande {
  const suspendue = suspendueLe !== null;
  return { creeLe, contacteLe, aJour: !suspendue && versionLue === stage.version, suspendue };
}

/** Les demandes qui comptent, pour l'équipe comme pour la limite du stage : une demande suspendue n'en est pas. */
const EN_COURS = { suspendueLe: null } as const;

/** Nombre de demandes par stage. */
async function demandesPar(d: Depots, stages: readonly StageStocke[]): Promise<Map<string, number>> {
  const groupes = await d.stageInterets.grouper('stageId', 'versionLue', {
    ...EN_COURS,
    stageId: stages.map((s) => s.id),
  });
  return new Map(groupes.map((groupe) => [groupe.cle, groupe.lignes]));
}

async function programmeDe(d: Depots, stageId: string): Promise<JourStage[]> {
  const jours = await d.stageJours.liste({ stageId });
  return jours.map((jour) => choisir(jour, ['numero', ...TEXTES_JOUR])).sort((a, b) => a.numero - b.numero);
}

/** Stages publics à venir ou en cours, du plus proche au plus lointain. Un stage annulé ne garde que sa page. */
export async function catalogueStages(options?: OptionsStockage): Promise<CarteStage[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const stages = await d.stages.liste({ statut: ['publie', 'ferme'] });
    const demandes = await demandesPar(d, stages);
    return stages
      .map((stage) => carteDe(stage, demandes.get(stage.id) ?? 0, maintenant))
      .filter((stage) => stage.phase !== 'annule' && stage.phase !== 'termine')
      .sort((a, b) => a.debut.localeCompare(b.debut));
  });
}

/** Demandes de la personne, même pour un stage retiré du site : elle peut toujours les retirer. */
export async function mesDemandes(
  usagerId: string,
  options?: OptionsStockage,
): Promise<{ stage: CarteStage; demande: MaDemande }[]> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const interets = await d.stageInterets.liste({ usagerId }, { recentes: true });
    const stages = await d.stages.liste({ id: interets.map((interet) => interet.stageId) });
    const demandes = await demandesPar(d, stages);
    return interets.flatMap((interet) => {
      const stage = stages.find((s) => s.id === interet.stageId);
      if (!stage) return [];
      return [{ stage: carteDe(stage, demandes.get(stage.id) ?? 0, maintenant), demande: demandeDe(interet, stage) }];
    });
  });
}

/** Page d'un stage. Un brouillon ou un stage archivé n'existe que pour l'équipe. */
export async function stagePour(slug: string, vue: Vue, options?: OptionsStockage): Promise<PageStage | null> {
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const stage = await d.stages.trouver({ slug });
    if (!stage || !(estPublic(stage) || vue.estAdmin)) return null;
    const mien =
      vue.usagerId === null ? null : await d.stageInterets.trouver({ stageId: stage.id, usagerId: vue.usagerId });
    const demandes = await d.stageInterets.compter({ ...EN_COURS, stageId: stage.id });
    return {
      ...carteDe(stage, demandes, maintenant),
      ...choisir(stage, DETAILS),
      jours: await programmeDe(d, stage.id),
      moi: mien && demandeDe(mien, stage),
    };
  });
}

/**
 * Signale l'intérêt d'une personne pour la version du stage qu'elle a lue. Un second envoi ne crée rien ; si le stage a
 * changé depuis ou si la demande est suspendue, il la confirme. Le stage est verrouillé : deux personnes ne prennent pas la
 * dernière demande.
 */
export async function signalerInteret(
  usagerId: string,
  lu: { stageId: string; version: number; accordVersion: string; langue: Locale },
  options?: OptionsStockage,
): Promise<'enregistree' | 'deja'> {
  if (lu.accordVersion !== ACCORD_INTERET.version) throw new ErreurStage('accord');
  const instant = maintenantDe(options).toISOString();
  return stockageDe(options).transaction(async (d) => {
    await exigerAdresseConfirmee(d, usagerId);
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    const stage = await d.stages.trouver({ id: lu.stageId }, { verrouiller: true });
    if (!stage || !estPublic(stage)) throw new ErreurStage('introuvable');
    const cle = { stageId: stage.id, usagerId };
    const avant = await d.stageInterets.trouver(cle);
    if (avant && demandeDe(avant, stage).aJour) return 'deja';
    if (lu.version !== stage.version) throw new ErreurStage('change');
    // Une demande à confirmer compte déjà : elle ne se heurte pas à la limite. Suspendue, elle ne compte plus.
    const comptee = avant !== null && avant.suspendueLe === null;
    const autres = (await d.stageInterets.compter({ ...EN_COURS, stageId: stage.id })) - (comptee ? 1 : 0);
    const decision = modifierInteret(
      campDe(stage, autres),
      initialiserInteret(stage.id),
      { revision: 1, action: 'exprimer' },
      instant,
    );
    if (!decision.ok) {
      const raison = decision.raison;
      throw new ErreurStage(raison === 'complete' || raison === 'periode' ? raison : 'inconnue');
    }
    await d.stageInterets.enregistrer({
      ...cle,
      creeLe: avant?.creeLe ?? instant,
      langue: lu.langue,
      accordVersion: lu.accordVersion,
      versionLue: stage.version,
      contacteLe: avant?.contacteLe ?? null,
      suspendueLe: null,
    });
    return 'enregistree';
  });
}

/** Retire et efface la demande, à tout moment. Vrai s'il y en avait une. */
export async function retirerInteret(usagerId: string, stageId: string, options?: OptionsStockage): Promise<boolean> {
  return stockageDe(options).transaction(async (d) => {
    await d.usagers.verrouiller(usagerId, { sansCle: true });
    return (await d.stageInterets.supprimer({ stageId, usagerId })) > 0;
  });
}

// --- Équipe : messages en français, comme toute l'administration.

const NOMS_MANQUES: Record<ManqueStage, string> = {
  titreFr: 'le titre français',
  titreEn: 'le titre anglais',
  resumeFr: 'le résumé français',
  resumeEn: 'le résumé anglais',
  lieuFr: 'le lieu en français',
  lieuEn: 'le lieu en anglais',
  descriptionFr: 'la description française',
  descriptionEn: 'la description anglaise',
  encadrementFr: 'l’encadrement en français',
  encadrementEn: 'l’encadrement en anglais',
  conditionsFr: 'les conditions en français',
  conditionsEn: 'les conditions en anglais',
  dates: 'un premier jour à venir',
  places: 'le nombre de places',
  contact: 'l’adresse de contact',
  programme: 'le programme de chaque jour, dans les deux langues',
};

export function nomsDesManques(manques: readonly ManqueStage[]): string {
  return new Intl.ListFormat('fr-CA', { type: 'conjunction' }).format(manques.map((manque) => NOMS_MANQUES[manque]));
}

export type LigneStage = CarteStage & Pick<StageStocke, 'statut' | 'reluLe'> & { demandes: number };

export async function stagesPourEquipe(vue: Vue, options?: OptionsStockage): Promise<LigneStage[]> {
  exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const stages = await d.stages.liste({}, { recentes: true });
    const demandes = await demandesPar(d, stages);
    return stages.map((stage) => {
      const nombre = demandes.get(stage.id) ?? 0;
      const { statut, reluLe } = stage;
      return { ...carteDe(stage, nombre, maintenant), statut, reluLe, demandes: nombre };
    });
  });
}

export interface FicheStageEquipe extends StageStocke {
  phase: PhaseStage;
  demandes: number;
  jours: JourStage[];
  manques: ManqueStage[];
  /** Journées à finir d'écrire. */
  aEcrire: number[];
  /** Pseudo de la personne qui a relu ; null si son compte n'existe plus. */
  reluPar: string | null;
}

export async function stagePourEquipe(
  vue: Vue,
  id: string,
  options?: OptionsStockage,
): Promise<FicheStageEquipe | null> {
  exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const stage = await d.stages.trouver({ id });
    if (!stage) return null;
    const jours = await programmeDe(d, id);
    const demandes = await d.stageInterets.compter({ ...EN_COURS, stageId: id });
    return {
      ...stage,
      phase: phaseStage(stage, demandes, maintenant),
      demandes,
      jours,
      manques: manquesStage(stage, jours, maintenant),
      aEcrire: joursIncomplets(stage, jours),
      reluPar: stage.reluParId === null ? null : ((await d.usagers.parId(stage.reluParId))?.pseudo ?? null),
    };
  });
}

function ficheValide(saisie: SaisieStage): FicheStage {
  const validation = validerStage(saisie);
  if (validation.ok) return validation.valeur;
  throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Saisie à corriger.');
}

async function ecrire(ecriture: () => Promise<unknown>): Promise<void> {
  try {
    await ecriture();
  } catch (erreur) {
    if (erreur instanceof ErreurConflit) throw new ErreurMetier('Cette adresse est déjà prise par un autre stage.');
    throw erreur;
  }
}

/** Stage à changer. `vuLe` : état que la personne avait sous les yeux ; un autre geste a pu passer entre-temps. */
async function stageVerrouille(d: Depots, id: string, vuLe?: string): Promise<StageStocke> {
  const stage = await d.stages.trouver({ id }, { verrouiller: true });
  if (!stage) throw new ErreurMetier('Ce stage est introuvable : rouvrez la liste.');
  if (vuLe !== undefined && vuLe !== stage.modifieLe) {
    throw new ErreurMetier('Ce stage a changé depuis que vous avez ouvert la page : rechargez-la avant de continuer.');
  }
  return stage;
}

const tracer = (d: Depots, action: ActionAudit, acteurId: string, stageId: string, maintenant: Date) =>
  noterEvenement(
    d,
    { action, acteurId, acteurRole: 'administrateur', cibleType: 'stage', cibleId: stageId, signalementId: null },
    maintenant,
  );

export async function creerStage(vue: Vue, saisie: SaisieStage, options?: OptionsStockage): Promise<string> {
  const creeParId = exigerEquipe(vue);
  const fiche = ficheValide(saisie);
  const instant = maintenantDe(options).toISOString();
  const id = randomUUID();
  await stockageDe(options).transaction((d) =>
    ecrire(() =>
      d.stages.inserer({
        id,
        ...fiche,
        statut: 'brouillon',
        version: 1,
        reluLe: null,
        reluParId: null,
        creeParId,
        creeLe: instant,
        modifieLe: instant,
        publieLe: null,
        fermeLe: null,
        motifFermeture: null,
        archiveLe: null,
      }),
    ),
  );
  return id;
}

const ARCHIVE = 'Un stage archivé ne change plus.';
const contenuChange = { reluLe: null, reluParId: null } as const;

/**
 * Corrige la fiche ; la relecture est à refaire. Publié, un stage garde son adresse et tous ses textes ; un changement de
 * dates, de lieu ou de niveau est dit aux personnes qui avaient signalé leur intérêt.
 */
export async function modifierStage(
  vue: Vue,
  id: string,
  saisie: SaisieStage,
  vuLe: string,
  options?: OptionsStockage,
): Promise<void> {
  exigerEquipe(vue);
  const fiche = ficheValide(saisie);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id, vuLe);
    if (stage.statut === 'archive') throw new ErreurMetier(ARCHIVE);
    const programme = await programmeDe(d, id);
    const jours = joursDuStage(fiche).length;
    if (programme.some((jour) => jour.numero > jours)) {
      throw new ErreurMetier(`Le programme va plus loin que ${jours} jours : videz d’abord les journées en trop.`);
    }
    if (stage.publieLe !== null) {
      if (fiche.slug !== stage.slug) throw new ErreurMetier('Après la publication, l’adresse ne change plus.');
      // Allonger un stage laisse ses nouvelles journées à écrire : la page le dit.
      const vides = manquesStage(fiche, programme, maintenant).filter((m) => m !== 'dates' && m !== 'programme');
      if (vides.length > 0)
        throw new ErreurMetier(`Un stage publié garde tout son contenu : ${nomsDesManques(vides)}.`);
    }
    const essentiel = stage.publieLe !== null && changeLEssentiel(stage, fiche);
    await ecrire(() =>
      d.stages.modifier(
        { id },
        {
          ...fiche,
          ...contenuChange,
          version: stage.version + (essentiel ? 1 : 0),
          modifieLe: maintenant.toISOString(),
        },
      ),
    );
  });
}

export async function enregistrerProgramme(
  vue: Vue,
  id: string,
  programme: readonly JourStage[],
  vuLe: string,
  options?: OptionsStockage,
): Promise<void> {
  exigerEquipe(vue);
  const modifieLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id, vuLe);
    if (stage.statut === 'archive') throw new ErreurMetier(ARCHIVE);
    const jours = joursDuStage(stage).length;
    if (programme.some((jour) => jour.numero < 1 || jour.numero > jours)) {
      throw new ErreurMetier(`Ce stage compte ${jours} jours : une journée du programme n’en fait pas partie.`);
    }
    if (stage.publieLe !== null && joursIncomplets(stage, programme).length > 0) {
      throw new ErreurMetier('Un stage publié garde le programme de chaque jour, dans les deux langues.');
    }
    await d.stageJours.supprimer({ stageId: id });
    for (const jour of programme) await d.stageJours.inserer({ stageId: id, ...jour });
    await d.stages.modifier({ id }, { ...contenuChange, modifieLe });
  });
}

/** Relecture du contenu affiché : `vuLe` garantit que c'est bien lui. La même personne peut écrire et relire. */
export async function relireStage(vue: Vue, id: string, vuLe: string, options?: OptionsStockage): Promise<void> {
  const reluParId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id, vuLe);
    if (stage.statut === 'archive') throw new ErreurMetier(ARCHIVE);
    const manques = manquesStage(stage, await programmeDe(d, id), maintenant).filter(
      (manque) => manque !== 'dates' || stage.publieLe === null,
    );
    if (manques.length > 0) throw new ErreurMetier(`Il manque ${nomsDesManques(manques)}.`);
    await d.stages.modifier({ id }, { reluLe: maintenant.toISOString(), reluParId });
    await tracer(d, 'stage.relire', reluParId, id, maintenant);
  });
}

export async function publierStage(vue: Vue, id: string, vuLe: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id, vuLe);
    if (stage.statut !== 'brouillon') throw new ErreurMetier('Ce stage est déjà publié.');
    const manques = manquesStage(stage, await programmeDe(d, id), maintenant);
    if (manques.length > 0) throw new ErreurMetier(`Il manque ${nomsDesManques(manques)}.`);
    if (stage.reluLe === null)
      throw new ErreurMetier('Relisez d’abord ce stage : il a changé depuis la dernière relecture.');
    await d.stages.modifier({ id }, { statut: 'publie', publieLe: maintenant.toISOString() });
    await tracer(d, 'stage.publier', acteurId, id, maintenant);
  });
}

/** Ferme les demandes. Un stage déjà fermé peut encore être annulé ; un stage annulé le reste. */
export async function fermerStage(vue: Vue, id: string, motif: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const motifFermeture = MOTIFS_FERMETURE.find((m) => m === motif);
  if (!motifFermeture) throw new ErreurMetier('Choisissez la raison de la liste.');
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id);
    if (!estPublic(stage)) throw new ErreurMetier('Seul un stage publié se ferme.');
    if (stage.motifFermeture === 'annule') throw new ErreurMetier('Ce stage est déjà annulé.');
    await d.stages.modifier({ id }, { statut: 'ferme', motifFermeture, fermeLe: maintenant.toISOString() });
    await tracer(d, 'stage.fermer', acteurId, id, maintenant);
  });
}

export async function rouvrirStage(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id);
    if (stage.statut !== 'ferme') throw new ErreurMetier('Ce stage n’est pas fermé.');
    if (stage.motifFermeture === 'annule') {
      throw new ErreurMetier('Un stage annulé ne rouvre pas : des personnes l’ont lu annulé. Écrivez-en un autre.');
    }
    if (phaseStage(stage, 0, maintenant) !== stage.motifFermeture) {
      throw new ErreurMetier('Ce stage a commencé : ses demandes ne rouvrent plus.');
    }
    await d.stages.modifier({ id }, { statut: 'publie', motifFermeture: null, fermeLe: null });
    await tracer(d, 'stage.rouvrir', acteurId, id, maintenant);
  });
}

/** Retire la page du site. Ses demandes restent retirables, puis s'effacent (finDeGarde). */
export async function archiverStage(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id);
    if (!estPublic(stage)) throw new ErreurMetier('Seul un stage publié s’archive.');
    if (stage.statut !== 'ferme' && phaseStage(stage, 0, maintenant) !== 'termine') {
      throw new ErreurMetier('Fermez d’abord les demandes de ce stage, avec leur raison.');
    }
    await d.stages.modifier({ id }, { statut: 'archive', archiveLe: maintenant.toISOString() });
    await tracer(d, 'stage.archiver', acteurId, id, maintenant);
  });
}

/** Efface un brouillon et son programme. Un stage qui a été public se ferme et s'archive. */
export async function supprimerBrouillonStage(vue: Vue, id: string, options?: OptionsStockage): Promise<void> {
  exigerEquipe(vue);
  await stockageDe(options).transaction(async (d) => {
    const stage = await stageVerrouille(d, id);
    if (stage.statut !== 'brouillon') throw new ErreurMetier('Seul un brouillon se supprime.');
    await d.stages.supprimer({ id });
  });
}

/** Ce que l'équipe lit d'une personne : de quoi lui écrire, rien d'autre de son compte. Jamais une demande suspendue. */
export interface DemandeEquipe extends Omit<MaDemande, 'suspendue'> {
  usagerId: string;
  pseudo: string;
  courriel: string;
  langue: Locale;
}

export async function demandesDuStage(
  vue: Vue,
  id: string,
  options?: OptionsStockage,
): Promise<{ titreFr: string; demandes: DemandeEquipe[] } | null> {
  const acteurId = exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d) => {
    const stage = await d.stages.trouver({ id });
    if (!stage || stage.statut === 'brouillon') return null;
    const interets = await d.stageInterets.liste({ ...EN_COURS, stageId: id });
    const comptes = new Map((await d.usagers.parIds(interets.map((i) => i.usagerId))).map((u) => [u.id, u]));
    await tracer(d, 'stage.lire-demandes', acteurId, id, maintenant);
    const demandes = interets.flatMap((interet) => {
      const compte = comptes.get(interet.usagerId);
      if (!compte) return [];
      const { id: usagerId, pseudo, courriel } = compte;
      const { creeLe, contacteLe, aJour } = demandeDe(interet, stage);
      return [{ usagerId, pseudo, courriel, langue: interet.langue, creeLe, contacteLe, aJour }];
    });
    return { titreFr: stage.titreFr, demandes };
  });
}

/** Note que l'équipe a écrit à cette personne, ou retire cette note. La personne la voit. */
export async function noterContact(
  vue: Vue,
  stageId: string,
  usagerId: string,
  contactee: boolean,
  options?: OptionsStockage,
): Promise<void> {
  exigerEquipe(vue);
  const contacteLe = contactee ? maintenantDe(options).toISOString() : null;
  const notee = await stockageDe(options).transaction((d) =>
    d.stageInterets.modifier({ ...EN_COURS, stageId, usagerId }, { contacteLe }),
  );
  if (notee === 0) throw new ErreurMetier('Cette demande n’existe plus, ou elle est suspendue. Rechargez la page.');
}

/** Pour l'export du compte. */
export async function stagesPourExport(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  const interets = await d.stageInterets.liste({ usagerId });
  const stages = new Map((await d.stages.liste({ id: interets.map((i) => i.stageId) })).map((s) => [s.id, s]));
  return interets.map(({ stageId, creeLe, langue, accordVersion, contacteLe, suspendueLe }) => {
    const stage = stages.get(stageId);
    return {
      stage: stage?.titreFr ?? null,
      debut: stage?.debut ?? null,
      fin: stage?.fin ?? null,
      interetSignaleLe: creeLe,
      langue,
      accordVersion,
      contacteParLEquipeLe: contacteLe,
      suspendueLe,
    };
  });
}

/** Efface les demandes dont la durée de conservation est passée ; renvoie leur nombre. */
export async function purgerInterets(d: Depots, maintenant: Date): Promise<number> {
  const instant = maintenant.toISOString();
  const passes = (await d.stages.liste({ statut: ['publie', 'ferme', 'archive'] })).filter(
    (stage) => finDeGarde(stage) <= instant,
  );
  return passes.length === 0 ? 0 : d.stageInterets.supprimer({ stageId: passes.map((stage) => stage.id) });
}
