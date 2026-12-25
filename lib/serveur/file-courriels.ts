/**
 * Traitement de la file d'envoi des courriels (A1, 2e partie), appelé par la tâche planifiée (lib/serveur/taches.ts).
 *
 * Chaque message passe en trois temps, pour ne jamais rien envoyer depuis une transaction (une transaction PostgreSQL
 * peut être rejouée) :
 * 1. réservation, dans une transaction et sous le verrou du compte : message marqué « en-cours », adresse et langue
 *    relues dans le compte (la nouvelle adresse en attente pour un changement d'adresse, l'adresse gardée par le
 *    message pour les avis de changement et de rétablissement), jeton créé s'il en faut un (seule son empreinte est
 *    écrite ; le jeton de rétablissement garde aussi l'adresse qu'il rétablit), texte relu dans l'avis pour un avis
 *    d'incident (message annulé si l'avis n'existe plus) ;
 * 2. envoi, hors transaction ;
 * 3. bilan, dans une transaction : « envoye », ou nouvel essai plus tard (jeton retiré), ou « echec » après le dernier
 *    essai. Un message envoyé, abandonné ou annulé ne garde plus d'adresse.
 *
 * Un message resté « en-cours » (processus arrêté pendant l'envoi) est repris après REPRISE_MS : un courriel peut donc,
 * rarement, partir deux fois ; aucun ne se perd en silence. Le journal ne reçoit que des nombres et des codes : ni
 * adresse, ni jeton, ni texte.
 */
import { config } from '@/lib/config';
import type { TexteAvis } from '@/lib/domain/avis-incident';
import { delaiAvantEssai } from '@/lib/domain/essais';
import { defaultLocale, type Locale } from '@/lib/i18n/locales';
import { cibleDuLien } from '@/lib/i18n/pages';
import { courrielDeClubAttendu } from './avis';
import { coordonneesResponsable } from './avis-incident';
import { composerCourriel } from './courriel/gabarits';
import { envoiCourriel, ErreurEnvoiCourriel, type EnvoiCourriel } from './courriel';
import { stockageDe, type OptionsStockage } from './depots';
import type { CourrielStocke, LangueCourriel, ModeleCourriel, TypeJeton, UsagerStocke } from './modele';
import { DUREE_JETON_MS } from './securite-compte';
import { empreinteJeton, nouveauJeton } from './sessions';

/** Un essai « en-cours » depuis plus longtemps est considéré comme interrompu. */
export const REPRISE_MS = 10 * 60_000;

export interface OptionsFile extends Omit<OptionsStockage, 'maintenant'> {
  envoi?: EnvoiCourriel;
  /** Adresse publique du site, pour les liens ; par défaut celle de la configuration. */
  adresseSite?: string;
  /**
   * Contact cité dans les avis de changement et de rétablissement d'adresse, et dans l'avis d'incident faute de personne
   * responsable désignée ; par défaut CONTACT_EMAIL, sinon la page de contact.
   */
  contact?: string;
  /**
   * Coordonnées de la personne responsable de la protection des renseignements personnels, citées dans l'avis
   * d'incident ; par défaut PRIVACY_OFFICER_NAME et PRIVACY_OFFICER_EMAIL. Vide : l'avis renvoie à `contact`.
   */
  responsable?: string;
  /**
   * Langues servies par le site (RUNAX_LANGUES) ; par défaut celles de la configuration. Les liens d'un courriel
   * mènent aux pages dans la langue du courriel si elle est servie et la page traduite, sinon aux pages françaises.
   */
  langues?: readonly Locale[];
  /** Horloge ; par défaut l'heure courante. */
  horloge?: () => Date;
  journal?: Pick<Console, 'info' | 'warn'>;
  /** Messages traités au plus par appel. */
  limite?: number;
}

export interface BilanFile {
  envoyes: number;
  reportes: number;
  echecs: number;
  annules: number;
}

type Issue = keyof BilanFile;

interface Reservation {
  courriel: CourrielStocke;
  destinataire: string;
  pseudo: string;
  langue: LangueCourriel;
  jeton: string | null;
  /** Avis d'incident : son texte dans la langue du compte. */
  avis: TexteAvis | null;
}

/** Avis sans détail : la page de Mon espace qui dit tout à la personne connectée. */
const PAGE_DU_MODELE: Partial<Record<ModeleCourriel, string>> = {
  moderation: '/mon-espace/moderation',
  'avis-club': '/mon-espace/notifications',
};

const PAGES_JETON: Record<TypeJeton, string> = {
  reinitialisation: '/compte/reinitialiser',
  verification: '/compte/verifier',
  'changement-adresse': '/compte/changer-adresse',
  'retablissement-adresse': '/compte/retablir-adresse',
  // Défi de connexion : il ne part dans aucun courriel. La page n'est là que pour le type exhaustif.
  'second-facteur': '/compte/connexion',
};

/** Modèles qui portent un lien à usage unique, et le type de leur jeton. */
const JETON_DU_MODELE: Partial<Record<ModeleCourriel, TypeJeton>> = {
  verification: 'verification',
  reinitialisation: 'reinitialisation',
  'changement-adresse': 'changement-adresse',
  // « Ce n'était pas moi » : l'avis envoyé à l'ancienne adresse permet de la rétablir.
  'adresse-modifiee': 'retablissement-adresse',
};
function typeJetonDe(modele: ModeleCourriel): TypeJeton | null {
  return JETON_DU_MODELE[modele] ?? null;
}

/** Adresse où envoyer ce message, relue au moment de l'envoi ; null quand il n'a plus d'objet. */
function destinataireDe(courriel: CourrielStocke, usager: UsagerStocke): string | null {
  if (courriel.modele === 'changement-adresse') return usager.courrielEnAttente;
  if (courriel.modele === 'adresse-modifiee' || courriel.modele === 'adresse-retablie') return courriel.destinataire;
  return usager.courriel;
}

/** Code court d'un échec : jamais la réponse brute du serveur, qui peut citer l'adresse. */
function codeErreur(erreur: unknown): { code: string; definitif: boolean } {
  if (erreur instanceof ErreurEnvoiCourriel) {
    // Sans code SMTP : refus de nos propres contrôles (adresse invalide, hors liste blanche) ; inutile de réessayer.
    if (erreur.code === undefined) return { code: 'refus', definitif: true };
    const reponse = /réponse (\d{3})/.exec(erreur.message)?.[1];
    return { code: reponse ? `smtp-${reponse}` : erreur.code.toLowerCase(), definitif: false };
  }
  return { code: 'inconnue', definitif: false };
}

/** Traite au plus `limite` messages dus. */
export async function traiterFileCourriels(options: OptionsFile = {}): Promise<BilanFile> {
  const bilan: BilanFile = { envoyes: 0, reportes: 0, echecs: 0, annules: 0 };
  const limite = options.limite ?? 20;
  for (let i = 0; i < limite; i++) {
    const issue = await traiterUnMessage(options);
    if (issue === null) break;
    bilan[issue]++;
  }
  const total = bilan.envoyes + bilan.reportes + bilan.echecs + bilan.annules;
  if (total > 0) {
    (options.journal ?? console).info(
      `[courriels] file traitée : ${bilan.envoyes} envoyé(s), ${bilan.reportes} reporté(s), ` +
        `${bilan.echecs} en échec, ${bilan.annules} annulé(s).`,
    );
  }
  return bilan;
}

async function traiterUnMessage(options: OptionsFile): Promise<Issue | null> {
  const stockage = stockageDe(options);
  const horloge = options.horloge ?? (() => new Date());
  const journal = options.journal ?? console;
  const maintenant = horloge();
  const instant = maintenant.toISOString();

  // 1. Réservation.
  const reservation = await stockage.transaction(async (d): Promise<Reservation | 'annule' | null> => {
    const courriel = await d.courriels.prochain(maintenant, new Date(maintenant.getTime() - REPRISE_MS));
    if (!courriel) return null;
    // Verrou du compte : une règle qui change l'adresse attend la fin de cette réservation, puis retire le jeton créé
    // ici ; elle ne peut pas changer l'adresse entre sa lecture et la création du jeton.
    const usager = await d.usagers.parId(courriel.usagerId, { verrouiller: true });
    let avis: TexteAvis | null = null;
    if (usager && courriel.modele === 'avis-incident' && courriel.avisId !== null) {
      const stocke = await d.avisIncidents.parId(courriel.avisId);
      avis = stocke?.statut === 'envoye' ? stocke.contenu[usager.langue] : null;
    }
    const sansObjet =
      (courriel.modele === 'verification' && usager?.courrielVerifieLe !== null) ||
      (courriel.modele === 'avis-club' && !(await courrielDeClubAttendu(d, courriel.usagerId))) ||
      (courriel.modele === 'avis-incident' && avis === null);
    const destinataire = usager ? destinataireDe(courriel, usager) : null;
    if (!usager || sansObjet || destinataire === null || Date.parse(courriel.perimeLe) <= maintenant.getTime()) {
      await d.courriels.modifier(courriel.id, {
        statut: 'annule',
        traiteLe: instant,
        verrouilleLe: null,
        destinataire: null,
      });
      return 'annule';
    }
    let jeton: string | null = null;
    const type = typeJetonDe(courriel.modele);
    if (type !== null) {
      jeton = nouveauJeton();
      await d.jetons.inserer({
        empreinte: empreinteJeton(jeton),
        type,
        usagerId: usager.id,
        creeLe: instant,
        expireLe: new Date(maintenant.getTime() + DUREE_JETON_MS[type]).toISOString(),
        utiliseLe: null,
        // Le lien de rétablissement part vers l'ancienne adresse et la rétablit : c'est le destinataire de l'avis.
        courrielARetablir: type === 'retablissement-adresse' ? destinataire : null,
      });
    }
    await d.courriels.modifier(courriel.id, {
      statut: 'en-cours',
      verrouilleLe: instant,
      tentatives: courriel.tentatives + 1,
    });
    return { courriel, destinataire, pseudo: usager.pseudo, langue: usager.langue, jeton, avis };
  });
  if (reservation === null) return null;
  if (reservation === 'annule') return 'annules';

  // 2. Envoi, hors transaction.
  const { courriel, jeton } = reservation;
  const adresseSite = (options.adresseSite ?? config.siteUrl).replace(/\/$/, '');
  const langueDesLiens: Locale = (options.langues ?? config.langues).includes(reservation.langue)
    ? reservation.langue
    : defaultLocale;
  const adresseDe = (page: string) => `${adresseSite}${cibleDuLien(langueDesLiens, page).href}`;
  const typeJeton = typeJetonDe(courriel.modele);
  const page = PAGE_DU_MODELE[courriel.modele];
  const lien =
    page !== undefined
      ? adresseDe(page)
      : jeton !== null && typeJeton !== null
        ? `${adresseDe(PAGES_JETON[typeJeton])}#jeton=${jeton}`
        : undefined;
  const tentatives = courriel.tentatives + 1;
  try {
    const contenu = composerCourriel(courriel.modele, reservation.langue, {
      pseudo: reservation.pseudo,
      lien,
      lienOubli: adresseDe('/compte/mot-de-passe-oublie'),
      instant: new Date(courriel.creeLe),
      contact: options.contact ?? config.contactEmail ?? adresseDe('/contact'),
      avis: reservation.avis ?? undefined,
      responsable: options.responsable ?? coordonneesResponsable() ?? undefined,
    });
    await (options.envoi ?? envoiCourriel()).envoyer({ a: reservation.destinataire, ...contenu });
  } catch (erreur) {
    // 3a. Échec : nouvel essai plus tard, ou abandon. Le jeton de cet essai ne sert plus.
    const { code, definitif } = codeErreur(erreur);
    const delai = definitif ? null : delaiAvantEssai(tentatives);
    const fin = horloge();
    await stockage.transaction(async (d) => {
      if (jeton !== null) await d.jetons.supprimer(empreinteJeton(jeton));
      await d.courriels.modifier(
        courriel.id,
        delai === null
          ? { statut: 'echec', traiteLe: fin.toISOString(), verrouilleLe: null, erreur: code, destinataire: null }
          : {
              statut: 'en-attente',
              aEnvoyerLe: new Date(fin.getTime() + delai).toISOString(),
              verrouilleLe: null,
              erreur: code,
            },
      );
    });
    journal.warn(
      `[courriels] envoi impossible (${code}), message ${courriel.modele} : ` +
        (delai === null ? `abandon après ${tentatives} essai(s).` : `nouvel essai dans ${delai / 60_000} min.`),
    );
    return delai === null ? 'echecs' : 'reportes';
  }

  // 3b. Envoyé.
  const fin = horloge().toISOString();
  await stockage.transaction((d) =>
    d.courriels.modifier(courriel.id, {
      statut: 'envoye',
      traiteLe: fin,
      verrouilleLe: null,
      erreur: null,
      destinataire: null,
    }),
  );
  return 'envoyes';
}
