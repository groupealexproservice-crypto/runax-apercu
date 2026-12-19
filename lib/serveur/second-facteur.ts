/**
 * Second facteur du compte : préparation, confirmation, retrait, et défi de connexion.
 * Le secret et les codes en clair ne sortent de ces fonctions que le temps de les montrer une fois, à l'activation.
 */
import {
  codeTotp,
  codesSecours,
  empreinteCodeSecours,
  lireCodes,
  secretSecondFacteur,
  serialiserCodes,
  totpValide,
  uriTotp,
} from '@/lib/domain/second-facteur';
import { authentifier, ouvrirSession } from './comptes';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { verifierMotDePasse } from './mots-de-passe';
import type { JetonStocke } from './modele';
import { DUREE_JETON_MS } from './securite-compte';
import { empreinteJeton, nouveauJeton } from './sessions';

export type ResultatConnexion =
  { etape: 'session'; usagerId: string; jeton: string } | { etape: 'second-facteur'; usagerId: string; defi: string };

export interface Enrolement {
  secret: string;
  uri: string;
  codes: string[];
}

/** Mot de passe juste, puis session ou défi selon que le second facteur est actif. */
export async function commencerConnexion(
  entree: { courriel: string; motDePasse: string },
  options?: OptionsStockage,
): Promise<ResultatConnexion | null> {
  const usager = await authentifier(entree, options);
  if (!usager) return null;
  if (usager.secondFacteurActiveLe === null) {
    const session = await ouvrirSession(usager.id, options);
    return session ? { etape: 'session', ...session } : null;
  }
  const defi = await poserDefi(usager.id, options);
  return defi ? { etape: 'second-facteur', usagerId: usager.id, defi } : null;
}

/** Code TOTP ou code de secours du défi en cours. Une session, ou null. Un code de secours ne sert qu'une fois. */
export async function confirmerDefi(
  defi: string,
  code: string,
  options?: OptionsStockage,
): Promise<{ usagerId: string; jeton: string } | null> {
  const empreinte = empreinteJeton(defi);
  const maintenant = maintenantDe(options);
  const usagerId = await stockageDe(options).transaction(async (d) => {
    const jeton = await d.jetons.parEmpreinte(empreinte, { verrouiller: true });
    if (!defiOuvert(jeton, maintenant)) return null;
    const usager = await d.usagers.parId(jeton.usagerId, { verrouiller: true });
    if (!usager?.secondFacteurSecret || usager.secondFacteurActiveLe === null) return null;
    if (totpValide(usager.secondFacteurSecret, code.trim(), maintenant)) {
      await d.jetons.marquerUtilise(empreinte, maintenant.toISOString());
      return usager.id;
    }
    const haches = lireCodes(usager.secondFacteurCodes);
    const empreinteCode = empreinteCodeSecours(code);
    const reste = haches.filter((hache) => hache !== empreinteCode);
    if (reste.length === haches.length) return null;
    await d.usagers.definirSecondFacteur(
      usager.id,
      usager.secondFacteurSecret,
      serialiserCodes(reste),
      usager.secondFacteurActiveLe,
    );
    await d.jetons.marquerUtilise(empreinte, maintenant.toISOString());
    return usager.id;
  });
  if (!usagerId) return null;
  return ouvrirSession(usagerId, options);
}

/** Prépare un secret et des codes de secours. Le second facteur n'est pas encore exigé à la connexion. */
export async function preparerSecondFacteur(
  usagerId: string,
  motDePasse: string,
  options?: OptionsStockage,
): Promise<Enrolement> {
  const secret = secretSecondFacteur();
  const secours = codesSecours();
  const courriel = await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (usager.secondFacteurActiveLe !== null) throw ErreurMetier.traduite('account.errors.secondFactorAlready');
    if (!(await verifierMotDePasse(motDePasse, usager.motDePasse))) {
      throw ErreurMetier.traduite('account.errors.currentPasswordWrong');
    }
    await d.usagers.definirSecondFacteur(usagerId, secret, serialiserCodes(secours.haches), null);
    return usager.courriel;
  });
  return { secret, uri: uriTotp(secret, courriel), codes: secours.clairs };
}

/** Le premier code juste active le second facteur. Les codes de secours ont déjà été montrés. */
export async function activerSecondFacteur(usagerId: string, code: string, options?: OptionsStockage): Promise<void> {
  const maintenant = maintenantDe(options);
  const ok = await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager?.secondFacteurSecret || usager.secondFacteurActiveLe !== null) return false;
    if (!totpValide(usager.secondFacteurSecret, code.trim(), maintenant)) return false;
    await d.usagers.definirSecondFacteur(
      usagerId,
      usager.secondFacteurSecret,
      usager.secondFacteurCodes,
      maintenant.toISOString(),
    );
    return true;
  });
  if (!ok) throw ErreurMetier.traduite('account.errors.secondFactorCode');
}

/** Mot de passe et code juste : retire le secret, les codes et les défis encore ouverts. */
export async function retirerSecondFacteur(
  usagerId: string,
  motDePasse: string,
  code: string,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (usager.secondFacteurActiveLe === null || !usager.secondFacteurSecret) {
      throw ErreurMetier.traduite('account.errors.secondFactorCode');
    }
    if (!(await verifierMotDePasse(motDePasse, usager.motDePasse))) {
      throw ErreurMetier.traduite('account.errors.currentPasswordWrong');
    }
    const totp = totpValide(usager.secondFacteurSecret, code.trim(), maintenant);
    const haches = lireCodes(usager.secondFacteurCodes);
    const empreinteCode = empreinteCodeSecours(code);
    if (!totp && !haches.includes(empreinteCode)) throw ErreurMetier.traduite('account.errors.secondFactorCode');
    await d.usagers.definirSecondFacteur(usagerId, null, null, null);
    await d.jetons.supprimerNonUtilises(usagerId, 'second-facteur');
  });
}

export async function etatSecondFacteur(
  usagerId: string,
  options?: OptionsStockage,
): Promise<'inactif' | 'en-attente' | 'actif'> {
  const usager = await stockageDe(options).lire((d) => d.usagers.parId(usagerId));
  if (!usager?.secondFacteurSecret) return 'inactif';
  return usager.secondFacteurActiveLe === null ? 'en-attente' : 'actif';
}

async function poserDefi(usagerId: string, options?: OptionsStockage): Promise<string | null> {
  const defi = nouveauJeton();
  const maintenant = maintenantDe(options);
  const pose = await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) return false;
    await d.jetons.supprimerNonUtilises(usagerId, 'second-facteur');
    const jeton: JetonStocke = {
      empreinte: empreinteJeton(defi),
      type: 'second-facteur',
      usagerId,
      creeLe: maintenant.toISOString(),
      expireLe: new Date(maintenant.getTime() + DUREE_JETON_MS['second-facteur']).toISOString(),
      utiliseLe: null,
      courrielARetablir: null,
    };
    await d.jetons.inserer(jeton);
    return true;
  });
  return pose ? defi : null;
}

function defiOuvert(jeton: JetonStocke | null, maintenant: Date): jeton is JetonStocke {
  return (
    jeton !== null &&
    jeton.type === 'second-facteur' &&
    jeton.utiliseLe === null &&
    Date.parse(jeton.expireLe) > maintenant.getTime()
  );
}

/** Code courant, utile aux tests qui ne simulent pas une application d'authentification. */
export function codeCourant(secret: string, instant: Date): string {
  return codeTotp(secret, instant);
}
