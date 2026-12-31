/**
 * SEC-P0-A : vue d'ensemble du coach, sur le serveur construit. Une personne suivie, autre que celle ouverte, retire un
 * choix pendant la requête. Le retrait se place juste avant chacune des lectures de la page, l'une après l'autre : tous ses
 * instants y passent. Dans cette même réponse concurrente, le statut est 200, la donnée autorisée de l'autre personne reste
 * présente, et rien de ce qui vient d'être retiré n'y figure. Une lecture suivante le confirme encore.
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
import { SAISIE_MAIN } from '../partages/stockages';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { basePourHttp, demandeur, demarrer, type Langue, type Reponse } from './sec-p0a-serveur';

const TOTAL_OUVERTE = /12[,.]34/;
const TOTAL = /43[,.]21/;
const DEMANDES: readonly (readonly [Langue, boolean])[] = [
  ['fr', false],
  ['en', false],
  ['fr', true],
  ['en', true],
];

test('SEC-P0-A HTTP : un retrait placé avant chaque lecture de la vue d’ensemble ne laisse rien dans la réponse (FR/EN)', async ({}, testInfo) => {
  test.skip(testInfo.project.name !== 'chromium', 'Réponses HTTP, sans écran : une fois suffit.');
  test.setTimeout(300_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-http-concurrence-'));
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
    /** Une personne suivie : une sortie d'avant le suivi, lue seulement si elle est partagée, et une alerte ouverte. */
    const suivre = async (distanceM: number) => {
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
          titre: 'Sortie fictive',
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
      await stockage.transaction(async (d) => {
        const [accord] = await d.consentements.de(personne.id);
        await d.alertesSuivi.inserer({
          id: randomUUID(),
          athleteId: personne.id,
          code: 'fatigue-elevee',
          detail: 'Alerte fictive.',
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
    const ouverte = await suivre(12_340);
    serveur = await demarrer(donnees, {
      ...base.env,
      ESSAI_BARRIERE: barriere,
      NODE_OPTIONS: `--import ${pathToFileURL(resolve('tests/e2e/barriere.mjs')).href}`,
    });
    let numero = 0;
    const cible = `/mon-espace/coach?athlete=${ouverte.suivi}`;
    const demander = async (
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
    /** La ligne de cette personne dans le tableau, sans balises : pseudo, alertes, total. */
    const ligne = (corps: string, pseudo: string) =>
      (corps.match(/<tr>(?:(?!<\/tr>)[\s\S])*<\/tr>/g) ?? [])
        .find((rangee) => rangee.includes(pseudo))
        ?.replace(/<[^>]+>/g, '|')
        .replace(/\|+/g, '|') ?? '';
    /**
     * Alerte encore lisible pour cette personne. En HTML, la ligne du tableau porte le compte.
     * En RSC, le tableau n’est pas du HTML : le pseudo et « 1 » doivent encore se suivre dans la charge utile.
     */
    const alerteVisible = (corps: string, pseudo: string, rsc: boolean) => {
      if (!rsc) return ligne(corps, pseudo).startsWith(`|${pseudo}|1|`);
      const debut = corps.indexOf(pseudo);
      if (debut < 0) return false;
      const finCarte = corps.indexOf('carte-sortie', debut + pseudo.length);
      const fenetre = corps.slice(debut, finCarte < 0 ? debut + 600 : finCarte);
      return /(?:\d+ alertes? à examiner|\d+ alerts? to review)/.test(fenetre);
    };
    type Suivie = Awaited<ReturnType<typeof suivre>>;
    const RETRAITS: readonly {
      quoi: string;
      demandes: typeof DEMANDES;
      retirer: (p: Suivie) => Promise<unknown>;
      reste: (corps: string, p: Suivie, rsc: boolean) => boolean;
    }[] = [
      {
        quoi: 'partage du journal',
        demandes: DEMANDES,
        retirer: (p) => definirPartagesSuivi(p.id, p.suivi, [], opts()),
        reste: (corps) => TOTAL.test(corps),
      },
      {
        quoi: 'accord de récupération',
        demandes: DEMANDES,
        retirer: (p) => retirerConsentement(p.id, 'recuperation', opts()),
        reste: (corps, p, rsc) => alerteVisible(corps, p.pseudo, rsc),
      },
      {
        quoi: 'suivi',
        demandes: DEMANDES,
        retirer: (p) => terminerMonCoaching(p.id, p.suivi, opts()),
        reste: (corps, p) => TOTAL.test(corps) || corps.includes(p.pseudo),
      },
    ];
    for (const { quoi, demandes, retirer, reste } of RETRAITS) {
      for (const [langue, rsc] of demandes) {
        const cas = `${quoi}, ${langue}, ${rsc ? 'navigation' : 'page'}`;
        let personne = await suivre(43_210);
        // Sans retrait, tout est bien là : son absence, ensuite, veut dire quelque chose.
        const temoin = (await demander(langue, rsc)).reponse;
        expect(temoin.statut, cas).toBe(200);
        expect(temoin.corps, cas).toMatch(TOTAL_OUVERTE);
        expect(reste(temoin.corps, personne, rsc), cas).toBe(true);
        const oublis: number[] = [];
        let rang = 0;
        for (;;) {
          rang += 1;
          const { atteinte, reponse } = await demander(langue, rsc, rang, () => retirer(personne));
          if (!atteinte) break;
          // Même réponse concurrente : 200, A encore là, B déjà absent.
          expect(reponse.statut, cas).toBe(200);
          expect(reponse.corps, `${cas} : A présent dans la réponse concurrente`).toMatch(TOTAL_OUVERTE);
          expect(reste(reponse.corps, personne, rsc), `${cas} : B absent de la réponse concurrente`).toBe(false);
          if (reste(reponse.corps, personne, rsc)) oublis.push(rang);
          const apres = (await demander(langue, rsc)).reponse;
          expect(apres.statut, cas).toBe(200);
          expect(apres.corps, cas).toMatch(TOTAL_OUVERTE);
          expect(reste(apres.corps, personne, rsc), cas).toBe(false);
          await terminerMonCoaching(personne.id, personne.suivi, opts()).catch(() => undefined);
          personne = await suivre(43_210);
        }
        await terminerMonCoaching(personne.id, personne.suivi, opts());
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
