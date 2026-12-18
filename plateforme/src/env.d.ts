interface ImportMetaEnv {
  readonly PAYMENTS_ENABLED?: string;
  readonly ALEX_ENABLED?: string;
  readonly COMPTES_ENABLED?: string;
  readonly PUBLIC_INDEXABLE?: string;
  readonly SITE_URL?: string;
}
interface ImportMeta {
  readonly env: ImportMetaEnv;
}
