/**
 * Un exemple de chaque courriel que la plateforme peut envoyer, dans chaque langue où il part.
 *
 * Un exemple ne recopie aucun texte : il fait le geste réel qui met le message en file, puis laisse la file d'envoi
 * l'écrire. On obtient donc ce que la personne recevrait, liens compris. L'aperçu (scripts/apercu-courriels.ts) le
 * montre ; les tests (tests/partages/courriels-envoyes.ts) le vérifient sur les deux stockages.
 *
 * L'appelant fournit un stockage vide et jetable, et l'adaptateur d'envoi : rien ici ne lit la configuration d'envoi du
 * serveur ni ses données. Comptes fictifs, adresses en example.test.
 *
 * Un modèle ajouté à MODELES_COURRIEL sans exemple ne compile pas : EXEMPLES est complet par son type.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { LANGUES_AVIS, MOT_CONFIRMATION_AVIS, nomChamp, RUBRIQUES_AVIS } from '@/lib/domain/avis-incident';
import { POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { jourDans } from '@/lib/domain/fuseaux';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { enregistrerReglages, reglagesDe } from '@/lib/serveur/avis';
import { envoyerAvis, preparerAvis } from '@/lib/serveur/avis-incident';
import { creerClub, rejoindreClub } from '@/lib/serveur/clubs';
import { commenter, signalementsPourEquipe, signaler, traiterSignalement } from '@/lib/serveur/communaute';
import { creerCompte } from '@/lib/serveur/comptes';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { EnvoiCourriel, MessageCourriel } from '@/lib/serveur/courriel';
import type { Stockage } from '@/lib/serveur/depots';
import { traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import {
  LANGUES_COURRIEL,
  MODELES_COURRIEL,
  type LangueCourriel,
  type ModeleCourriel,
  type UsagerStocke,
} from '@/lib/serveur/modele';
import { hacherMotDePasse } from '@/lib/serveur/mots-de-passe';
import { enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { controlerSauvegardes, envoyerAlerte } from '@/lib/serveur/sauvegarde/controle';
import { avertissementDe } from '@/lib/serveur/revocations/avertissement';
import {
  changerMotDePasse,
  confirmerChangementAdresse,
  demanderChangementAdresse,
  demanderReinitialisation,
  retablirAncienneAdresse,
} from '@/lib/serveur/securite-compte';
import { annulerSortie, proposerSortie, repondreSortie } from '@/lib/serveur/sorties-club';

/** Ces deux-là partent d'une commande de l'équipe, hors de la file, vers l'adresse de l'équipe. */
export const ALERTE_SAUVEGARDE = 'alerte-sauvegarde';
export const AVERTISSEMENT_ANCRE = 'avertissement-ancre';
const DE_L_EQUIPE = [ALERTE_SAUVEGARDE, AVERTISSEMENT_ANCRE] as const;

/** Tous les courriels : ceux de la file, puis ceux de l'équipe. */
export const COURRIELS = [...MODELES_COURRIEL, ...DE_L_EQUIPE] as const;
export type NomCourriel = (typeof COURRIELS)[number];

export const estDeLEquipe = (nom: NomCourriel): nom is (typeof DE_L_EQUIPE)[number] =>
  (DE_L_EQUIPE as readonly string[]).includes(nom);

/** L'équipe lit le français. Tous les autres courriels partent dans la langue choisie par la personne. */
export function languesDe(nom: NomCourriel): readonly LangueCourriel[] {
  return estDeLEquipe(nom) ? ['fr'] : LANGUES_COURRIEL;
}

/** La personne qui reçoit les courriels des comptes. */
export const PERSONNE = { id: 'exemple-personne', pseudo: 'test-camille', courriel: 'camille@example.test' } as const;
/** Nouvelle adresse qu'elle demande, dans les exemples de changement d'adresse. */
export const NOUVELLE_ADRESSE = 'camille-nouvelle@example.test';
export const ADRESSE_EQUIPE = 'alertes@example.test';
/** Un autre membre, et une personne de l'équipe : jamais nommés dans un courriel. */
const AUTRE = { id: 'exemple-autre', pseudo: 'test-dominique', courriel: 'dominique@example.test' } as const;
const EQUIPE = { id: 'exemple-equipe', pseudo: 'test-equipe', courriel: 'equipe@example.test' } as const;
const VUE_EQUIPE = { usagerId: EQUIPE.id, estAdmin: true } as const;

const MOT_DE_PASSE = 'une phrase de passe d’exemple';
const NOUVEAU_MOT_DE_PASSE = 'une autre phrase de passe d’exemple';
/** Ce que la personne a noté de sa santé dans son compte. */
const NOTES_DE_SANTE = ['Genou gauche douloureux', 'Jambes très lourdes', 'Nuit agitée, migraine'] as const;

/** Mots des exemples qu'aucun courriel ne doit contenir : autres personnes, santé, mots de passe. */
const JAMAIS_ECRITS: readonly string[] = [
  AUTRE.pseudo,
  AUTRE.courriel,
  EQUIPE.pseudo,
  EQUIPE.courriel,
  MOT_DE_PASSE,
  NOUVEAU_MOT_DE_PASSE,
  ...NOTES_DE_SANTE,
];

interface Scene {
  langue: LangueCourriel;
  /** Stockage et heure de chaque geste. */
  options: { stockage: Stockage; maintenant: Date };
  /** Fait partir les messages en attente et rend le jeton du dernier lien envoyé. */
  jetonDuLienEnvoye(): Promise<string>;
}

interface Exemple {
  /** Ce que fait le courriel, en quelques mots. */
  titre: string;
  quand: string;
  pour: string;
  /** Fait le geste réel ; rend les autres mots de la scène qui ne doivent pas se lire dans le courriel. */
  jouer(scene: Scene): Promise<readonly string[]>;
}

const EXEMPLES: Readonly<Record<ModeleCourriel, Exemple>> = {
  verification: {
    titre: 'Confirmer l’adresse du compte',
    quand: 'À la création du compte, puis chaque fois que la personne redemande le lien.',
    pour: 'La personne qui a créé le compte.',
    async jouer({ langue, options }) {
      const { pseudo, courriel } = PERSONNE;
      await creerCompte({ pseudo, courriel, motDePasse: MOT_DE_PASSE, langue, pays: 'CA-QC', ageMinimum: 14 }, options);
      return [];
    },
  },
  reinitialisation: {
    titre: 'Choisir un nouveau mot de passe',
    quand: 'Quand une personne dit avoir oublié son mot de passe.',
    pour: 'La personne titulaire du compte. Une adresse sans compte ne reçoit rien.',
    async jouer({ options }) {
      await demanderReinitialisation(PERSONNE.courriel, options);
      return [];
    },
  },
  'mot-de-passe-modifie': {
    titre: 'Prévenir d’un nouveau mot de passe',
    quand: 'Dès que le mot de passe du compte a changé.',
    pour: 'La personne titulaire du compte.',
    async jouer({ options }) {
      await changerMotDePasse(PERSONNE.id, { actuel: MOT_DE_PASSE, nouveau: NOUVEAU_MOT_DE_PASSE }, options);
      return [];
    },
  },
  moderation: {
    titre: 'Prévenir d’une décision de modération',
    quand: 'Quand l’équipe retire ou rétablit un contenu, agit sur un profil, ou répond à une contestation.',
    pour: 'La personne dont le contenu ou le profil est visé. Celle qui a signalé n’est jamais nommée.',
    async jouer({ options }) {
      const [titre, commentaire, precision, explication] = [
        'Sortie au bord du canal',
        'Un commentaire à retirer',
        'Signalement de l’exemple',
        'Explication écrite par l’équipe',
      ];
      const sortieId = await courir(AUTRE.id, { titre }, options);
      await definirPartage(AUTRE.id, sortieId, 'membres', true, options);
      await commenter({ usagerId: PERSONNE.id, estAdmin: false }, sortieId, commentaire, options);
      const sortie = await options.stockage.lire((d) => d.sorties.parId(sortieId));
      const cible = { type: 'commentaire', id: sortie?.commentaires[0]?.id ?? '', sortieId } as const;
      await signaler({ usagerId: AUTRE.id, estAdmin: false }, cible, 'autre', precision, options);
      const [signalement] = await signalementsPourEquipe(VUE_EQUIPE, options);
      await traiterSignalement(
        VUE_EQUIPE,
        signalement?.id ?? '',
        'masquer',
        { regle: 'respect', explication },
        options,
      );
      return [titre, commentaire, precision, explication];
    },
  },
  'changement-adresse': {
    titre: 'Confirmer une nouvelle adresse',
    quand: 'Quand la personne connectée demande à changer l’adresse de son compte.',
    pour: 'La nouvelle adresse. Rien ne change tant que le lien n’est pas ouvert.',
    async jouer({ options }) {
      await demanderChangementAdresse(PERSONNE.id, { nouvelle: NOUVELLE_ADRESSE, motDePasse: MOT_DE_PASSE }, options);
      return [PERSONNE.courriel];
    },
  },
  'adresse-modifiee': {
    titre: 'Prévenir que l’adresse a changé',
    quand: 'Dès que la nouvelle adresse est confirmée.',
    pour: 'L’ancienne adresse, avec un lien pour la rétablir si le changement n’était pas voulu.',
    async jouer(scene) {
      await changerAdresse(scene);
      return [NOUVELLE_ADRESSE];
    },
  },
  'adresse-retablie': {
    titre: 'Prévenir que l’ancienne adresse est revenue',
    quand: 'Quand la personne a rétabli son ancienne adresse.',
    pour: 'L’adresse que le compte n’utilise plus. Ce message ne porte aucun lien à usage unique.',
    async jouer(scene) {
      await changerAdresse(scene);
      await retablirAncienneAdresse(await scene.jetonDuLienEnvoye(), NOUVEAU_MOT_DE_PASSE, scene.options);
      return [PERSONNE.courriel];
    },
  },
  'avis-incident': {
    titre: 'Informer d’un incident de confidentialité',
    quand: 'Seulement si l’équipe écrit un avis, le relit, puis confirme son envoi.',
    pour: 'Chaque compte visé, dans sa langue. L’équipe écrit les six rubriques.',
    async jouer({ options }) {
      const champs = LANGUES_AVIS.flatMap((langue) =>
        RUBRIQUES_AVIS.map((rubrique) => [
          nomChamp(langue, rubrique),
          langue === 'fr' ? '[L’équipe écrit ici, en français.]' : '[The team writes here, in English.]',
        ]),
      );
      const saisie = { cible: 'choisis', destinataires: PERSONNE.pseudo, champs: Object.fromEntries(champs) };
      const avis = await preparerAvis(VUE_EQUIPE, saisie, options);
      if (!avis.ok) throw new Error('L’avis d’exemple est incomplet.');
      await envoyerAvis(VUE_EQUIPE, avis.valeur, MOT_CONFIRMATION_AVIS, { ...options, journal: SILENCE });
      return [];
    },
  },
  'avis-club': {
    titre: 'Prévenir d’une notification',
    quand:
      'Pour une sortie modifiée, annulée ou proche, un règlement de challenge ou un rappel de semaine. Un par heure au plus.',
    pour: 'La personne qui a demandé ces courriels dans ses réglages.',
    async jouer({ options }) {
      const [nom, titre, lieu] = ['Les Foulées de l’exemple', 'Footing du parc', 'Entrée nord du parc'];
      const club = await creerClub(AUTRE.id, { nom, description: '' }, options);
      await rejoindreClub(PERSONNE.id, club.id, options);
      const debutLe = ajouterJoursIso(jourDans(options.maintenant, FUSEAU), 7);
      const saisie = { titre, lieu, debutLe, heure: '09:00', description: '' };
      const sortieId = await proposerSortie(AUTRE.id, club.id, saisie, options);
      await repondreSortie(PERSONNE.id, sortieId, 'oui', options);
      const reglages = await reglagesDe(PERSONNE.id, options);
      await enregistrerReglages(PERSONNE.id, { ...reglages, courriel: true }, options);
      await annulerSortie(AUTRE.id, sortieId, options);
      return [nom, titre, lieu];
    },
  },
};

/** Ce que l'aperçu dit de chaque courriel, avant de le montrer. */
export function descriptionDe(nom: NomCourriel): Pick<Exemple, 'titre' | 'quand' | 'pour'> {
  if (!estDeLEquipe(nom)) return EXEMPLES[nom];
  if (nom === AVERTISSEMENT_ANCRE) {
    return {
      titre: 'Prévenir l’équipe avant que le serveur ne puisse plus redémarrer',
      quand:
        'Quand le contrôle de chaque heure trouve l’ancre des réglages dans sa dernière heure, absente ou périmée. Le message part tout de suite, sans file.',
      pour: 'L’adresse de l’équipe seulement (RUNAX_SAUVEGARDE_ALERTE_COURRIEL), en français.',
    };
  }
  return {
    titre: 'Alerter l’équipe sur les sauvegardes',
    quand: 'Quand le contrôle des sauvegardes trouve un problème. Le message part tout de suite, sans file.',
    pour: 'L’adresse de l’équipe seulement (RUNAX_SAUVEGARDE_ALERTE_COURRIEL), en français.',
  };
}

const FUSEAU = 'America/Montreal';
const SILENCE = { info: () => {}, warn: () => {} };

function compte(
  { id, pseudo, courriel }: { id: string; pseudo: string; courriel: string },
  langue: LangueCourriel,
  motDePasse: string,
  creeLe: string,
): UsagerStocke {
  return {
    id,
    pseudo,
    pseudoNormalise: pseudo,
    prenom: '',
    courriel,
    motDePasse,
    profilPublic: false,
    biographie: '',
    creeLe,
    politiqueVersion: POLITIQUE_VERSION,
    consentementLe: creeLe,
    courrielVerifieLe: creeLe,
    langue,
    pays: 'CA-QC',
    ageMinimum: 14,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  };
}

async function courir(
  usagerId: string,
  textes: { titre: string; notes?: string; ressenti?: string },
  options: Scene['options'],
): Promise<string> {
  const date = jourDans(options.maintenant, FUSEAU);
  const chiffres = { distanceM: 5000, dureeS: 1800, deniveleM: null, rpe: null };
  const sortie = {
    date,
    type: 'facile',
    sport: 'course',
    terrain: null,
    notes: '',
    ressenti: '',
    ...chiffres,
  } as const;
  return creerSortie(usagerId, { ...sortie, ...textes }, 'saisie', options);
}

/** Les autres personnes et, sauf pour une inscription, la personne avisée, avec ce qu'elle a noté de sa santé. */
async function installer(nom: ModeleCourriel, { langue, options }: Scene): Promise<void> {
  const creeLe = options.maintenant.toISOString();
  const hache = await hacherMotDePasse(MOT_DE_PASSE);
  await options.stockage.transaction(async (d) => {
    await d.usagers.inserer(compte(AUTRE, 'fr', hache, creeLe));
    await d.usagers.inserer(compte(EQUIPE, 'fr', hache, creeLe));
    if (nom !== 'verification') await d.usagers.inserer(compte(PERSONNE, langue, hache, creeLe));
  });
  if (nom === 'verification') return;
  const [notes, ressenti, note] = NOTES_DE_SANTE;
  await courir(PERSONNE.id, { titre: 'Footing', notes, ressenti }, options);
  await accorderConsentement(PERSONNE.id, 'recuperation', langue, options);
  await enregistrerBilanDuJour(PERSONNE.id, { fatigue: 4, sommeilMin: 310, qualiteSommeil: 2, note }, options);
}

/** La personne demande une nouvelle adresse et ouvre le lien qu'elle y reçoit. */
async function changerAdresse(scene: Scene): Promise<void> {
  const demande = { nouvelle: NOUVELLE_ADRESSE, motDePasse: MOT_DE_PASSE };
  await demanderChangementAdresse(PERSONNE.id, demande, scene.options);
  await confirmerChangementAdresse(await scene.jetonDuLienEnvoye(), scene.options);
}

export interface CourrielExemple {
  nom: NomCourriel;
  langue: LangueCourriel;
  message: MessageCourriel;
  /** Mots de la scène qui ne doivent pas se lire dans ce courriel. */
  interdits: readonly string[];
}

export interface OptionsExemple {
  /** Stockage vide et jetable, propre à cet exemple. Les courriels de l'équipe n'en utilisent pas. */
  stockage: Stockage;
  envoi: EnvoiCourriel;
  maintenant: Date;
}

/** Fait le geste, laisse la file écrire le message et le rend tel qu'il est parti vers l'adaptateur fourni. */
export async function produireCourriel(
  nom: NomCourriel,
  langue: LangueCourriel,
  { stockage, envoi, maintenant }: OptionsExemple,
): Promise<CourrielExemple> {
  const partis: MessageCourriel[] = [];
  const temoin: EnvoiCourriel = {
    mode: envoi.mode,
    async envoyer(message) {
      const resultat = await envoi.envoyer(message);
      partis.push(message);
      return resultat;
    },
  };
  const envoyerLaFile = () =>
    traiterFileCourriels({ stockage, envoi: temoin, horloge: () => maintenant, journal: SILENCE });
  const scene: Scene = {
    langue,
    options: { stockage, maintenant },
    async jetonDuLienEnvoye() {
      await envoyerLaFile();
      const jeton = /#jeton=([\w-]+)/.exec(partis.at(-1)?.texte ?? '')?.[1];
      if (!jeton) throw new Error(`Exemple « ${nom} » : aucun lien n’est parti.`);
      return jeton;
    },
  };

  let interdits: readonly string[] = [];
  let avant = 0;
  if (nom === ALERTE_SAUVEGARDE) {
    await alerter(temoin);
  } else if (nom === AVERTISSEMENT_ANCRE) {
    // Une ancre à qui il reste une demi-heure.
    const demarrageJusquA = new Date(maintenant.getTime() + 30 * 60_000).toISOString();
    const examen = { refus: null, prouveJusquA: maintenant.toISOString(), demarrageJusquA };
    await temoin.envoyer({ a: ADRESSE_EQUIPE, ...avertissementDe(examen, maintenant)! });
  } else {
    await installer(nom, scene);
    interdits = await EXEMPLES[nom].jouer(scene);
    avant = partis.length;
    await envoyerLaFile();
  }
  const [message, ...autres] = partis.slice(avant);
  if (!message || autres.length > 0) {
    throw new Error(`Exemple « ${nom} » : ${autres.length + (message ? 1 : 0)} message(s), un seul attendu.`);
  }
  return { nom, langue, message, interdits: [...JAMAIS_ECRITS, ...interdits] };
}

/** Le contrôle réel d'un dossier de sauvegardes vide, et l'alerte qui en part. */
async function alerter(envoi: EnvoiCourriel): Promise<void> {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-courriels-'));
  try {
    await envoyerAlerte((await controlerSauvegardes({ dossier })).raisons, ADRESSE_EQUIPE, envoi);
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
}
