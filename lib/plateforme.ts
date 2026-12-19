/**
 * Domaine de la plateforme, lu dans la configuration. Le nom reste BENEX ATHLETIC ; seul le domaine changera, choisi à la mise
 * en ligne (décision du 13 décembre 2026, docs/decisions.md). Aucun contrôle ne fixe donc le domaine en dur.
 *
 * - NEXT_PUBLIC_SITE_URL : adresse publique (lib/config.ts). En production, elle est obligatoire et en https.
 * - RUNAX_DOMAINE_PRINCIPAL : domaine principal, à déclarer seulement si le site n'est servi ni depuis ce domaine, ni
 *   depuis www ; sinon il est déduit de l'adresse publique. Les courriels partent d'un sous-domaine de ce domaine,
 *   jamais du domaine lui-même ni de l'hôte du site (décision D16).
 */

type Env = Record<string, string | undefined>;

export class ErreurConfigurationPlateforme extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurConfigurationPlateforme';
  }
}

const DOMAINE = /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/;

/** Nom de domaine en minuscules, sans joker, avec au moins deux étiquettes. */
export function domaineValide(domaine: string): boolean {
  return DOMAINE.test(domaine);
}

/** Vrai si `domaine` est un sous-domaine strict de `parent` (courriel.runax.example pour runax.example). */
export function sousDomaineStrict(domaine: string, parent: string): boolean {
  return domaine.length > parent.length + 1 && domaine.endsWith(`.${parent}`);
}

export interface IdentitePlateforme {
  /** Adresse publique, sans barre finale. */
  adresse: string;
  /** Hôte de l'adresse publique. */
  hote: string;
  /** Domaine principal : déclaré, ou hôte de l'adresse sans « www. ». */
  domainePrincipal: string;
}

function valeur(env: Env, nom: string): string | undefined {
  const brut = env[nom]?.trim();
  return brut ? brut : undefined;
}

/**
 * Lit et valide l'adresse publique et le domaine principal. Hors production, l'adresse par défaut est
 * http://localhost:3000. En production, l'adresse publique est obligatoire, en https, et ne désigne ni localhost ni
 * une adresse IP. Les messages nomment les variables, jamais leur valeur.
 */
export function lireIdentitePlateforme(env: Env = process.env, production = false): IdentitePlateforme {
  const adresseBrute = valeur(env, 'NEXT_PUBLIC_SITE_URL');
  if (production && adresseBrute === undefined) {
    throw new ErreurConfigurationPlateforme('En production, NEXT_PUBLIC_SITE_URL (adresse publique) est obligatoire.');
  }
  let url: URL;
  try {
    url = new URL(adresseBrute ?? 'http://localhost:3000');
  } catch {
    throw new ErreurConfigurationPlateforme('NEXT_PUBLIC_SITE_URL n’est pas une adresse valide.');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') {
    throw new ErreurConfigurationPlateforme('NEXT_PUBLIC_SITE_URL doit commencer par https:// ou http://.');
  }
  if ((url.pathname !== '/' && url.pathname !== '') || url.search !== '' || url.hash !== '' || url.username !== '') {
    throw new ErreurConfigurationPlateforme('NEXT_PUBLIC_SITE_URL ne contient que le protocole et l’hôte.');
  }
  const hote = url.hostname.toLowerCase();
  if (production) {
    if (url.protocol !== 'https:') {
      throw new ErreurConfigurationPlateforme('En production, NEXT_PUBLIC_SITE_URL doit être en https.');
    }
    if (!domaineValide(hote)) {
      throw new ErreurConfigurationPlateforme(
        'En production, NEXT_PUBLIC_SITE_URL doit désigner un nom de domaine (ni localhost, ni adresse IP).',
      );
    }
  }

  let domainePrincipal = hote.replace(/^www\./, '');
  const declare = valeur(env, 'RUNAX_DOMAINE_PRINCIPAL')?.toLowerCase();
  if (declare !== undefined) {
    if (!domaineValide(declare)) {
      throw new ErreurConfigurationPlateforme('RUNAX_DOMAINE_PRINCIPAL n’est pas un nom de domaine valide.');
    }
    if (hote !== declare && !sousDomaineStrict(hote, declare)) {
      throw new ErreurConfigurationPlateforme(
        'NEXT_PUBLIC_SITE_URL doit être servie depuis RUNAX_DOMAINE_PRINCIPAL ou l’un de ses sous-domaines.',
      );
    }
    domainePrincipal = declare;
  }

  return { adresse: url.origin, hote, domainePrincipal };
}
