import { describe, expect, it } from 'vitest';
import {
  controlerSchemaMigrations,
  versionsAttendues,
  versionsDepuisNoms,
} from '../../scripts/verifier-schema-migrations.mjs';

const COMPLET = Array.from({ length: 37 }, (_, i) => String(i + 1).padStart(4, '0'));

describe('contrôle d’intégrité schema_migrations', () => {
  it('accepte l’ensemble exact des versions du dépôt', async () => {
    const attendues = await versionsAttendues();
    expect(attendues).toEqual(COMPLET);
    expect(controlerSchemaMigrations(attendues, attendues).ok).toBe(true);
  });

  it('refuse une table vide, même si le dernier fichier du dépôt existe', () => {
    const resultat = controlerSchemaMigrations(COMPLET, []);
    expect(resultat.ok).toBe(false);
    expect(resultat.erreurs.join(' ')).toMatch(/vide/);
  });

  it('refuse un trou même si MAX vaut encore 0037', () => {
    const trou = COMPLET.filter((version) => version !== '0027');
    expect(Math.max(...trou.map(Number))).toBe(37);
    const resultat = controlerSchemaMigrations(COMPLET, trou);
    expect(resultat.ok).toBe(false);
    expect(resultat.erreurs.join(' ')).toMatch(/0027/);
  });

  it('refuse une migration finale absente ou un échec avant 0037', () => {
    const sansDerniere = COMPLET.filter((version) => version !== '0037');
    const resultat = controlerSchemaMigrations(COMPLET, sansDerniere);
    expect(resultat.ok).toBe(false);
    expect(resultat.erreurs.join(' ')).toMatch(/0037/);
  });

  it('refuse une version inconnue et un dossier de migrations troué', () => {
    expect(controlerSchemaMigrations(COMPLET, [...COMPLET, '0037']).ok).toBe(false);
    expect(versionsDepuisNoms(['0001_schema_initial.sql', '0003_conformite.sql'])).toEqual(['0001', '0003']);
    expect(controlerSchemaMigrations(['0001', '0003'], ['0001', '0003']).ok).toBe(false);
  });
});
