/**
 * SEC-P0-A : fiche détail du coach, sur le serveur construit. L'athlète suivi retire un choix pendant la requête.
 * Le retrait se place juste avant chacune des lectures de la page, l'une après l'autre. Dans cette même réponse
 * concurrente, un partage ou un accord retiré laisse HTTP 200, le suivi encore autorisé, et rien de ce qui vient
 * d'être retiré. Un suivi terminé rend 404, sans la donnée révoquée. Une lecture suivante le confirme encore.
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
import { definirPartagesSuivi, terminerMonCoaching } from '../../lib/serveur/coaching';
import { accorderConsentement, retirerConsentement } from '../../lib/serveur/consentements';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from '../../lib/serveur/sessions';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { basePourHttp, demandeur, demarrer, type Langue, type Reponse } from './sec-p0a-serveur';

const TEMPS_TEST = '1:02:03';
const ALERTE_FR = 'ALERTE-DETAIL-FICTIVE-SEC-P0-A';
const ALERTE_EN = 'High fatigue in the check-ins entered.';
const DEMANDES: readonly (readonly [Langue, boolean])[] = [
  ['fr', false],
  ['en', false],
  ['fr', true],
  ['en', true],
];

test('SEC-P0-A HTTP : un retrait placé avant chaque lecture de la fiche détail ne laisse rien dans la réponse (FR/EN)', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Réponses HTTP, sans écran : une fois suffit.');
  test.setTimeout(300_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-http-detail-'));
  const [donnees, barriere] = [join(dossier, 'donnees'), join(dossier, 'barriere')];
  await Promise.all([mkdir(donnees), mkdir(barriere)]);
  const base = await basePourHttp(donnees);
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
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
    const suivre = async () => {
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
        await d.labTests.inserer({
          id: randomUUID(),
          usagerId: personne.id,
          protocole: '10km',
          contexte: '',
          date: ajouterJoursIso(jour, -30),
          distanceM: 10_000,
          dureeS: 3723,
          valideHumain: false,
          saisiLe: `${ajouterJoursIso(jour, -30)}T17:00:00.000Z`,
          affectationId: null,
        });
      });
      await accorderConsentement(personne.id, 'recuperation', 'fr', { stockage, maintenant: new Date(debut) });
      await definirPartagesSuivi(personne.id, suivi, ['tests'], opts());
      await stockage.transaction(async (d) => {
        const [accord] = await d.consentements.de(personne.id);
        await d.alertesSuivi.inserer({
          id: randomUUID(),
          athleteId: personne.id,
          code: 'fatigue-elevee',
          detail: ALERTE_FR,
          statut: 'a_valider_coach',
          fenetreFin: jour,
          detecteeLe: debut,
          decideeLe: null,
          affectationId: suivi,
          consentementId: accord!.id,
        });
      });
      return { ...personne, suivi };
    };
    serveur = await demarrer(donnees, {
      ...base.env,
      ESSAI_BARRIERE: barriere,
      NODE_OPTIONS: `--import ${pathToFileURL(resolve('tests/e2e/barriere.mjs')).href}`,
    });
    let numero = 0;
    const demander = async (
      cible: string,
      langue: Langue,
      rsc: boolean,
      rang = 0,
      retrait: () => Promise<unknown> = async () => {},
    ) => {
      numero += 1;
      await writeFile(join(barriere, 'consigne'), `${numero} ${rang}`);
      let reponse: Reponse | undefined;
      const envoi = demandeur(serveur!.baseURL, langue)(cible, jeton, rsc).then((r) => (reponse = r));
      let atteinte = false;
      while (rang > 0 && !reponse && !atteinte) {
        atteinte = existsSync(join(barriere, `arret-${numero}`));
        if (!atteinte) await attendre(5);
      }
      if (atteinte) {
        await retrait();
        await writeFile(join(barriere, `reprise-${numero}`), '');
      }
      return { atteinte, reponse: await envoi };
    };
    const titre = (langue: Langue, pseudo: string) =>
      langue === 'en' ? `Coaching for ${pseudo}` : `Suivi de ${pseudo}`;
    const alerte = (langue: Langue) => (langue === 'en' ? ALERTE_EN : ALERTE_FR);
    /** En HTML, le test s’affiche « 1:02:03 ». En RSC, TestsLabCoach reçoit encore dureeS 3723. */
    const testVisible = (corps: string, rsc: boolean) =>
      rsc ? /dureeS\\?":3723/.test(corps) : corps.includes(TEMPS_TEST);
    type Suivie = Awaited<ReturnType<typeof suivre>>;
    const RETRAITS: readonly {
      quoi: string;
      statut: number;
      retirer: (p: Suivie) => Promise<unknown>;
      reste: (corps: string, langue: Langue, rsc: boolean) => boolean;
    }[] = [
      {
        quoi: 'partage des tests',
        statut: 200,
        retirer: (p) => definirPartagesSuivi(p.id, p.suivi, [], opts()),
        reste: (corps, _langue, rsc) => testVisible(corps, rsc),
      },
      {
        quoi: 'accord de récupération',
        statut: 200,
        retirer: (p) => retirerConsentement(p.id, 'recuperation', opts()),
        reste: (corps, langue) => corps.includes(alerte(langue)),
      },
      {
        quoi: 'suivi',
        statut: 404,
        retirer: (p) => terminerMonCoaching(p.id, p.suivi, opts()),
        reste: (corps, langue, rsc) => testVisible(corps, rsc) || corps.includes(alerte(langue)),
      },
    ];
    for (const { quoi, statut, retirer, reste } of RETRAITS) {
      for (const [langue, rsc] of DEMANDES) {
        const cas = `${quoi}, ${langue}, ${rsc ? 'navigation' : 'page'}`;
        let personne = await suivre();
        let cible = `/mon-espace/coach/athletes/${personne.suivi}`;
        const temoin = (await demander(cible, langue, rsc)).reponse;
        expect(temoin.statut, cas).toBe(200);
        expect(temoin.corps, cas).toContain(titre(langue, personne.pseudo));
        expect(testVisible(temoin.corps, rsc), cas).toBe(true);
        expect(temoin.corps, cas).toContain(alerte(langue));
        const oublis: number[] = [];
        let rang = 0;
        for (;;) {
          rang += 1;
          const { atteinte, reponse } = await demander(cible, langue, rsc, rang, () => retirer(personne));
          if (!atteinte) break;
          const refuse = (r: Reponse) =>
            statut === 200
              ? r.statut === 200
              : rsc
                ? r.statut === 200 && /NEXT_HTTP_ERROR_FALLBACK;404/.test(r.corps)
                : r.statut === 404;
          expect(refuse(reponse), cas).toBe(true);
          if (statut === 200) {
            expect(reponse.corps, `${cas} : suivi encore autorisé`).toContain(titre(langue, personne.pseudo));
          } else {
            expect(reponse.corps, `${cas} : suivi terminé`).not.toContain(titre(langue, personne.pseudo));
          }
          expect(reste(reponse.corps, langue, rsc), `${cas} : donnée retirée absente au rang ${rang}`).toBe(false);
          if (reste(reponse.corps, langue, rsc)) oublis.push(rang);
          const apres = (await demander(cible, langue, rsc)).reponse;
          expect(refuse(apres), cas).toBe(true);
          if (statut === 200) expect(apres.corps, cas).toContain(titre(langue, personne.pseudo));
          else expect(apres.corps, cas).not.toContain(titre(langue, personne.pseudo));
          expect(reste(apres.corps, langue, rsc), cas).toBe(false);
          await terminerMonCoaching(personne.id, personne.suivi, opts()).catch(() => undefined);
          personne = await suivre();
          cible = `/mon-espace/coach/athletes/${personne.suivi}`;
        }
        await terminerMonCoaching(personne.id, personne.suivi, opts()).catch(() => undefined);
        expect(rang, `${cas} : lectures arrêtées`).toBeGreaterThan(8);
        expect.soft(oublis, `${cas} : retrait oublié avant la lecture nº`).toEqual([]);
      }
    }
  } finally {
    await serveur?.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
