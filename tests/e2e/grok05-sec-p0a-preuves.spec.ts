/**
 * GROK-05 : preuves SEC-P0-A sur fichiers de test propres à cette mission.
 * Le repère RSC est une distance propre à chaque athlète, pas une alerte générique.
 * Lectures répétées, retrait de rôle, empreinte qui change sans arrêt : refus ou redirection, sans fuite, avec latence.
 */
import { randomUUID } from 'node:crypto';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { setTimeout as attendre } from 'node:timers/promises';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { ajouterJoursIso, dateDuJour } from '../../lib/domain/validation';
import { definirPartagesSuivi } from '../../lib/serveur/coaching';
import { accorderConsentement } from '../../lib/serveur/consentements';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from '../../lib/serveur/sessions';
import { SAISIE_MAIN } from '../partages/stockages';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { basePourHttp, demandeur, demarrer, type Langue, type Reponse } from './sec-p0a-serveur';

const MARQUE_A = /12[,.]34/;
const MARQUE_B = /43[,.]21/;

test('GROK-05 : repères RSC propres à chaque athlète, lectures répétées, rôle retiré, empreinte instable', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Réponses HTTP, sans écran : une fois suffit.');
  test.setTimeout(180_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-grok05-preuves-'));
  const [donnees, barriere] = [join(dossier, 'donnees'), join(dossier, 'barriere')];
  await Promise.all([mkdir(donnees), mkdir(barriere)]);
  const base = await basePourHttp(donnees);
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  const latences: string[] = [];
  try {
    const { stockage } = base;
    const opts = () => ({ stockage, maintenant: new Date() });
    const maintenant = new Date();
    const jour = dateDuJour(maintenant);
    const debut = `${ajouterJoursIso(jour, -4)}T12:00:00.000Z`;
    const compte = (role: string) => ({
      ...usagerDeTest(randomUUID(), `test-${role}-${randomUUID().slice(0, 6)}`, debut),
      politiqueVersion: POLITIQUE_VERSION,
    });
    const coach = compte('coach');
    const jeton = nouveauJeton();
    await insererUsagers(stockage, coach);
    await stockage.transaction(async (d) => {
      await d.coachs.inserer({ usagerId: coach.id, accordeLe: debut, accordeParId: coach.id });
      await d.sessions.inserer({
        usagerId: coach.id,
        empreinte: empreinteJeton(jeton),
        creeLe: maintenant.toISOString(),
        expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
      });
    });
    const suivre = async (distanceM: number, marque: string) => {
      const personne = compte('suivie');
      const suivi = randomUUID();
      await insererUsagers(stockage, personne);
      await stockage.transaction(async (d) => {
        await d.affectations.inserer({
          id: suivi,
          coachId: coach.id,
          athleteId: personne.id,
          statut: 'active',
          proposeeLe: debut,
          proposeeParId: coach.id,
          repondueLe: debut,
          termineeLe: null,
        });
        await d.sorties.inserer({
          ...SAISIE_MAIN,
          id: randomUUID(),
          auteurId: personne.id,
          date: ajouterJoursIso(jour, -5),
          type: 'facile',
          titre: marque,
          origine: 'saisie',
          distanceM,
          dureeS: Math.round(distanceM * 0.36),
          deniveleM: null,
          notes: '',
          ressenti: '',
          rpe: null,
          fcMoyenne: null,
          fcMax: null,
          partage: 'prive',
          partageLe: null,
          bravos: [],
          commentaires: [],
          masquee: false,
          creeLe: debut,
          modifieLe: debut,
        });
      });
      await accorderConsentement(personne.id, 'recuperation', 'fr', { stockage, maintenant: new Date(debut) });
      await definirPartagesSuivi(personne.id, suivi, ['journal'], opts());
      return { ...personne, suivi };
    };
    const a = await suivre(12_340, 'Sortie fictive A');
    const b = await suivre(43_210, 'Sortie fictive B');
    serveur = await demarrer(donnees, base.env);
    const cible = `/mon-espace/coach?athlete=${a.suivi}`;
    const demander = async (langue: Langue, rsc: boolean) => {
      const debutMs = Date.now();
      const reponse = await demandeur(serveur!.baseURL, langue)(cible, jeton, rsc);
      return { reponse, ms: Date.now() - debutMs };
    };
    const sansFuite = (corps: string) => {
      expect(corps).not.toMatch(MARQUE_A);
      expect(corps).not.toMatch(MARQUE_B);
      expect(corps).not.toContain(a.pseudo);
      expect(corps).not.toContain(b.pseudo);
    };

    for (const [langue, rsc] of [
      ['fr', false],
      ['en', false],
      ['fr', true],
      ['en', true],
    ] as const) {
      const cas = `${langue} ${rsc ? 'rsc' : 'html'}`;
      const { reponse, ms } = await demander(langue, rsc);
      latences.push(`lecture ${cas} ${ms} ms`);
      expect(reponse.statut, cas).toBe(200);
      expect(reponse.corps, cas).toMatch(MARQUE_A);
      expect(reponse.corps, cas).toMatch(MARQUE_B);
      expect(MARQUE_A.source).not.toBe(MARQUE_B.source);
      if (rsc) {
        // L'alerte générique ne distingue pas A de B. Le tableau porte la distance propre à chacun.
        const tableau = reponse.corps.slice(reponse.corps.indexOf('ensemble-titre'));
        expect(tableau, cas).not.toBe('');
        const ligne = (pseudo: string) => {
          const debut = tableau.indexOf(pseudo);
          expect(debut, `${cas} ${pseudo}`).toBeGreaterThanOrEqual(0);
          const suivant = tableau.indexOf('test-suivie-', debut + pseudo.length);
          return tableau.slice(debut, suivant < 0 ? debut + 280 : suivant);
        };
        const ligneA = ligne(a.pseudo);
        const ligneB = ligne(b.pseudo);
        expect(ligneA, cas).toMatch(MARQUE_A);
        expect(ligneA, cas).not.toMatch(MARQUE_B);
        expect(ligneB, cas).toMatch(MARQUE_B);
        expect(ligneB, cas).not.toMatch(MARQUE_A);
      }
      expect(ms, cas).toBeLessThan(15_000);
    }

    for (let lecture = 1; lecture <= 3; lecture++) {
      const { reponse, ms } = await demander('fr', true);
      latences.push(`relecture ${lecture} ${ms} ms`);
      expect(reponse.statut).toBe(200);
      expect(reponse.corps).toMatch(MARQUE_A);
      expect(reponse.corps).toMatch(MARQUE_B);
      expect(ms).toBeLessThan(15_000);
    }

    await definirPartagesSuivi(b.id, b.suivi, [], opts());
    const apresJournal = await demander('fr', true);
    latences.push(`journal B retiré ${apresJournal.ms} ms`);
    expect(apresJournal.reponse.statut).toBe(200);
    expect(apresJournal.reponse.corps).toMatch(MARQUE_A);
    expect(apresJournal.reponse.corps).not.toMatch(MARQUE_B);
    await definirPartagesSuivi(b.id, b.suivi, ['journal'], opts());

    await serveur.fermer();
    serveur = await demarrer(donnees, {
      ...base.env,
      ESSAI_BARRIERE: barriere,
      NODE_OPTIONS: `--import ${pathToFileURL(resolve('tests/e2e/grok05-barriere-instable.mjs')).href}`,
    });

    const pendantInstable = async (chemin: string, bascule: () => Promise<void>) => {
      await writeFile(join(barriere, 'actif'), '');
      const debutMs = Date.now();
      let reponse: Reponse | undefined;
      const envoi = demandeur(serveur!.baseURL, 'fr')(chemin, jeton, false).then((r) => (reponse = r));
      let n = 0;
      const limite = Date.now() + 25_000;
      while (!reponse && Date.now() < limite) {
        const suivant = n + 1;
        if (existsSync(join(barriere, `pause-${suivant}`))) {
          n = suivant;
          await bascule();
          await writeFile(join(barriere, `go-${n}`), '');
        } else await attendre(5);
      }
      const fin = await envoi;
      return { reponse: fin, ms: Date.now() - debutMs, pauses: n };
    };

    let journalOuvert = true;
    const instable = await pendantInstable(cible, async () => {
      journalOuvert = !journalOuvert;
      await definirPartagesSuivi(b.id, b.suivi, journalOuvert ? ['journal'] : [], opts());
    });
    latences.push(`empreinte instable vue ${instable.ms} ms, ${instable.pauses} pauses`);
    expect(instable.pauses).toBeGreaterThan(3);
    expect([303, 307, 308, 404]).toContain(instable.reponse.statut);
    expect(instable.reponse.corps).not.toMatch(MARQUE_A);
    expect(instable.reponse.corps).not.toMatch(MARQUE_B);
    expect(instable.ms).toBeLessThan(30_000);

    await writeFile(join(barriere, 'actif'), '');
    journalOuvert = true;
    await definirPartagesSuivi(b.id, b.suivi, ['journal'], opts());
    const detail = await pendantInstable(`/mon-espace/coach/athletes/${b.suivi}`, async () => {
      journalOuvert = !journalOuvert;
      await definirPartagesSuivi(b.id, b.suivi, journalOuvert ? ['journal'] : [], opts());
    });
    latences.push(
      `empreinte instable détail ${detail.ms} ms, statut ${detail.reponse.statut}, ${detail.pauses} pauses`,
    );
    expect([303, 307, 308, 404]).toContain(detail.reponse.statut);
    expect(detail.reponse.corps).not.toMatch(MARQUE_B);
    expect(detail.ms).toBeLessThan(30_000);

    await rm(join(barriere, 'actif'), { force: true });
    await stockage.transaction(async (d) => {
      await d.coachs.supprimer(coach.id);
    });
    const role = await demander('fr', false);
    latences.push(`rôle retiré ${role.ms} ms, statut ${role.reponse.statut}`);
    expect(role.reponse.statut).toBe(404);
    sansFuite(role.reponse.corps);
    expect(role.ms).toBeLessThan(15_000);

    await testInfo.attach('latences-grok05', { body: latences.join('\n'), contentType: 'text/plain' });
    console.log(latences.join('\n'));
  } finally {
    await serveur?.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
