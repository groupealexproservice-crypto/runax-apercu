import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { accordEnCours, TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { accorderConsentement, accorderDans, consentementsDe, retirerConsentement } from '@/lib/serveur/consentements';
import { postePourCoach, deciderAlerte } from '@/lib/serveur/pilotage';
import { bilansDe, bilansPourCoach, enregistrerBilanDuJour } from '@/lib/serveur/recuperation';
import { appliquerOrpheline } from '@/lib/serveur/revocations/effets';
import { deriverCles, pseudonyme } from '@/lib/serveur/revocations/journal';
import { retraitsProuvesPar } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '@/lib/serveur/revocations/temoin';
import { fermerAcces, retraitsDepuis } from '@/lib/serveur/sauvegarde/fermeture';
import { filPour } from '@/lib/serveur/suivi';
import type { EnService } from './coexistence-charge-reprise';
import { insererUsagers, usagerDeTest } from './stockages';

const ATHLETE = 'accord-journal-athlete';
const COACH = 'accord-journal-coach';
const TIERS = 'accord-journal-tiers';
const TYPE = 'recuperation';
const NOTE = 'Bilan historique fictif SEC-ACCORD.';
const BILAN = { fatigue: 5, sommeilMin: 300, qualiteSommeil: 1, note: NOTE };
const FERMEE = { lecture: 'quarantaine', ecriture: 'quarantaine' };

export function suiteAccordVersionJournal(lancer: () => Promise<EnService>): void {
  describe('frontière entre renouvellement, retrait explicite et quarantaine', () => {
    it.each([15, 14])(
      'renouvellement à %s h après une activité enregistrée à 15 h UTC',
      async (heure) => {
        const dossier = await mkdtemp(join(tmpdir(), 'runax-accord-journal-'));
        try {
          const service = await lancer();
          try {
            const cles = deriverCles(randomBytes(32));
            const temoin = creerTemoinDossier(dossier, cles);
            const date = (jour: number, heure = 15) => new Date(Date.UTC(2026, 11, jour, heure));
            let horloge = date(20);
            const stockage = creerStockageJournalise(service.stockage, {
              cles,
              temoin,
              horloge: () => horloge,
              journal: { info: () => undefined, error: () => undefined },
            });
            const le = (jour: number, heure = 15) => ({ stockage, maintenant: date(jour, heure) });
            await insererUsagers(stockage, ...[ATHLETE, COACH, TIERS].map((id) => usagerDeTest(id)));
            await stockage.transaction(async (d) => {
              const instant = date(19).toISOString();
              await d.coachs.inserer({ usagerId: COACH, accordeLe: instant, accordeParId: COACH });
              await d.affectations.inserer({
                id: 'accord-journal-suivi',
                coachId: COACH,
                athleteId: ATHLETE,
                statut: 'active',
                proposeeLe: instant,
                proposeeParId: COACH,
                repondueLe: instant,
                termineeLe: null,
              });
            });
            await stockage.battre();
            await accorderConsentement(ATHLETE, TYPE, 'fr', le(20));
            const initial = (await consentementsDe(ATHLETE, le(20)))[0]!;
            for (const jour of [21, 22]) await enregistrerBilanDuJour(ATHLETE, BILAN, le(jour));
            const alerte = (await postePourCoach(COACH, ATHLETE, le(22)))?.alertes.find(
              (a) => a.code === 'fatigue-elevee',
            );
            expect(alerte).toBeDefined();
            await deciderAlerte(COACH, alerte!.id, 'validee', '', le(22));
            const ancienMessage = (await filPour(COACH, ATHLETE, le(22)))?.messages[0];
            expect(ancienMessage?.texte).toContain('Le coach confirme l’alerte');
            expect(JSON.stringify(await exporterDonnees(COACH, le(22)))).toContain(ancienMessage!.texte);

            // La fixture représente des bilans écrits sous un texte aujourd’hui remplacé, avec leur identifiant d’origine.
            const ancien = { ...initial, version: '2026-01-01' };
            await stockage.transaction(async (d) => {
              await d.consentements.supprimerDe(ATHLETE);
              await d.consentements.inserer(ancien);
            });
            await service.sauvegarder();
            const historique = await service.brut();
            const anciensBilans = historique.bilansRecuperation?.filter((b) => b.athleteId === ATHLETE);
            expect(anciensBilans).toHaveLength(2);
            const ancre = await temoin.toutLire();
            expect(ancre.entrees.map((e) => e.type)).toEqual(['ouverture']);
            expect(accordEnCours(await consentementsDe(ATHLETE, le(22)), TYPE)).toBeNull();

            horloge = date(22, heure);
            const renouveler = le(22, heure);
            await expect(
              stockage.transaction(async (d) => {
                await d.usagers.verrouiller(ATHLETE);
                await accorderDans(d, ATHLETE, TYPE, horloge, 'fr');
                throw new Error('Annulation de la transaction fictive');
              }),
            ).rejects.toThrow('Annulation de la transaction fictive');
            expect(await consentementsDe(ATHLETE, renouveler)).toEqual([ancien]);
            expect(await temoin.toutLire()).toEqual(ancre);

            await accorderConsentement(ATHLETE, TYPE, 'fr', renouveler);
            const accords = await consentementsDe(ATHLETE, renouveler);
            const nouveau = accordEnCours(accords, TYPE);
            expect(nouveau).toMatchObject({
              version: TEXTES_CONSENTEMENT[TYPE].version,
              accordeLe: horloge.toISOString(),
            });
            expect(nouveau?.id).not.toBe(ancien.id);
            const apresRenouvellement = await temoin.toutLire();
            expect(apresRenouvellement.confirme, 'preuve autonome du renouvellement').toBe(ancre.confirme + 1);
            expect(accords).toEqual([
              { ...ancien, retireLe: horloge.toISOString(), causeFin: 'renouvellement' },
              nouveau,
            ]);
            const preuve = apresRenouvellement.entrees.at(-1)!;
            expect(preuve).toMatchObject({
              type: 'renouvellement-accord',
              compte: pseudonyme(cles, 'compte', ATHLETE, preuve.id),
              objet: pseudonyme(cles, 'renouvellement-accord', ancien.id, preuve.id),
              numero: apresRenouvellement.confirme,
            });
            expect((await service.brut()).revocations?.at(-1)).toMatchObject(preuve);
            await accorderConsentement(ATHLETE, TYPE, 'en', le(22, 16));
            expect(await consentementsDe(ATHLETE, renouveler)).toEqual(accords);
            expect(await temoin.toutLire()).toEqual(apresRenouvellement);

            expect(JSON.stringify(await exporterDonnees(ATHLETE, renouveler))).toContain(NOTE);
            expect((await bilansDe(ATHLETE, renouveler)).map((b) => b.date)).toEqual(['2026-12-21', '2026-12-22']);
            expect(await bilansPourCoach(COACH, ATHLETE, renouveler)).toEqual([]);
            expect((await postePourCoach(COACH, ATHLETE, renouveler))?.alertes).toEqual([]);
            expect((await filPour(COACH, ATHLETE, renouveler))?.messages).toEqual([]);
            expect(JSON.stringify(await exporterDonnees(COACH, renouveler))).not.toContain(ancienMessage!.texte);
            expect(await filPour(TIERS, ATHLETE, renouveler)).toBeNull();
            expect(await bilansPourCoach(TIERS, ATHLETE, renouveler)).toEqual([]);
            expect(JSON.stringify(await exporterDonnees(TIERS, renouveler))).not.toContain(NOTE);

            await enregistrerBilanDuJour(ATHLETE, { ...BILAN, sommeilMin: 420 }, le(23));
            expect(await bilansPourCoach(COACH, ATHLETE, le(23))).toEqual([
              { date: '2026-12-23', sommeilMin: 420, fatigue: null, qualiteSommeil: null, note: null },
            ]);
            horloge = date(24);
            expect(await retirerConsentement(ATHLETE, TYPE, le(24))).toBe(true);
            const retrait = await temoin.toutLire();
            expect(retrait.entrees.slice(0, -1)).toEqual(apresRenouvellement.entrees);
            const entree = retrait.entrees.at(-1)!;
            expect(entree.type).toBe(TYPE);
            expect(entree.objet).toBe(pseudonyme(cles, TYPE, nouveau!.id, entree.id));
            expect(retrait).toMatchObject({ confirme: entree.numero, illisibles: [] });
            expect(await stockage.controler()).toBeNull();
            expect(await bilansDe(ATHLETE, le(24))).toEqual([]);
            expect(await bilansPourCoach(COACH, ATHLETE, le(24))).toEqual([]);
            const consentementsSource = await consentementsDe(ATHLETE, le(24));
            expect(consentementsSource.find((c) => c.id === nouveau?.id)?.causeFin).toBe('retrait');

            const copie = await service.restaurer();
            expect(await copie.servir()).toEqual(FERMEE);
            const avantFermeture = await copie.brut();
            expect(avantFermeture.bilansRecuperation?.filter((b) => b.athleteId === ATHLETE)).toEqual(anciensBilans);
            const consentementsCopie = avantFermeture.consentements?.filter((c) => c.usagerId === ATHLETE) ?? [];
            expect(consentementsCopie).toContainEqual(ancien);
            expect(accordEnCours(consentementsCopie, TYPE)).toBeNull();
            const verdict = { complete: true, motifs: [], prouveJusquA: preuve.le, depuisLaCopie: [preuve] };
            expect(await retraitsProuvesPar(verdict, copie.stockage, cles)).toEqual(new Map());
            const effacerSante = await retraitsDepuis(stockage, copie.stockage);
            expect(effacerSante).toEqual(new Map());
            await copie.stockage.transaction((d) => appliquerOrpheline(d, cles, preuve, horloge));
            expect((await copie.brut()).consentements?.find((c) => c.id === ancien.id)).toMatchObject({
              causeFin: 'renouvellement',
              retireLe: horloge.toISOString(),
            });
            await fermerAcces(copie.stockage, { maintenant: horloge, effacerSante });
            expect(await copie.servir()).toEqual(FERMEE);
            const apresFermeture = await copie.brut();
            expect(apresFermeture.bilansRecuperation?.filter((b) => b.athleteId === ATHLETE)).toEqual(anciensBilans);
            expect(apresFermeture.consentements?.find((c) => c.id === ancien.id)?.retireLe).toBe(horloge.toISOString());
            expect(await bilansDe(ATHLETE, le(24))).toEqual([]);
            expect(await consentementsDe(ATHLETE, le(24))).toEqual(consentementsSource);
            expect(await temoin.toutLire()).toEqual(retrait);
          } finally {
            await service.fermer();
          }
        } finally {
          await rm(dossier, { recursive: true, force: true });
        }
      },
      120_000,
    );
  });
}
