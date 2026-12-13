/**
 * Cookie de session du navigateur. Module serveur ordinaire, pas une action : une action exportée serait appelable
 * depuis le navigateur, ce que poserSession ne doit jamais être.
 */
import { cookies } from 'next/headers';
import { DUREE_SESSION_MS, NOM_COOKIE } from './sessions';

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
