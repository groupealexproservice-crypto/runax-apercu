/**
 * SEC-P0-A : vue d'ensemble du coach, sur le serveur construit. Une personne suivie, autre que celle ouverte, retire un
 * choix pendant la requête. Le retrait se place juste avant chacune des lectures de la page, l'une après l'autre : tous ses
 * instants y passent. La réponse ne contient alors rien de ce qui vient d'être retiré, et l'autre personne ne change pas.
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
  test.setTimeout(180_000);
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
    type Suivie = Awaited<ReturnType<typeof suivre>>;
    const RETRAITS: readonly {
      quoi: string;
      demandes: typeof DEMANDES;
      retirer: (p: Suivie) => Promise<unknown>;
      reste: (corps: string, p: Suivie) => boolean;
    }[] = [
      {
        quoi: 'partage du journal',
        demandes: DEMANDES,
        retirer: (p) => definirPartagesSuivi(p.id, p.suivi, [], opts()),
        reste: (corps) => TOTAL.test(corps),
      },
      {
        quoi: 'accord de récupération',
        demandes: DEMANDES.filter(([, rsc]) => !rsc),
        retirer: (p) => retirerConsentement(p.id, 'recuperation', opts()),
        reste: (corps, p) => ligne(corps, p.pseudo).startsWith(`|${p.pseudo}|1|`),
      },
      {
        quoi: 'suivi',
        demandes: DEMANDES.filter(([langue, rsc]) => rsc === (langue === 'en')),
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
        expect(reste(temoin.corps, personne), cas).toBe(true);
        const oublis: number[] = [];
        let rang = 0;
        for (;;) {
          rang += 1;
          const { atteinte, reponse } = await demander(langue, rsc, rang, () => retirer(personne));
          if (!atteinte) break;
          if (reste(reponse.corps, personne)) oublis.push(rang);
          // Un retrait pendant la requête fait relire la page (307 vers /mon-espace/coach). La réponse suivie doit
          // encore montrer A, et plus rien de B : l'absence de B ne se prouve pas sur une lecture ultérieure seulement.
          const lecteurHttp = demandeur(serveur!.baseURL, langue);
          const redirige = reponse.statut === 307 || reponse.corps.includes('NEXT_REDIRECT');
          let suivie = redirige ? await lecteurHttp('/mon-espace/coach', jeton, false) : reponse;
          if (suivie.statut === 307 || suivie.corps.includes('NEXT_REDIRECT')) {
            suivie = await lecteurHttp('/mon-espace/coach', jeton, false);
          }
          expect(suivie.statut, `${cas} → ${reponse.statut} ${reponse.vers}`).toBe(200);
          expect(suivie.corps, cas).toMatch(TOTAL_OUVERTE);
          expect(reste(suivie.corps, personne), cas).toBe(false);
          const apres = (await demander(langue, rsc)).reponse;
          expect(apres.corps, cas).toMatch(TOTAL_OUVERTE);
          expect(reste(apres.corps, personne), cas).toBe(false);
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
