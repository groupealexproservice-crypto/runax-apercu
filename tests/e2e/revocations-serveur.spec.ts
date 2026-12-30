/**
 * SEC-P0-B : l'ancre des réglages expire pendant que le vrai serveur construit tourne. Il sert toujours et note les retraits ;
 * la commande de chaque heure prévient, puis refuse ; son redémarrage est refusé, puis accepté avec la dernière ligne d'ancre
 * qu'il a écrite. Base jetable, compte fictif, limite livrée (26 heures) : seule l'horloge des processus d'essai avance.
 */
import { execFile } from 'node:child_process';
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { expect, test } from '@playwright/test';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { accorderConsentement } from '../../lib/serveur/consentements';
import { ligneAncre, lireAncres } from '../../lib/serveur/revocations/ancres';
import { deriverCles } from '../../lib/serveur/revocations/journal';
import { creerStockageJournalise } from '../../lib/serveur/revocations/stockage';
import { creerTemoinDossier } from '../../lib/serveur/revocations/temoin';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { usagerDeTest } from '../partages/stockages';
import { basePourHttp, demarrer } from './sec-p0a-serveur';

const MINUTE = 60_000;
const COMPTE = 'fictif-ancre-serveur';
const CLE = Buffer.alloc(32, 7);
const cles = deriverCles(CLE);

test('SEC-P0-B : l’ancre expire pendant que le serveur tourne ; il sert, prévient, et ne redémarre qu’avec une ancre à jour', async ({
  browser,
}, info) => {
  test.skip(info.project.name === 'mobile', 'Rien ici ne dépend de l’écran ni de la langue : une fois suffit.');
  test.setTimeout(90_000);
  const racine = await mkdtemp(join(tmpdir(), 'runax-ancre-serveur-'));
  const [donnees, temoin, horloge] = ['donnees', 'temoin', 'horloge'].map((nom) => join(racine, nom)) as [
    string,
    string,
    string,
  ];
  await Promise.all([mkdir(donnees), mkdir(temoin), writeFile(horloge, '0')]);
  const avancer = (minutes: number) => writeFile(horloge, String(minutes * MINUTE));
  const base = await basePourHttp(donnees);
  const aFermer: (() => Promise<unknown>)[] = [base.fermer];
  try {
    const lignes: string[] = [];
    const journal = { info: (ligne: string) => void lignes.push(ligne), error: () => undefined };
    const service = creerStockageJournalise(base.stockage, {
      cles,
      temoin: creerTemoinDossier(temoin, cles),
      journal,
    });
    const jeton = nouveauJeton();
    const maintenant = new Date();
    await service.transaction(async (d) => {
      await d.usagers.inserer({ ...usagerDeTest(COMPTE), politiqueVersion: POLITIQUE_VERSION });
      await d.sessions.inserer({
        empreinte: empreinteJeton(jeton),
        usagerId: COMPTE,
        creeLe: maintenant.toISOString(),
        expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
      });
    });
    await accorderConsentement(COMPTE, 'recuperation', 'fr', { stockage: service, maintenant });
    await service.battre();
    const [premiere] = lireAncres(lignes.join('\n')).ancres;
    const accords = async () =>
      (await base.stockage.lire((d) => d.consentements.de(COMPTE))).filter((c) => c.retireLe === null).length;

    const reglages = (ancre: string): Record<string, string> => ({
      ...base.env,
      RUNAX_DATA_DIR: donnees,
      RUNAX_REVOCATIONS_CLE: CLE.toString('base64'),
      RUNAX_REVOCATIONS_DOSSIER: temoin,
      RUNAX_REVOCATIONS_ANCRE: ancre,
      RUNAX_TACHES_INTERVALLE_S: '1',
      NODE_OPTIONS: `--import ${pathToFileURL(resolve('tests/e2e/horloge.mjs')).href}`,
      ESSAI_HORLOGE: horloge,
    });
    /** La commande de chaque heure, avec les réglages que le prochain démarrage lira. */
    const chaqueHeure = (ancre: string) =>
      new Promise<{ code: number; texte: string }>((rendre) => {
        execFile(
          process.execPath,
          ['--import', './scripts/chargeur-ts.mjs', 'scripts/revocations.ts', 'etat', '--alerter'],
          { env: { ...process.env, ...reglages(ancre) } },
          (erreur, stdout, stderr) => rendre({ code: Number(erreur?.code ?? 0), texte: stdout + stderr }),
        );
      });
    const lancer = async (ancre: string) => {
      const serveur = await demarrer(donnees, reglages(ancre));
      aFermer.unshift(serveur.fermer);
      return serveur;
    };

    const ancre = ligneAncre(premiere!);
    const serveur = await lancer(ancre);
    const sante = async (baseURL: string) => (await fetch(`${baseURL}/api/sante`)).status;
    expect(await sante(serveur.baseURL)).toBe(200);
    expect(await chaqueHeure(ancre)).toMatchObject({ code: 0, texte: expect.not.stringContaining('Avertissement') });

    // Vingt-cinq heures et demie plus tard : rien n'a été reporté. Le courriel est dû, et son envoi impossible se voit.
    await avancer(25.5 * 60);
    expect(await chaqueHeure(ancre)).toMatchObject({
      code: 1,
      texte: expect.stringContaining('Avertissement non envoyé : RUNAX_SAUVEGARDE_ALERTE_COURRIEL est absente.'),
    });
    await expect.poll(() => lireAncres(serveur.sorties()).ancres.length, { timeout: 15_000 }).toBeGreaterThan(0);

    // L'ancre a expiré. Le serveur sert toujours ; une personne retire son accord, et la preuve part au témoin.
    await avancer(26 * 60 + 5);
    expect(await chaqueHeure(ancre)).toMatchObject({
      code: 1,
      texte: expect.stringContaining('Refus : ancre périmée'),
    });
    expect(await sante(serveur.baseURL)).toBe(200);
    const avant = (await creerTemoinDossier(temoin, cles).toutLire()).entrees.length;
    const contexte = await browser.newContext({ ...info.project.use, baseURL: serveur.baseURL });
    aFermer.unshift(() => contexte.close());
    await contexte.addCookies([{ name: NOM_COOKIE, value: jeton, url: serveur.baseURL, httpOnly: true }]);
    const page = await contexte.newPage();
    expect(await accords()).toBe(1);
    await page.goto('/mon-espace/confidentialite');
    await page.getByRole('button', { name: 'Retirer l’accord des bilans' }).click();
    await expect.poll(accords, { timeout: 15_000 }).toBe(0);
    const { entrees } = await creerTemoinDossier(temoin, cles).toutLire();
    expect(entrees.slice(avant).map((e) => e.type)).toContain('recuperation');

    const derniere = lireAncres(serveur.sorties()).ancres.at(-1)!;
    await serveur.fermer();
    await expect(lancer(ancre)).rejects.toThrow(
      `Journal des révocations refusé : ancre périmée : les retraits faits après ${premiere!.le} sont inconnus.`,
    );
    const relance = await lancer(ligneAncre(derniere));
    expect(await sante(relance.baseURL)).toBe(200);
    expect(await accords()).toBe(0);
    expect(await chaqueHeure(ligneAncre(derniere))).toMatchObject({
      code: 0,
      texte: expect.stringContaining('La base et son témoin concordent.'),
    });
  } finally {
    for (const fermer of aFermer) await fermer();
    await rm(racine, { recursive: true, force: true });
  }
});
