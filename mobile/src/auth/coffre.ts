import type { JetonsSession } from '../api/contrat';

export interface CoffreJetons {
  lire(): Promise<JetonsSession | null>;
  ecrire(jetons: JetonsSession): Promise<void>;
  effacer(): Promise<void>;
}

const CLE = 'runax.mobile.jetons';

export function coffreMemoire(initial: JetonsSession | null = null): CoffreJetons {
  let actuel = initial;
  return {
    async lire() {
      return actuel;
    },
    async ecrire(jetons) {
      actuel = { ...jetons };
    },
    async effacer() {
      actuel = null;
    },
  };
}

export interface MagasinSecret {
  getItemAsync(cle: string): Promise<string | null>;
  setItemAsync(cle: string, valeur: string): Promise<void>;
  deleteItemAsync(cle: string): Promise<void>;
}

/** Coffre adossé au trousseau (SecureStore). Jamais AsyncStorage, jamais de jeton en clair dans les journaux. */
export function coffreSecret(magasin: MagasinSecret): CoffreJetons {
  return {
    async lire() {
      const brut = await magasin.getItemAsync(CLE);
      if (!brut) return null;
      try {
        const lu = JSON.parse(brut) as Partial<JetonsSession>;
        if (
          typeof lu.jetonAcces === 'string' &&
          typeof lu.jetonRafraichissement === 'string' &&
          typeof lu.expireLe === 'string'
        ) {
          return { jetonAcces: lu.jetonAcces, jetonRafraichissement: lu.jetonRafraichissement, expireLe: lu.expireLe };
        }
      } catch {
        await magasin.deleteItemAsync(CLE);
      }
      return null;
    },
    async ecrire(jetons) {
      await magasin.setItemAsync(CLE, JSON.stringify(jetons));
    },
    async effacer() {
      await magasin.deleteItemAsync(CLE);
    },
  };
}

export function jetonExpire(jetons: JetonsSession, maintenant: Date, margeMs = 30_000): boolean {
  const expire = Date.parse(jetons.expireLe);
  if (!Number.isFinite(expire)) return true;
  return expire - margeMs <= maintenant.getTime();
}
