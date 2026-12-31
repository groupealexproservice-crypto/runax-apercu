/**
 * Drainage des requêtes HTTP à l’arrêt. Dès que l’arrêt commence, les nouvelles
 * requêtes sont refusées, sauf `/api/sante` qui doit encore répondre 503.
 * Les requêtes déjà commencées peuvent se terminer. `/api/sante` n’entre pas
 * dans le compte : une surveillance répétée ne doit pas retenir l’arrêt.
 * Aucun secret n’est journalisé.
 */
import http from 'node:http';
import https from 'node:https';
import type { IncomingMessage, ServerResponse } from 'node:http';

export const DELAI_REQUETES_MS = 3_000;

let accepte = true;
let enCours = 0;
let branche = false;
const attentes = new Set<() => void>();

export function nouvellesRequetesAcceptees(): boolean {
  return accepte;
}

export function requetesEnCours(): number {
  return enCours;
}

/** Refuse les nouvelles requêtes. Idempotent. */
export function cesserDAccepterNouvellesRequetes(): void {
  accepte = false;
}

/** Réservé aux tests. */
export function reinitialiserDrainagePourTests(): void {
  accepte = true;
  enCours = 0;
  attentes.clear();
}

function cheminDe(req: IncomingMessage): string {
  const brut = req.url ?? '';
  try {
    return new URL(brut, 'http://local').pathname;
  } catch {
    return brut.split('?')[0] ?? '';
  }
}

function estSante(req: IncomingMessage): boolean {
  return cheminDe(req) === '/api/sante';
}

function commencerRequete(): void {
  enCours += 1;
}

function terminerRequete(): void {
  enCours = Math.max(0, enCours - 1);
  if (enCours === 0) {
    for (const suite of attentes) suite();
    attentes.clear();
  }
}

function suivreFin(res: ServerResponse): void {
  let fini = false;
  const fin = () => {
    if (fini) return;
    fini = true;
    terminerRequete();
  };
  res.once('finish', fin);
  res.once('close', fin);
}

function refuser(res: ServerResponse): void {
  res.writeHead(503, {
    'content-type': 'text/plain; charset=utf-8',
    'cache-control': 'no-store',
    connection: 'close',
  });
  res.end('indisponible');
}

function traiterRequete(req: IncomingMessage, res: ServerResponse): boolean {
  if (!accepte && !estSante(req)) {
    refuser(res);
    return false;
  }
  if (!estSante(req)) {
    commencerRequete();
    suivreFin(res);
  }
  return true;
}

type Emettre = (event: string | symbol, ...args: unknown[]) => boolean;

function brancher(prototype: { emit: Emettre }): void {
  const original = prototype.emit;
  prototype.emit = function emitDrainage(this: unknown, event: string | symbol, ...args: unknown[]) {
    if (event === 'request') {
      const req = args[0] as IncomingMessage;
      const res = args[1] as ServerResponse;
      if (!traiterRequete(req, res)) return true;
    }
    return original.apply(this, [event, ...args]);
  };
}

/**
 * Branche le suivi sur les serveurs HTTP et HTTPS du processus, y compris celui
 * déjà créé par `next start`. Idempotent.
 */
export function installerDrainageHttp(): void {
  if (branche) return;
  branche = true;
  brancher(http.Server.prototype as unknown as { emit: Emettre });
  brancher(https.Server.prototype as unknown as { emit: Emettre });
}

/** Attend la fin des requêtes suivies, ou le délai. Vrai si plus aucune n’est en cours. */
export function attendreDrainage(delaiMs: number = DELAI_REQUETES_MS): Promise<boolean> {
  if (enCours === 0) return Promise.resolve(true);
  return new Promise((resoudre) => {
    const minuterie = setTimeout(() => {
      attentes.delete(suite);
      resoudre(false);
    }, delaiMs);
    minuterie.unref?.();
    const suite = () => {
      clearTimeout(minuterie);
      resoudre(true);
    };
    attentes.add(suite);
  });
}
