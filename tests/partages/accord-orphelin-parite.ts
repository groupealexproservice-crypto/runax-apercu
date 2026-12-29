/** Reprise d'un renouvellement interrompu : les effets négatifs sont prouvés sans recréer l'accord. */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accordEnCours } from '@/lib/domain/consentements';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement, consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { deriverCles, pseudonyme } from '@/lib/serveur/revocations/journal';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { insererUsagers, usagerDeTest, type FabriqueStockage } from './stockages';

const ATHLETE = 'orpheline-athlete';
const COACH = 'orpheline-coach';
const TYPE = 'recuperation';
const NOTE = 'Bilan fictif avant renouvellement interrompu';
const BILAN = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: NOTE };
const date = (jour: number) => new Date(Date.UTC(2026, 11, jour, 15));

export function suiteAccordOrphelinParite(fabrique: FabriqueStockage): void {
  describe('renouvellement interrompu après écriture au témoin', () => {
    it.each([false, true])(
      'préserve le bilan du propriétaire sans recréer l’accord ou le partage (rotation : %s)',
      async (rotation) => {
        const base = await fabrique();
        const dossier = await mkdtemp(join(tmpdir(), 'runax-orpheline-'));
        try {
          let horloge = date(20);
          let coupure = false;
          const cassable: Stockage = {
            ...base.stockage,
            transaction<T>(action: (d: Depots) => Promise<T>): Promise<T> {
              return base.stockage.transaction(async (d) => {
                const resultat = await action(d);
                if (coupure) {
                  coupure = false;
                  throw new Error('interruption fictive avant validation');
                }
                return resultat;
              });
            },
          };
          const k1 = Buffer.alloc(32, 11);
          const cles1 = deriverCles(k1);
          const cles2 = rotation ? deriverCles(Buffer.alloc(32, 12), [k1]) : cles1;
          const contexte = {
            horloge: () => horloge,
            journal: { info: () => undefined, error: () => undefined },
            delaiTemoinMs: 10_000,
          };
          const temoin1 = creerTemoinDossier(dossier, cles1);
          const original = creerStockageJournalise(cassable, { ...contexte, cles: cles1, temoin: temoin1 });
          await insererUsagers(original, usagerDeTest(ATHLETE), usagerDeTest(COACH));
          await original.transaction(async (d) => {
            const instant = date(19).toISOString();
            await d.coachs.inserer({ usagerId: COACH, accordeLe: instant, accordeParId: COACH });
            await d.affectations.inserer({
              id: 'orpheline-suivi',
              coachId: COACH,
              athleteId: ATHLETE,
              statut: 'active',
              proposeeLe: instant,
              proposeeParId: COACH,
              repondueLe: instant,
              termineeLe: null,
            });
          });
          await original.battre();
          await accorderConsentement(ATHLETE, TYPE, 'fr', { stockage: original, maintenant: date(20) });
          horloge = date(21);
          await enregistrerBilanDuJour(ATHLETE, BILAN, { stockage: original, maintenant: horloge });
          const avant = await bilansDe(ATHLETE, { stockage: original });
          expect(avant).toHaveLength(1);
          expect(await bilansPourCoach(COACH, ATHLETE, { stockage: original })).toHaveLength(1);
          const [accord] = await consentementsDe(ATHLETE, { stockage: original });
          await base.stockage.transaction(async (d) => {
            await d.consentements.supprimerDe(ATHLETE);
            await d.consentements.inserer({ ...accord!, version: '2026-01-01' });
          });

          horloge = date(22);
          const temoin2 = creerTemoinDossier(dossier, cles2);
          const incident = creerStockageJournalise(cassable, { ...contexte, cles: cles2, temoin: temoin2 });
          coupure = true;
          await expect(
            accorderConsentement(ATHLETE, TYPE, 'fr', { stockage: incident, maintenant: horloge }),
          ).rejects.toThrow('interruption fictive avant validation');
          const interruption = await temoin2.toutLire();
          expect(interruption.confirme).toBe(1);
          const entree = interruption.entrees.at(-1)!;
          expect(entree).toMatchObject({
            numero: 2,
            type: 'renouvellement-accord',
            objet: pseudonyme(cles2, 'renouvellement-accord', accord!.id, entree.id),
          });
          expect(await consentementsDe(ATHLETE, { stockage: base.stockage })).toEqual([
            { ...accord!, version: '2026-01-01' },
          ]);

          // Chemin réel de reprise : le journal reçoit le lot interrompu, ferme l'ancien accord et ne crée rien.
          const repris = creerStockageJournalise(base.stockage, { ...contexte, cles: cles2, temoin: temoin2 });
          const le = { stockage: repris, maintenant: horloge };
          expect(await repris.resoudre()).toBe(true);
          expect(await repris.controler()).toBeNull();
          expect(await repris.resoudre()).toBe(false);
          const accords = await consentementsDe(ATHLETE, le);
          expect(accords).toEqual([
            { ...accord!, version: '2026-01-01', retireLe: horloge.toISOString(), causeFin: 'renouvellement' },
          ]);
          expect(accordEnCours(accords, TYPE)).toBeNull();
          expect(await bilansPourCoach(COACH, ATHLETE, le)).toEqual([]);
          expect.soft(await bilansDe(ATHLETE, le)).toEqual(avant);
          expect.soft(JSON.stringify(await exporterDonnees(ATHLETE, le))).toContain(NOTE);

          // Une vraie écriture ultérieure ne doit pas faire disparaître ce qui reste au propriétaire.
          await repris.transaction((d) => d.usagers.modifierLangue(ATHLETE, 'en'));
          expect.soft(await bilansDe(ATHLETE, le)).toEqual(avant);
          await accorderConsentement(ATHLETE, TYPE, 'en', le);
          const actuel = accordEnCours(await consentementsDe(ATHLETE, le), TYPE);
          expect(actuel?.id).not.toBe(accord!.id);
          expect(await bilansPourCoach(COACH, ATHLETE, le)).toEqual([]);
          expect.soft(await bilansDe(ATHLETE, le)).toEqual(avant);
          expect(await temoin2.dernierConfirme()).toBe(2);

          horloge = date(23);
          expect(await retirerConsentement(ATHLETE, TYPE, { stockage: repris, maintenant: horloge })).toBe(true);
          expect(await bilansDe(ATHLETE, le)).toEqual([]);
          expect(await bilansPourCoach(COACH, ATHLETE, le)).toEqual([]);
          expect(await temoin2.dernierConfirme()).toBe(3);
        } finally {
          await base.fermer();
          await rm(dossier, { recursive: true, force: true });
        }
      },
      120_000,
    );
  });
}
