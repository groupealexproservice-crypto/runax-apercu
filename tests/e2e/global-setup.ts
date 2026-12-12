import { rmSync } from 'node:fs';
import path from 'node:path';

/**
 * Vide les données de test avant chaque série : aucun compte d'une série précédente ne subsiste.
 * Le dossier doit correspondre à DOSSIER_DONNEES_TEST dans playwright.config.ts.
 */
export default function globalSetup(): void {
  rmSync(path.resolve(process.cwd(), '.donnees-e2e'), { recursive: true, force: true });
}
