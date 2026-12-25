/** Contrôle de la clé des données au démarrage : sans vraie clé, la production ne démarre pas. */
import { describe, expect, it, vi } from 'vitest';
import { verifierDemarrage } from '@/lib/serveur/demarrage';

const CLE = Buffer.alloc(32, 7).toString('base64');
const PRODUCTION = {
  RUNAX_ENVIRONNEMENT: 'production',
  RUNAX_COURRIEL_MODE: 'smtp',
  RUNAX_SMTP_HOTE: 'email-smtp.ca-central-1.amazonaws.com',
  RUNAX_SMTP_UTILISATEUR: 'identifiant-fictif',
  RUNAX_SMTP_MOT_DE_PASSE: 'valeur-fictive',
  NEXT_PUBLIC_SITE_URL: 'https://www.runax.example',
  RUNAX_COURRIEL_EXPEDITEUR: 'BENEX ATHLETIC <ne-pas-repondre@courriel.runax.example>',
};

function demarrer(env: Record<string, string>) {
  const arreter = vi.fn();
  const journal = { error: vi.fn(), warn: vi.fn() };
  verifierDemarrage(env, arreter, journal);
  const lignes = (sonde: typeof journal.error) => sonde.mock.calls.map((appel) => String(appel[0]));
  return { arrete: arreter.mock.calls.length > 0, erreurs: lignes(journal.error), avis: lignes(journal.warn) };
}

describe('clé des données au démarrage', () => {
  it('est exigée en production, et sur un site ouvert à l’indexation', () => {
    const sans = demarrer(PRODUCTION);
    expect(sans.arrete).toBe(true);
    expect(sans.erreurs).toEqual([expect.stringMatching(/Clé des données refusée : RUNAX_CLE_DONNEES manque/)]);
    expect(demarrer({ NEXT_PUBLIC_INDEXABLE: 'true' }).arrete).toBe(true);
    expect(demarrer({ ...PRODUCTION, RUNAX_CLE_DONNEES: CLE })).toEqual({ arrete: false, erreurs: [], avis: [] });
  });

  it('refuse une clé mal écrite, partout, sans la recopier', () => {
    const refus = demarrer({ RUNAX_CLE_DONNEES: 'secret-bien-court' });
    expect(refus.arrete).toBe(true);
    expect(refus.erreurs.join()).toMatch(/32 octets/);
    expect(refus.erreurs.join()).not.toContain('secret-bien-court');
  });

  it('refuse la clé des sauvegardes : une copie volée avec sa clé rendrait tout lisible', () => {
    const refus = demarrer({ RUNAX_CLE_DONNEES: CLE, RUNAX_SAUVEGARDE_CLE: CLE });
    expect(refus.arrete).toBe(true);
    expect(refus.erreurs.join()).toMatch(/RUNAX_SAUVEGARDE_CLE/);
    expect(refus.erreurs.join()).not.toContain(CLE);
  });

  it('prévient quand un serveur compilé n’a que la clé publique du développement', () => {
    const essai = demarrer({ NODE_ENV: 'production' });
    expect(essai.arrete).toBe(false);
    expect(essai.avis.join()).toMatch(/clé publique du développement/);
    expect(demarrer({}).avis).toEqual([]);
    expect(demarrer({ NODE_ENV: 'production', RUNAX_CLE_DONNEES: CLE }).avis.join()).not.toMatch(/développement/);
  });
});
