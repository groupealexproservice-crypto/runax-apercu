/**
 * Cookie de session du navigateur. Module serveur ordinaire, pas une action : une action exportée serait appelable
 * depuis le navigateur, ce que poserSession ne doit jamais être.
 */
import { cookies } from 'next/headers';
import { DUREE_JETON_MS } from './securite-compte';
import { DUREE_SESSION_MS, NOM_COOKIE } from './sessions';

/** Défi du second facteur. Distinct du cookie de session : il n'ouvre pas le compte. */
export const NOM_COOKIE_DEFI = 'runax-second-facteur';

export async function poserSession(jeton: string): Promise<void> {
  (await cookies()).set(NOM_COOKIE, jeton, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DUREE_SESSION_MS / 1000,
  });
}

export async function effacerSession(): Promise<void> {
  (await cookies()).delete(NOM_COOKIE);
}

export async function poserDefi(defi: string): Promise<void> {
  (await cookies()).set(NOM_COOKIE_DEFI, defi, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: DUREE_JETON_MS['second-facteur'] / 1000,
  });
}

export async function lireDefi(): Promise<string | undefined> {
  return (await cookies()).get(NOM_COOKIE_DEFI)?.value;
}

export async function effacerDefi(): Promise<void> {
  (await cookies()).delete(NOM_COOKIE_DEFI);
}
