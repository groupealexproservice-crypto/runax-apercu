/**
 * Second facteur du compte : préparation, confirmation, retrait, et défi de connexion.
 * Le secret et les codes en clair ne sortent de ces fonctions que le temps de les montrer une fois, à l'activation. La base
 * garde le secret chiffré (coffre.ts) et les empreintes des codes.
 */
import {
  codeTotp,
  codesSecours,
  empreinteCodeSecours,
  lireCodes,
  pasTotpValide,
  secretSecondFacteur,
  serialiserCodes,
  uriTotp,
} from '@/lib/domain/second-facteur';
import { chiffrer, dechiffrer, estJeton } from './coffre';
import { authentifier, ouvrirSession } from './comptes';
import { maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { autoriser } from './limitation';
import { verifierMotDePasse } from './mots-de-passe';
import type { JetonStocke, UsagerStocke } from './modele';
import { DUREE_JETON_MS } from './securite-compte';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from './sessions';

export type ResultatConnexion =
  { etape: 'session'; usagerId: string; jeton: string } | { etape: 'second-facteur'; usagerId: string; defi: string };

/** Dix essais de code par compte et par quart d'heure, quel que soit le nombre de défis ouverts. */
const ESSAIS_DEFI_COMPTE = 10;
const FENETRE_DEFI_COMPTE_MS = 15 * 60 * 1000;

export type ResultatDefi = { usagerId: string; jeton: string } | 'limite' | null;

export interface Enrolement {
  secret: string;
  uri: string;
  codes: string[];
}

const contexteSecret = (usagerId: string) => `usagers:${usagerId}`;

export function chiffrerSecret(usagerId: string, secret: string): string {
  return chiffrer(secret, contexteSecret(usagerId));
}

/** Secret en clair, ou null. Une version précédente le gardait tel quel : il est chiffré au prochain code juste. */
export function secretDuCompte(usager: Pick<UsagerStocke, 'id' | 'secondFacteurSecret'>): string | null {
  const garde = usager.secondFacteurSecret;
  if (!garde) return null;
  return estJeton(garde) ? dechiffrer(garde, contexteSecret(usager.id)) : garde;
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
  const defi = await poserDefi(usager.id, usager.motDePasse, options);
  return defi ? { etape: 'second-facteur', usagerId: usager.id, defi } : null;
}

/**
 * Code TOTP ou code de secours du défi en cours. Une session, ou null. Un code de secours ne sert qu'une fois.
 * Le compte est verrouillé avant le jeton, comme le changement de mot de passe : les deux s'excluent.
 * La session est écrite dans la même transaction que la consommation du défi.
 */
export async function confirmerDefi(defi: string, code: string, options?: OptionsStockage): Promise<ResultatDefi> {
  const empreinte = empreinteJeton(defi);
  const maintenant = maintenantDe(options);
  const apercu = await stockageDe(options).lire((d) => d.jetons.parEmpreinte(empreinte));
  if (!defiOuvert(apercu, maintenant)) return null;
  if (
    !(await autoriser(`second-facteur-compte:${apercu.usagerId}`, ESSAIS_DEFI_COMPTE, FENETRE_DEFI_COMPTE_MS, options))
  ) {
    return 'limite';
  }
  const jetonSession = nouveauJeton();
  const usagerId = await stockageDe(options).transaction(async (d) => {
    const ouvert = await d.jetons.parEmpreinte(empreinte);
    if (!defiOuvert(ouvert, maintenant)) return null;
    const usager = await d.usagers.parId(ouvert.usagerId, { verrouiller: true });
    const jeton = await d.jetons.parEmpreinte(empreinte, { verrouiller: true });
    if (!defiOuvert(jeton, maintenant)) return null;
    const secret = usager && secretDuCompte(usager);
    if (!secret || usager.secondFacteurActiveLe === null) return null;
    const pas = pasTotpValide(secret, code.trim(), maintenant, usager.secondFacteurDernierPas);
    if (pas !== null) {
      await d.usagers.definirSecondFacteur(
        usager.id,
        chiffrerSecret(usager.id, secret),
        usager.secondFacteurCodes,
        usager.secondFacteurActiveLe,
        pas,
      );
    } else {
      const haches = lireCodes(usager.secondFacteurCodes);
      const empreinteCode = empreinteCodeSecours(code);
      const reste = haches.filter((hache) => hache !== empreinteCode);
      if (reste.length === haches.length) return null;
      await d.usagers.definirSecondFacteur(
        usager.id,
        chiffrerSecret(usager.id, secret),
        serialiserCodes(reste),
        usager.secondFacteurActiveLe,
        usager.secondFacteurDernierPas,
      );
    }
    await d.jetons.marquerUtilise(empreinte, maintenant.toISOString());
    await d.sessions.supprimerExpirees(maintenant);
    await d.sessions.inserer({
      empreinte: empreinteJeton(jetonSession),
      usagerId: usager.id,
      creeLe: maintenant.toISOString(),
      expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
    });
    return usager.id;
  });
  if (!usagerId) return null;
  return { usagerId, jeton: jetonSession };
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
    const codes = serialiserCodes(secours.haches);
    await d.usagers.definirSecondFacteur(usagerId, chiffrerSecret(usagerId, secret), codes, null, null);
    return usager.courriel;
  });
  return { secret, uri: uriTotp(secret, courriel), codes: secours.clairs };
}

/**
 * Le premier code juste active le second facteur. Les codes de secours ont déjà été montrés.
 * Toutes les sessions ouvertes avant cette confirmation sont fermées : une session prise sans second facteur
 * ne survit pas. La session renvoyée est celle de l'appareil qui vient de confirmer le code.
 */
export async function activerSecondFacteur(usagerId: string, code: string, options?: OptionsStockage): Promise<string> {
  const maintenant = maintenantDe(options);
  const jeton = nouveauJeton();
  const ok = await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    const secret = usager && secretDuCompte(usager);
    if (!secret || usager.secondFacteurActiveLe !== null) return false;
    const pas = pasTotpValide(secret, code.trim(), maintenant, usager.secondFacteurDernierPas);
    if (pas === null) return false;
    await d.usagers.definirSecondFacteur(
      usagerId,
      chiffrerSecret(usagerId, secret),
      usager.secondFacteurCodes,
      maintenant.toISOString(),
      pas,
    );
    await d.sessions.supprimerDe(usagerId);
    await d.sessions.inserer({
      empreinte: empreinteJeton(jeton),
      usagerId,
      creeLe: maintenant.toISOString(),
      expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
    });
    return true;
  });
  if (!ok) throw ErreurMetier.traduite('account.errors.secondFactorCode');
  return jeton;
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
    const secret = secretDuCompte(usager);
    if (usager.secondFacteurActiveLe === null || !secret) {
      throw ErreurMetier.traduite('account.errors.secondFactorCode');
    }
    if (!(await verifierMotDePasse(motDePasse, usager.motDePasse))) {
      throw ErreurMetier.traduite('account.errors.currentPasswordWrong');
    }
    const pas = pasTotpValide(secret, code.trim(), maintenant, usager.secondFacteurDernierPas);
    const haches = lireCodes(usager.secondFacteurCodes);
    const empreinteCode = empreinteCodeSecours(code);
    if (pas === null && !haches.includes(empreinteCode)) throw ErreurMetier.traduite('account.errors.secondFactorCode');
    await d.usagers.definirSecondFacteur(usagerId, null, null, null, null);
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

async function poserDefi(
  usagerId: string,
  empreinteMotDePasse: string,
  options?: OptionsStockage,
): Promise<string | null> {
  const defi = nouveauJeton();
  const maintenant = maintenantDe(options);
  const pose = await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    // Le mot de passe a pu changer depuis la vérification : on ne pose pas un défi pour l'ancien.
    if (!usager || usager.motDePasse !== empreinteMotDePasse || usager.secondFacteurActiveLe === null) return false;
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
