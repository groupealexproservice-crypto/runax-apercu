/**
 * Configuration lue dans les variables d'environnement.
 * Aucune valeur secrète n'a de défaut : sans clé, le service correspondant reste coupé.
 * Les drapeaux de fonctionnalité sont faux par défaut.
 */
import { adressePresentationRecette } from '@/lib/domain/adresse-presentation-recette';
import { languesServies } from '@/lib/i18n/locales';

function flag(name: string): boolean {
  return (process.env[name] ?? '').trim().toLowerCase() === 'true';
}

function text(name: string): string | undefined {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
}

const siteUrl = (text('NEXT_PUBLIC_SITE_URL') ?? 'http://localhost:3000').replace(/\/$/, '');

export const config = {
  /** Adresse publique du site, sans barre finale. */
  siteUrl,
  siteUrlPresentation: adressePresentationRecette(siteUrl, process.env),
  /** Tant que ce drapeau est faux, tout le site est en `noindex` et le robots.txt ferme l'indexation. */
  indexable: flag('NEXT_PUBLIC_INDEXABLE'),
  /**
   * Langues servies (RUNAX_LANGUES, par exemple « fr,en ») : le français toujours ; l'anglais seulement s'il y figure.
   * Défaut : le français seul. Publier l'anglais se décide après relecture des traductions (D7).
   */
  langues: languesServies(process.env.RUNAX_LANGUES),
  paymentsEnabled: flag('STRIPE_PAYMENTS_ENABLED'),
  /** Assistant automatique du site : éteint, il ne cherche que des pages, sans intelligence artificielle. */
  assistantActif: flag('RUNAX_ASSISTANT'),
  gpsEnabled: flag('GPS_FEATURE_ENABLED'),
  /** Concours réels des challenges : éteint, seul un essai de tirage se lance (docs/partenaires.md). */
  concoursReels: flag('RUNAX_CONCOURS_REELS'),
  /**
   * Interrupteur de secours de l'application installable (A5) : à true, le service worker n'est plus enregistré et
   * celui déjà installé chez les visiteurs est retiré à leur prochaine visite. Faux par défaut : l'application est
   * installable en production.
   */
  pwaDesactivee: flag('RUNAX_PWA_DESACTIVEE'),
  privacyOfficer: {
    name: text('PRIVACY_OFFICER_NAME'),
    email: text('PRIVACY_OFFICER_EMAIL'),
  },
  contactEmail: text('CONTACT_EMAIL'),
  /** Dossier des données locales (adaptateur intégré). */
  dataDir: text('RUNAX_DATA_DIR') ?? '.donnees',
  /** Comptes administrateurs : adresses séparées par des virgules. */
  adminEmails: (text('RUNAX_ADMIN_EMAILS') ?? '')
    .split(',')
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean),
  supabase: {
    url: text('NEXT_PUBLIC_SUPABASE_URL'),
    anonKey: text('NEXT_PUBLIC_SUPABASE_ANON_KEY'),
    serviceRoleKey: text('SUPABASE_SERVICE_ROLE_KEY'),
  },
  stripe: {
    secretKey: text('RUNAX_STRIPE_SECRET_KEY') ?? text('STRIPE_SECRET_KEY'),
    webhookSecret: text('RUNAX_STRIPE_WEBHOOK_SECRET') ?? text('STRIPE_WEBHOOK_SECRET'),
    priceIdMonthly:
      text('RUNAX_STRIPE_PRICE_ID_HUMAN_COACH') ??
      text('RUNAX_STRIPE_PRICE_ID_MONTHLY') ??
      text('STRIPE_PRICE_ID_MONTHLY'),
    priceIdPlus: text('RUNAX_STRIPE_PRICE_ID_PLUS'),
    priceIdPerformance: text('RUNAX_STRIPE_PRICE_ID_PERFORMANCE'),
  },
  video: {
    provider: (text('VIDEO_PROVIDER') ?? 'local') as 'local' | 'cloudflare' | 'mux',
    cloudflareAccountId: text('CLOUDFLARE_STREAM_ACCOUNT_ID'),
  },
} as const;

export type Config = typeof config;
