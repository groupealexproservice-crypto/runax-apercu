/**
 * Avis aux personnes touchées par un incident de confidentialité : outil de l'équipe
 * (docs/procedures/incidents-confidentialite.md, section 3.4 ; lib/domain/avis-incident.ts pour le texte).
 *
 * 1. Préparation : la personne de l'équipe écrit le texte en français et en anglais, rubrique par rubrique, et choisit
 *    les comptes : tous, ou une liste de pseudos ou d'adresses exactes. Une ligne qui ne correspond à aucun compte
 *    bloque la préparation : rien n'est gardé tant que la liste n'est pas corrigée.
 * 2. Relecture : la page de l'avis montre le texte tel qu'il partira dans chaque langue, et le nombre de comptes avisés.
 * 3. Envoi : la personne écrit ENVOYER pour confirmer. Chaque compte reçoit un message dans la file d'envoi, composé au
 *    moment de l'envoi dans la langue de ses courriels (lib/serveur/file-courriels.ts) ; l'envoi est inscrit au journal
 *    de l'équipe (« avis.envoyer »), sans texte. La liste des comptes choisis est alors vidée : la file garde, pour
 *    chaque compte, son message.
 *
 * Une version préparée s'envoie dans les 7 jours, ou s'abandonne. Un avis envoyé ne change plus : une correction passe
 * par un nouvel avis. Le journal du serveur ne reçoit que des nombres : ni texte, ni adresse, ni pseudo.
 */
import { randomUUID } from 'node:crypto';
import { config } from '@/lib/config';
import {
  estCibleAvis,
  LIGNES_MAX,
  lignesDestinataires,
  MOT_CONFIRMATION_AVIS,
  validerContenuAvis,
  VALIDITE_BROUILLON_JOURS,
  type CibleAvis,
  type ContenuAvis,
  type LigneDestinataire,
  type StatutAvis,
} from '@/lib/domain/avis-incident';
import type { Vue } from '@/lib/domain/communaute';
import { echec, reussi, type ErreurChamp, type Resultat } from '@/lib/domain/validation';
import { exigerEquipe } from './acces-equipe';
import { noterEvenement } from './audit';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { AvisIncidentStocke, StatutCourriel } from './modele';
import { PEREMPTION_MS } from './securite-compte';

const JOUR_MS = 24 * 60 * 60 * 1000;

/** Avis montrés sur la page de l'outil, du plus récent au plus ancien. */
export const LIMITE_AVIS = 20;
/** Pseudos des comptes choisis montrés à la relecture ; au-delà, seulement leur nombre. */
export const PSEUDOS_AFFICHES = 100;
/** Lignes inconnues citées dans le message d'erreur ; au-delà, seulement leur nombre. */
const INCONNUES_CITEES = 10;

export interface OptionsAvis extends OptionsStockage {
  /** Journal du serveur ; par défaut la console. Il ne reçoit que des nombres. */
  journal?: Pick<Console, 'info'>;
}

/** Saisie du formulaire de préparation. */
export interface SaisieAvis {
  cible: string;
  /** Pseudos ou adresses exactes, un par ligne (cible « choisis »). */
  destinataires: string;
  /** Texte, champ par champ (`nomChamp` de lib/domain/avis-incident.ts). */
  champs: Readonly<Record<string, string>>;
}

/** Un avis dans la liste de l'outil. */
export interface ResumeAvis {
  id: string;
  creeLe: string;
  statut: StatutAvis;
  cible: CibleAvis;
  envoyeLe: string | null;
  /** Avis envoyé : messages mis en file à l'envoi ; null pour une version préparée. */
  nombre: number | null;
  /** Avis envoyé : messages en échec ou annulés, que la personne n'a pas reçus, encore comptés dans la file. */
  nonRecus: number;
  /** Version préparée de plus de 7 jours : elle ne peut plus partir. */
  perime: boolean;
  /** Début de « Ce qui s'est passé », en français, pour reconnaître l'avis. */
  apercu: string;
}

/** Un avis tel que l'équipe le relit avant l'envoi, ou le suit après. */
export interface AvisPourEquipe {
  id: string;
  creeLe: string;
  statut: StatutAvis;
  cible: CibleAvis;
  contenu: ContenuAvis;
  envoyeLe: string | null;
  /** Version préparée : dernier instant pour l'envoyer ; null une fois l'avis envoyé. */
  envoyerAvant: string | null;
  perime: boolean;
  /** Version préparée : comptes qui recevraient l'avis s'il partait maintenant ; avis envoyé : messages mis en file. */
  nombre: number;
  /** Version préparée pour des comptes choisis : leurs pseudos, au plus PSEUDOS_AFFICHES, pour vérifier la liste. */
  pseudos: string[];
  /** Avis envoyé : ses messages encore dans la file (30 jours après leur traitement), par statut. */
  bilan: Record<StatutCourriel, number> | null;
}

/**
 * Coordonnées citées dans l'avis : la personne responsable de la protection des renseignements personnels, quand elle
 * est désignée (PRIVACY_OFFICER_EMAIL, avec PRIVACY_OFFICER_NAME s'il est rempli). Null sinon : le courriel renvoie
 * alors à l'adresse de contact du site.
 */
export function coordonneesResponsable(): string | null {
  const { name, email } = config.privacyOfficer;
  if (!email) return null;
  return name ? `${name}, ${email}` : email;
}

function envoyerAvant(avis: AvisIncidentStocke): Date {
  return new Date(Date.parse(avis.creeLe) + VALIDITE_BROUILLON_JOURS * JOUR_MS);
}

function estPerime(avis: AvisIncidentStocke, maintenant: Date): boolean {
  return avis.statut === 'brouillon' && envoyerAvant(avis).getTime() <= maintenant.getTime();
}

/** Comptes des lignes saisies, dans l'ordre et sans doublon ; les lignes sans compte à part. */
async function resoudre(
  d: Depots,
  lignes: readonly LigneDestinataire[],
): Promise<{ ids: string[]; inconnues: string[] }> {
  const ids: string[] = [];
  const vus = new Set<string>();
  const inconnues: string[] = [];
  for (const ligne of lignes) {
    const usager =
      ligne.type === 'courriel'
        ? await d.usagers.parCourriel(ligne.valeur)
        : await d.usagers.parPseudoNormalise(ligne.valeur);
    if (!usager) {
      inconnues.push(ligne.valeur);
    } else if (!vus.has(usager.id)) {
      vus.add(usager.id);
      ids.push(usager.id);
    }
  }
  return { ids, inconnues };
}

function messageInconnues(inconnues: readonly string[]): string {
  const citees = inconnues.slice(0, INCONNUES_CITEES).join(', ');
  const reste = inconnues.length - INCONNUES_CITEES;
  const une = inconnues.length === 1;
  return (
    `Aucun compte ne correspond à ${une ? 'cette ligne' : `ces ${inconnues.length} lignes`} : ` +
    `${citees}${reste > 0 ? ` (et ${reste} autres)` : ''}. ` +
    `${une ? 'Corrigez-la ou retirez-la' : 'Corrigez-les ou retirez-les'} : rien n’a été gardé.`
  );
}

/**
 * Prépare un avis à relire. Renvoie son identifiant, ou les erreurs de saisie par champ (texte incomplet, liste vide
 * ou trop longue, lignes sans compte). Rien n'est envoyé à cette étape.
 */
export async function preparerAvis(vue: Vue, saisie: SaisieAvis, options?: OptionsAvis): Promise<Resultat<string>> {
  exigerEquipe(vue);
  const erreurs: ErreurChamp[] = [];
  const cible = saisie.cible;
  if (!estCibleAvis(cible)) erreurs.push({ champ: 'cible', message: 'Choisissez les comptes à aviser.' });
  const lignes = cible === 'choisis' ? lignesDestinataires(saisie.destinataires) : [];
  if (cible === 'choisis' && lignes.length === 0) {
    erreurs.push({
      champ: 'destinataires',
      message: 'Indiquez au moins un compte : un pseudo ou une adresse par ligne.',
    });
  } else if (lignes.length > LIGNES_MAX) {
    erreurs.push({
      champ: 'destinataires',
      message: `Au plus ${LIGNES_MAX} comptes dans la liste : au-delà, choisissez « Tous les comptes ».`,
    });
  }
  const contenu = validerContenuAvis(saisie.champs);
  if (!contenu.ok) erreurs.push(...contenu.erreurs);
  if (!contenu.ok || !estCibleAvis(cible) || erreurs.length > 0) return echec(erreurs);

  const maintenant = maintenantDe(options);
  return stockageDe(options).transaction(async (d): Promise<Resultat<string>> => {
    let destinataires: string[] = [];
    if (cible === 'choisis') {
      const { ids, inconnues } = await resoudre(d, lignes);
      if (inconnues.length > 0) return echec([{ champ: 'destinataires', message: messageInconnues(inconnues) }]);
      destinataires = ids;
    }
    const avis: AvisIncidentStocke = {
      id: randomUUID(),
      creeLe: maintenant.toISOString(),
      statut: 'brouillon',
      cible,
      destinataires,
      contenu: contenu.valeur,
      envoyeLe: null,
      nombre: null,
    };
    await d.avisIncidents.inserer(avis);
    return reussi(avis.id);
  });
}

function resumer(avis: AvisIncidentStocke, nonRecus: number, maintenant: Date): ResumeAvis {
  const debut = avis.contenu.fr.circonstances.split('\n')[0] ?? '';
  return {
    id: avis.id,
    creeLe: avis.creeLe,
    statut: avis.statut,
    cible: avis.cible,
    envoyeLe: avis.envoyeLe,
    nombre: avis.nombre,
    nonRecus,
    perime: estPerime(avis, maintenant),
    apercu: [...debut].length > 90 ? `${[...debut].slice(0, 89).join('')}…` : debut,
  };
}

/** Les avis les plus récents, préparés ou envoyés. */
export async function avisRecents(vue: Vue, options?: OptionsAvis): Promise<ResumeAvis[]> {
  exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const resumes: ResumeAvis[] = [];
    for (const avis of await d.avisIncidents.recents(LIMITE_AVIS)) {
      const bilan = avis.statut === 'envoye' ? await d.courriels.bilanAvis(avis.id) : null;
      resumes.push(resumer(avis, bilan ? bilan.echec + bilan.annule : 0, maintenant));
    }
    return resumes;
  });
}

/** Un avis pour sa relecture (version préparée) ou son suivi (avis envoyé) ; null s'il n'existe plus. */
export async function avisPourEquipe(vue: Vue, id: string, options?: OptionsAvis): Promise<AvisPourEquipe | null> {
  exigerEquipe(vue);
  const maintenant = maintenantDe(options);
  return stockageDe(options).lire(async (d) => {
    const avis = await d.avisIncidents.parId(id);
    if (!avis) return null;
    const commun = {
      id: avis.id,
      creeLe: avis.creeLe,
      statut: avis.statut,
      cible: avis.cible,
      contenu: avis.contenu,
      envoyeLe: avis.envoyeLe,
      perime: estPerime(avis, maintenant),
    };
    if (avis.statut === 'envoye') {
      return {
        ...commun,
        envoyerAvant: null,
        nombre: avis.nombre ?? 0,
        pseudos: [],
        bilan: await d.courriels.bilanAvis(avis.id),
      };
    }
    // Comptes qui existent encore : un compte supprimé depuis la préparation ne recevra rien.
    const choisis = avis.cible === 'choisis' ? await d.usagers.parIds(avis.destinataires) : [];
    const ordre = new Map(avis.destinataires.map((idCompte, rang) => [idCompte, rang]));
    return {
      ...commun,
      envoyerAvant: envoyerAvant(avis).toISOString(),
      nombre: avis.cible === 'tous' ? await d.usagers.compter() : choisis.length,
      pseudos: choisis
        .sort((a, b) => (ordre.get(a.id) ?? 0) - (ordre.get(b.id) ?? 0))
        .slice(0, PSEUDOS_AFFICHES)
        .map((u) => u.pseudo),
      bilan: null,
    };
  });
}

/**
 * Envoie une version préparée : un message par compte visé entre dans la file d'envoi. La personne de l'équipe écrit
 * ENVOYER pour confirmer. Refusé pour un avis déjà envoyé, une version de plus de 7 jours, ou quand aucun compte visé
 * n'existe plus. Renvoie le nombre de messages mis en file.
 */
export async function envoyerAvis(vue: Vue, id: string, confirmation: string, options?: OptionsAvis): Promise<number> {
  const acteurId = exigerEquipe(vue);
  if (confirmation.trim() !== MOT_CONFIRMATION_AVIS) {
    throw new ErreurMetier(
      `Écrivez ${MOT_CONFIRMATION_AVIS}, en majuscules, pour confirmer l’envoi : rien n’est parti.`,
    );
  }
  const maintenant = maintenantDe(options);
  const nombre = await stockageDe(options).transaction(async (d) => {
    const avis = await d.avisIncidents.parId(id, { verrouiller: true });
    if (!avis) throw new ErreurMetier('Cet avis n’existe plus : il a été abandonné, ou retiré après 7 jours.');
    if (avis.statut === 'envoye') throw new ErreurMetier('Cet avis est déjà envoyé : ses messages sont dans la file.');
    if (estPerime(avis, maintenant)) {
      throw new ErreurMetier(
        `Cette version a plus de ${VALIDITE_BROUILLON_JOURS} jours : préparez-en une nouvelle, relue avec les informations à jour.`,
      );
    }
    const mis = await d.courriels.mettreEnFileAvis({
      avisId: avis.id,
      usagerIds: avis.cible === 'tous' ? null : avis.destinataires,
      creeLe: maintenant.toISOString(),
      perimeLe: new Date(maintenant.getTime() + PEREMPTION_MS['avis-incident']).toISOString(),
    });
    if (mis === 0) throw new ErreurMetier('Aucun des comptes visés n’existe encore : rien n’est parti.');
    await d.avisIncidents.marquerEnvoye(avis.id, maintenant.toISOString(), mis);
    await noterEvenement(
      d,
      { action: 'avis.envoyer', acteurId, acteurRole: 'administrateur', cibleType: 'avis', cibleId: avis.id },
      maintenant,
    );
    return mis;
  });
  (options?.journal ?? console).info(`[avis] avis d'incident envoyé : ${nombre} message(s) mis en file.`);
  return nombre;
}

/** Abandonne une version préparée, jamais envoyée. Un avis envoyé reste, le temps de sa conservation. */
export async function abandonnerAvis(vue: Vue, id: string, options?: OptionsAvis): Promise<void> {
  exigerEquipe(vue);
  await stockageDe(options).transaction(async (d) => {
    const avis = await d.avisIncidents.parId(id, { verrouiller: true });
    if (!avis) throw new ErreurMetier('Cet avis n’existe plus.');
    if (avis.statut === 'envoye') {
      throw new ErreurMetier('Un avis envoyé ne s’abandonne pas : ses messages sont déjà dans la file.');
    }
    await d.avisIncidents.supprimer(avis.id);
  });
}
