/**
 * Capteur SMTP des tests : un vrai serveur SMTP, dans le processus de test et sur 127.0.0.1. Il garde les messages et ne
 * transmet rien. On y lit ce que la personne recevrait : expéditeur, destinataire, objet et corps décodés.
 */
import { once } from 'node:events';
import type { AddressInfo } from 'node:net';
import { SMTPServer } from 'smtp-server';

export interface MessageCapte {
  de: string;
  pour: string[];
  brut: string;
}

/** `refuser` dit quelles adresses le serveur rejette ; `connexions()` compte les appels reçus, même sans message. */
export async function demarrerCapteur(refuser: (adresse: string) => boolean = () => false) {
  const recus: MessageCapte[] = [];
  let connexions = 0;
  const serveur = new SMTPServer({
    authOptional: true,
    disabledCommands: ['STARTTLS'],
    logger: false,
    onConnect(_session, rappel) {
      connexions += 1;
      rappel();
    },
    onRcptTo(adresse, _session, rappel) {
      if (!refuser(adresse.address)) return rappel();
      const refus = Object.assign(new Error(`Destinataire ${adresse.address} refusé`), { responseCode: 550 });
      return rappel(refus);
    },
    onData(flux, session, rappel) {
      const morceaux: Buffer[] = [];
      flux.on('data', (morceau: Buffer) => morceaux.push(morceau));
      flux.on('end', () => {
        recus.push({
          de: session.envelope.mailFrom ? session.envelope.mailFrom.address : '',
          pour: session.envelope.rcptTo.map((r) => r.address),
          brut: Buffer.concat(morceaux).toString('utf8'),
        });
        rappel();
      });
    },
  });
  serveur.listen(0, '127.0.0.1');
  await once(serveur.server, 'listening');
  const { port } = serveur.server.address() as AddressInfo;
  const fermer = () => new Promise<void>((fin) => serveur.close(() => fin()));
  return { recus, port, connexions: () => connexions, fermer };
}

function octetsQ(contenu: string, souligneEspace: boolean): number[] {
  const texte = souligneEspace ? contenu.replace(/_/g, ' ') : contenu;
  const octets: number[] = [];
  for (let i = 0; i < texte.length; i += 1) {
    const paire = texte.slice(i + 1, i + 3);
    if (texte.charAt(i) === '=' && /^[0-9A-F]{2}$/i.test(paire)) {
      octets.push(parseInt(paire, 16));
      i += 2;
    } else {
      octets.push(...Buffer.from(texte.charAt(i), 'utf8'));
    }
  }
  return octets;
}

/** Valeur d'un en-tête, mots encodés RFC 2047 décodés (UTF-8, Q ou B). */
export function entete(brut: string, nom: string): string {
  const entetes = (brut.split(/\r?\n\r?\n/)[0] ?? '').replace(/\r?\n[ \t]+/g, ' ');
  const ligne = entetes.split(/\r?\n/).find((l) => l.toLowerCase().startsWith(`${nom.toLowerCase()}:`)) ?? '';
  let resultat = '';
  let tampon: number[] = [];
  for (const partie of ligne
    .slice(nom.length + 1)
    .trim()
    .split(/(=\?[^?]+\?[QBqb]\?[^?]*\?=)/)) {
    const mot = /^=\?[^?]+\?([QBqb])\?([^?]*)\?=$/.exec(partie);
    if (mot) {
      const contenu = mot[2] ?? '';
      tampon.push(...(mot[1]?.toUpperCase() === 'B' ? [...Buffer.from(contenu, 'base64')] : octetsQ(contenu, true)));
    } else if (!(partie.trim() === '' && tampon.length > 0)) {
      resultat += Buffer.from(tampon).toString('utf8') + partie;
      tampon = [];
    }
  }
  return resultat + Buffer.from(tampon).toString('utf8');
}

/** Corps d'un message texte simple, décodé selon son Content-Transfer-Encoding. */
export function corps(brut: string): string {
  const separation = brut.search(/\r?\n\r?\n/);
  const contenu = brut.slice(separation).replace(/^\r?\n\r?\n/, '');
  const encodage = entete(brut, 'Content-Transfer-Encoding').toLowerCase();
  if (encodage === 'base64') return Buffer.from(contenu, 'base64').toString('utf8');
  if (encodage === 'quoted-printable')
    return Buffer.from(octetsQ(contenu.replace(/=\r?\n/g, ''), false)).toString('utf8');
  return contenu;
}
