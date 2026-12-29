/**
 * Port du second serveur des parcours, anglais publié (RUNAX_LANGUES=fr,en) : playwright.config.ts le démarre,
 * tests/e2e/langues.spec.ts l'utilise. Le premier serveur (port 3100) garde la configuration par défaut.
 */
export const PORT_LANGUES_E2E = 3101;

/**
 * Port du troisième serveur : l'espace des organisations y est ouvert (RUNAX_ORGANISATIONS=true), dans les deux langues, pour
 * tests/e2e/organisations-ouvertes.spec.ts. Les deux autres le gardent fermé, comme la configuration livrée.
 */
export const PORT_ORGANISATIONS_E2E = 3102;
