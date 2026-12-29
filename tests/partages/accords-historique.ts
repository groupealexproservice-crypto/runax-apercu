import { describe, expect, it } from 'vitest';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { insererUsagers, usagerDeTest, type FabriqueStockage } from './stockages';

const COMPTE = 'historique-athlete';
const AUTRE = 'historique-autre';
const AVANT = '2026-12-23T15:00:00.000Z';
const REMPLACEMENT = '2026-12-28T15:00:00.000Z';
const RETRAIT = '2026-12-29T15:00:00.000Z';

export function suiteAccordsHistorique(fabrique: FabriqueStockage): void {
  describe('export de la cause de fin des accords', () => {
    it('rend le renouvellement, le retrait et la cause inconnue sans les confondre ni exporter les accords d’autrui', async () => {
      const base = await fabrique();
      try {
        const { stockage } = base;
        const le = (date: string) => ({ stockage, maintenant: new Date(date) });
        await insererUsagers(stockage, usagerDeTest(COMPTE), usagerDeTest(AUTRE));
        await stockage.transaction(async (d) => {
          await d.consentements.inserer({
            id: 'historique-ancien',
            usagerId: COMPTE,
            type: 'sante',
            version: '2026-12-22',
            langue: 'fr',
            accordeLe: AVANT,
            retireLe: null,
          });
          await d.consentements.inserer({
            id: 'historique-inconnu',
            usagerId: COMPTE,
            type: 'recuperation',
            version: '2026-12-22',
            langue: 'en',
            accordeLe: AVANT,
            retireLe: REMPLACEMENT,
          });
        });
        await accorderConsentement(COMPTE, 'sante', 'en', le(REMPLACEMENT));
        await retirerConsentement(COMPTE, 'sante', le(RETRAIT));
        await accorderConsentement(COMPTE, 'avertissement-coaching', 'fr', le(RETRAIT));
        await accorderConsentement(AUTRE, 'recuperation', 'fr', le(RETRAIT));

        const exporte = await exporterDonnees(COMPTE, le(RETRAIT));
        const lignes = exporte.consentements as Record<string, unknown>[];
        expect(lignes).toHaveLength(4);
        expect(lignes).toEqual(
          expect.arrayContaining([
            expect.objectContaining({
              type: 'sante',
              version: '2026-12-22',
              langue: 'fr',
              retireLe: REMPLACEMENT,
              causeFin: 'renouvellement',
            }),
            expect.objectContaining({ type: 'sante', langue: 'en', retireLe: RETRAIT, causeFin: 'retrait' }),
            expect.objectContaining({
              type: 'recuperation',
              version: '2026-12-22',
              retireLe: REMPLACEMENT,
              causeFin: null,
            }),
            expect.objectContaining({ type: 'avertissement-coaching', retireLe: null, causeFin: null }),
          ]),
        );

        const autre = await exporterDonnees(AUTRE, le(RETRAIT));
        expect(autre.consentements).toEqual([
          expect.objectContaining({ type: 'recuperation', langue: 'fr', retireLe: null, causeFin: null }),
        ]);
      } finally {
        await base.fermer();
      }
    });
  });
}
