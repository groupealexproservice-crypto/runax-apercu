/**
 * Capteur SMTP des parcours navigateur : le serveur de test envoie ses courriels à ce capteur local (127.0.0.1), qui
 * les écrit dans DOSSIER_COURRIELS. Rien ne part sur Internet : la liste blanche du serveur n'accepte que example.test
 * (playwright.config.ts). Les parcours y lisent les liens de confirmation et de réinitialisation.
 */
import { once } from 'node:events';
import { mkdirSync, rmSync } from 'node:fs';
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { SMTPServer } from 'smtp-server';

export const PORT_SMTP_E2E = 2525;
export const DOSSIER_COURRIELS = path.resolve(process.cwd(), '.courriels-e2e');

interface MessageEcrit {
  pour: string[];
  brut: string;
}

export interface CourrielCapte {
  pour: string[];
  sujet: string;
  texte: string;
}

/** Démarre le capteur (global-setup) ; renvoie la fonction qui l'arrête. */
export async function demarrerCapteurSmtp(): Promise<() => Promise<void>> {
  rmSync(DOSSIER_COURRIELS, { recursive: true, force: true });
  mkdirSync(DOSSIER_COURRIELS, { recursive: true });
  let compteur = 0;
  const serveur = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS', 'AUTH'],
    logger: false,
    onData(flux, session, rappel) {
      const morceaux: Buffer[] = [];
      flux.on('data', (morceau: Buffer) => morceaux.push(morceau));
      flux.on('end', () => {
        compteur += 1;
        const message: MessageEcrit = {
          pour: session.envelope.rcptTo.map((r) => r.address.toLowerCase()),
          brut: Buffer.concat(morceaux).toString('utf8'),
        };
        const nom = `${Date.now()}-${String(compteur).padStart(6, '0')}.json`;
        writeFile(path.join(DOSSIER_COURRIELS, nom), JSON.stringify(message)).then(
          () => rappel(),
          (erreur: Error) => rappel(erreur),
        );
      });
    },
  });
  serveur.listen(PORT_SMTP_E2E, '127.0.0.1');
  await once(serveur.server, 'listening');
  return () => new Promise<void>((fin) => serveur.close(() => fin()));
}

/** Décodage « quoted-printable » (RFC 2045) d'un corps de message, en UTF-8. */
function decoderQuotedPrintable(texte: string): string {
  const sansCoupures = texte.replace(/=\r?\n/g, '');
  const octets: number[] = [];
  for (let i = 0; i < sansCoupures.length; i++) {
    const caractere = sansCoupures[i] ?? '';
    const code = sansCoupures.slice(i + 1, i + 3);
    if (caractere === '=' && /^[0-9A-F]{2}$/i.test(code)) {
      octets.push(parseInt(code, 16));
      i += 2;
    } else {
      octets.push(...Buffer.from(caractere, 'utf8'));
    }
  }
  return Buffer.from(octets).toString('utf8');
}

/** Mots encodés d'un en-tête (RFC 2047), en Q ou en B. */
function decoderEntete(valeur: string): string {
  return valeur
    .replace(/\?=\s+=\?/g, '?==?')
    .replace(/=\?utf-8\?([qb])\?([^?]*)\?=/gi, (_tout, encodage: string, contenu: string) =>
      encodage.toLowerCase() === 'b'
        ? Buffer.from(contenu, 'base64').toString('utf8')
        : decoderQuotedPrintable(contenu.replace(/_/g, ' ')),
    );
}

/** Message texte simple (une seule partie, comme ceux de BENEX ATHLETIC) : sujet et texte décodés. */
function decoder(message: MessageEcrit): CourrielCapte {
  const separation = message.brut.indexOf('\r\n\r\n');
  const entetes = message.brut.slice(0, separation).replace(/\r\n[ \t]+/g, ' ');
  const corps = message.brut.slice(separation + 4);
  const entete = (nom: string) => new RegExp(`^${nom}:\\s*(.*)$`, 'im').exec(entetes)?.[1]?.trim() ?? '';
  const encodage = entete('Content-Transfer-Encoding').toLowerCase();
  const texte =
    encodage === 'base64'
      ? Buffer.from(corps.replace(/\s+/g, ''), 'base64').toString('utf8')
      : encodage === 'quoted-printable'
        ? decoderQuotedPrintable(corps)
        : corps;
  // Le transport SMTP écrit les fins de ligne en CRLF : le texte est rendu tel qu'il a été composé, en LF.
  return { pour: message.pour, sujet: decoderEntete(entete('Subject')), texte: texte.replace(/\r\n/g, '\n') };
}

/** Courriels reçus pour cette adresse, du plus ancien au plus récent. */
export async function courrielsPour(adresse: string): Promise<CourrielCapte[]> {
  const noms = (await readdir(DOSSIER_COURRIELS).catch(() => [] as string[])).filter((n) => n.endsWith('.json')).sort();
  const messages: CourrielCapte[] = [];
  for (const nom of noms) {
    const message = JSON.parse(await readFile(path.join(DOSSIER_COURRIELS, nom), 'utf8')) as MessageEcrit;
    if (message.pour.includes(adresse.toLowerCase())) messages.push(decoder(message));
  }
  return messages;
}

/**
 * Attend le `rang`-ième courriel (à partir de 1) reçu pour cette adresse et contenant `contenant`. La tâche d'envoi du
 * serveur de test tourne chaque seconde : le délai couvre largement un tour.
 */
export async function attendreCourriel(
  adresse: string,
  contenant: string,
  rang = 1,
  delaiMs = 30_000,
): Promise<CourrielCapte> {
  const fin = Date.now() + delaiMs;
  for (;;) {
    const trouves = (await courrielsPour(adresse)).filter((m) => m.texte.includes(contenant));
    const message = trouves[rang - 1];
    if (message) return message;
    if (Date.now() > fin) throw new Error(`Courriel attendu non reçu (${contenant}, rang ${rang}).`);
    await new Promise((resoudre) => setTimeout(resoudre, 250));
  }
}

/** Chemin et fragment du lien à usage unique d'un courriel (« /compte/verifier#jeton=… »), sans l'adresse du site. */
export function lienDe(
  message: CourrielCapte,
  page: '/compte/verifier' | '/compte/reinitialiser' | '/compte/changer-adresse' | '/compte/retablir-adresse',
): string {
  const jeton = new RegExp(`${page}#jeton=([A-Za-z0-9_-]+)`).exec(message.texte)?.[1];
  if (!jeton) throw new Error(`Aucun lien vers ${page} dans le courriel.`);
  return `${page}#jeton=${jeton}`;
}
