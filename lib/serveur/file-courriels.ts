/**
 * Traitement de la file d'envoi des courriels (A1, 2e partie), appelé par la tâche planifiée (lib/serveur/taches.ts).
 *
 * Chaque message passe en trois temps, pour ne jamais rien envoyer depuis une transaction (une transaction PostgreSQL
 * peut être rejouée) :
 * 1. réservation, dans une transaction : message marqué « en-cours », adresse et langue relues dans le compte, jeton
 *    créé s'il en faut un (seule son empreinte est écrite) ;
 * 2. envoi, hors transaction ;
 * 3. bilan, dans une transaction : « envoye », ou nouvel essai plus tard (jeton retiré), ou « echec » après le dernier
 *    essai.
 *
 * Un message resté « en-cours » (processus arrêté pendant l'envoi) est repris après REPRISE_MS : un courriel peut donc,
 * rarement, partir deux fois ; aucun ne se perd en silence. Le journal ne reçoit que des nombres et des codes : ni
 * adresse, ni jeton, ni texte.
 */
import { config } from '@/lib/config';
import { composerCourriel } from './courriel/gabarits';
import { envoiCourriel, ErreurEnvoiCourriel, type EnvoiCourriel } from './courriel';
import { stockageDe, type OptionsStockage } from './depots';
import type { CourrielStocke, LangueCourriel, TypeJeton } from './modele';
import { DUREE_JETON_MS } from './securite-compte';
import { empreinteJeton, nouveauJeton } from './sessions';

const MINUTE = 60_000;

/** Nombre d'essais avant l'abandon, et délai avant chaque nouvel essai. */
export const ESSAIS_MAX = 5;
export const DELAIS_ESSAIS_MS = [1, 5, 15, 60].map((minutes) => minutes * MINUTE);
/** Un essai « en-cours » depuis plus longtemps est considéré comme interrompu. */
export const REPRISE_MS = 10 * MINUTE;

export interface OptionsFile extends Omit<OptionsStockage, 'maintenant'> {
  envoi?: EnvoiCourriel;
  /** Adresse publique du site, pour les liens ; par défaut celle de la configuration. */
  adresseSite?: string;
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
}

/** Avis de modération : la page de Mon espace qui donne la décision, ses motifs et la façon de la contester. */
const PAGE_MODERATION = '/mon-espace/moderation';

const PAGES_JETON: Record<TypeJeton, string> = {
  reinitialisation: '/compte/reinitialiser',
  verification: '/compte/verifier',
};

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
    const usager = await d.usagers.parId(courriel.usagerId);
    const sansObjet = courriel.modele === 'verification' && usager?.courrielVerifieLe !== null;
    if (!usager || sansObjet || Date.parse(courriel.perimeLe) <= maintenant.getTime()) {
      await d.courriels.modifier(courriel.id, { statut: 'annule', traiteLe: instant, verrouilleLe: null });
      return 'annule';
    }
    let jeton: string | null = null;
    if (courriel.modele === 'verification' || courriel.modele === 'reinitialisation') {
      jeton = nouveauJeton();
      await d.jetons.inserer({
        empreinte: empreinteJeton(jeton),
        type: courriel.modele,
        usagerId: usager.id,
        creeLe: instant,
        expireLe: new Date(maintenant.getTime() + DUREE_JETON_MS[courriel.modele]).toISOString(),
        utiliseLe: null,
      });
    }
    await d.courriels.modifier(courriel.id, {
      statut: 'en-cours',
      verrouilleLe: instant,
      tentatives: courriel.tentatives + 1,
    });
    return { courriel, destinataire: usager.courriel, pseudo: usager.pseudo, langue: usager.langue, jeton };
  });
  if (reservation === null) return null;
  if (reservation === 'annule') return 'annules';

  // 2. Envoi, hors transaction.
  const { courriel, jeton } = reservation;
  const adresseSite = (options.adresseSite ?? config.siteUrl).replace(/\/$/, '');
  const lien =
    courriel.modele === 'moderation'
      ? `${adresseSite}${PAGE_MODERATION}`
      : jeton !== null && (courriel.modele === 'verification' || courriel.modele === 'reinitialisation')
        ? `${adresseSite}${PAGES_JETON[courriel.modele]}#jeton=${jeton}`
        : undefined;
  const tentatives = courriel.tentatives + 1;
  try {
    const contenu = composerCourriel(courriel.modele, reservation.langue, {
      pseudo: reservation.pseudo,
      lien,
      lienOubli: `${adresseSite}/compte/mot-de-passe-oublie`,
      instant: new Date(courriel.creeLe),
    });
    await (options.envoi ?? envoiCourriel()).envoyer({ a: reservation.destinataire, ...contenu });
  } catch (erreur) {
    // 3a. Échec : nouvel essai plus tard, ou abandon. Le jeton de cet essai ne sert plus.
    const { code, definitif } = codeErreur(erreur);
    const abandon = definitif || tentatives >= ESSAIS_MAX;
    const delai = DELAIS_ESSAIS_MS[Math.min(tentatives - 1, DELAIS_ESSAIS_MS.length - 1)] ?? MINUTE;
    const fin = horloge();
    await stockage.transaction(async (d) => {
      if (jeton !== null) await d.jetons.supprimer(empreinteJeton(jeton));
      await d.courriels.modifier(
        courriel.id,
        abandon
          ? { statut: 'echec', traiteLe: fin.toISOString(), verrouilleLe: null, erreur: code }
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
        (abandon ? `abandon après ${tentatives} essai(s).` : `nouvel essai dans ${delai / MINUTE} min.`),
    );
    return abandon ? 'echecs' : 'reportes';
  }

  // 3b. Envoyé.
  const fin = horloge().toISOString();
  await stockage.transaction((d) =>
    d.courriels.modifier(courriel.id, { statut: 'envoye', traiteLe: fin, verrouilleLe: null, erreur: null }),
  );
  return 'envoyes';
}
