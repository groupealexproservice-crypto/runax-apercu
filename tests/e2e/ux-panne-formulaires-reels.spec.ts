/**
 * UX : inscription, accord retiré, message au coach, déconnexion et connexion, stockage réellement coupé pendant l'envoi, en
 * français et en anglais. Un seul compte par langue sert à tout le parcours. Les autres actions sont jouées sans navigateur
 * (tests/unit/ux-panne-toutes-actions.test.ts).
 */
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type BrowserContext, type Locator, type Request } from '@playwright/test';
import { getT } from '../../lib/i18n/messages';
import { textesConfidentialite } from '../../lib/i18n/textes/confidentialite';
import { textesPannes } from '../../lib/i18n/textes/pannes';
import { accorderConsentement } from '../../lib/serveur/consentements';
import { empreinteJeton, NOM_COOKIE } from '../../lib/serveur/sessions';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { refuserTemoins, verifierAccessibilite } from './controles';
import { basePourPanne, demarrer, type BaseEssai } from './ux-panne-outils';

test('UX panne réelle : cinq formulaires gardent la saisie et disent vrai, puis reprennent sans doublon, FR/EN', async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-panne-e2e-'));
  let ouverte: BaseEssai | undefined;
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  const contextes: BrowserContext[] = [];
  try {
    const base = await basePourPanne(dossier);
    ouverte = base;
    serveur = await demarrer(dossier, base.env);
    const { stockage } = base;
    const instant = new Date().toISOString();
    const coach = usagerDeTest(randomUUID(), `test-coach-${randomBytes(4).toString('hex')}`, instant);
    await insererUsagers(stockage, coach);

    for (const langue of ['fr', 'en'] as const) {
      const t = getT(langue);
      const pannes = textesPannes[langue];
      const accords = textesConfidentialite[langue].accordSante;
      const prefixe = langue === 'en' ? '/en' : '';
      const contexte = await browser.newContext({
        ...testInfo.project.use,
        baseURL: serveur.baseURL,
        timezoneId: 'America/Montreal',
      });
      contextes.push(contexte);
      const page = await contexte.newPage();
      page.setDefaultTimeout(15_000);
      const bouton = (formulaire: Locator) => formulaire.locator('button[type="submit"]');
      /** Envoie une fois pendant la panne et attend la réponse dans le formulaire : aucun second envoi ne part seul. */
      const envoyerSousPanne = async (formulaire: Locator, reponse: string) => {
        let envois = 0;
        const compter = (requete: Request) => {
          if (requete.method() === 'POST' && requete.headers()['next-action']) envois++;
        };
        page.on('request', compter);
        try {
          await bouton(formulaire).click();
          const alerte = formulaire.getByRole('alert').filter({ hasText: reponse });
          await expect(alerte).toBeVisible();
          // Le bouton est parfois loin sous la réponse : elle vient à l'écran sans qu'on la cherche.
          await expect(alerte).toBeInViewport({ ratio: 0.9 });
          expect(envois).toBe(1);
        } finally {
          page.off('request', compter);
        }
      };
      /** Stockage coupé avant l'envoi : rien n'a pu être écrit. */
      const pendantLaPanne = async (geste: () => Promise<void>) => {
        await base.interrompre();
        try {
          await geste();
        } finally {
          await base.reprendre();
        }
      };
      const session = async () => (await contexte.cookies()).find((temoin) => temoin.name === NOM_COOKIE)?.value;

      // Inscription : tout reste, sauf le mot de passe ; aucun compte n'existe.
      const pseudo = `test-panne-${randomBytes(4).toString('hex')}`;
      const motDePasse = randomBytes(18).toString('base64url');
      const saisie = { pseudo, courriel: `${pseudo}@example.test`, naissance: '1990-05-20' };
      await page.goto(`${prefixe}/compte/inscription`);
      await expect(page.locator('html')).toHaveAttribute('lang', langue === 'en' ? 'en-CA' : 'fr-CA');
      await refuserTemoins(page, langue === 'en' ? 'Reject all' : 'Tout refuser');
      const inscription = page.locator('form').filter({ has: page.locator('[name="politique"]') });
      for (const [nom, valeur] of Object.entries(saisie)) await inscription.locator(`[name="${nom}"]`).fill(valeur);
      await inscription.locator('[name="pays"]').selectOption('CA-QC');
      await inscription.locator('[name="politique"]').check();
      await inscription.locator('[name="motDePasse"]').fill(motDePasse);
      await pendantLaPanne(() => envoyerSousPanne(inscription, pannes.avant.motDePasse));
      for (const [nom, valeur] of Object.entries({ ...saisie, pays: 'CA-QC', motDePasse: '' })) {
        await expect(inscription.locator(`[name="${nom}"]`)).toHaveValue(valeur);
      }
      await expect(inscription.locator('[name="politique"]')).toBeChecked();
      expect(await stockage.lire((d) => d.usagers.parCourriel(saisie.courriel))).toBeNull();
      await inscription.locator('[name="motDePasse"]').fill(motDePasse);
      await bouton(inscription).click();
      await expect(page).toHaveURL(new RegExp(`${prefixe}/mon-espace$`));
      const membre = await stockage.lire((d) => d.usagers.parCourriel(saisie.courriel));
      if (!membre) throw new Error('Le second envoi doit créer le compte.');

      // Accord de santé retiré : jamais présenté comme retiré tant que ce n'est pas certain.
      await accorderConsentement(membre.id, 'sante', langue, { stockage });
      const enVigueur = async () =>
        (await stockage.lire((d) => d.consentements.de(membre.id))).filter((accord) => accord.retireLe === null).length;
      await page.goto(`${prefixe}/mon-espace/confidentialite`);
      const retrait = page.locator('form').filter({ has: page.getByRole('button', { name: accords.retirer }) });
      await pendantLaPanne(() => envoyerSousPanne(retrait, pannes.avant.geste));
      expect(await enVigueur()).toBe(1);
      if (base.couperApresEnregistrement) {
        // Retiré dans la base, mais le serveur n'a pas reçu la confirmation : il le dit encore en vigueur.
        const coupee = base.couperApresEnregistrement('UPDATE consentements');
        await envoyerSousPanne(retrait, pannes.incertain.retraitAccord);
        await coupee;
        await base.reprendre();
      } else {
        await bouton(retrait).click();
        await expect(page.getByRole('status').filter({ hasText: t('consents.health.withdrawn') })).toBeVisible();
      }
      expect(await enVigueur()).toBe(0);

      // Message au coach : le texte reste écrit, et n'arrive qu'une fois.
      await stockage.transaction((d) =>
        d.affectations.inserer({
          id: randomUUID(),
          coachId: coach.id,
          athleteId: membre.id,
          statut: 'active',
          proposeeParId: coach.id,
          proposeeLe: instant,
          repondueLe: instant,
          termineeLe: null,
        }),
      );
      const texte = `Message fictif ${langue} ${pseudo}`;
      const recus = async () =>
        (await stockage.lire((d) => d.messagesCoach.duFil(membre.id, coach.id))).map((message) => message.texte);
      await page.goto(`${prefixe}/mon-espace/messages/${coach.id}`);
      const message = page.locator('form').filter({ has: page.locator('textarea[name="texte"]') });
      const zone = message.locator('[name="texte"]');
      await zone.fill(texte);
      await pendantLaPanne(() => envoyerSousPanne(message, pannes.avant.saisie));
      await expect(zone).toHaveValue(texte);
      expect(await recus()).toEqual([]);
      if (base.couperApresEnregistrement) {
        // Enregistré sans confirmation : la page dit de vérifier avant de recommencer, et la vérification le montre.
        const coupee = base.couperApresEnregistrement(texte);
        await envoyerSousPanne(message, pannes.incertain.message);
        await expect(zone).toHaveValue(texte);
        await coupee;
        await base.reprendre();
        await page.reload();
      } else {
        await bouton(message).click();
        await expect(zone).toHaveValue('');
      }
      await expect(page.locator('.liste-sorties').getByText(texte)).toBeVisible();
      expect(await recus()).toEqual([texte]);

      // Téléchargements : une page qui se lit, dans sa langue, jamais une erreur brute ni un fichier à moitié fait.
      const onglet = await contexte.newPage();
      const adresses = ['/mon-espace/export', `/mon-espace/export/lisible?lang=${langue}`];
      await pendantLaPanne(async () => {
        for (const adresse of [...adresses, `${prefixe}/mon-espace/carriere/document`]) {
          const reponse = await onglet.goto(adresse);
          expect(reponse?.status(), adresse).toBe(503);
          await expect(onglet.getByRole('heading', { name: pannes.telechargement.titre })).toBeVisible();
          await expect(onglet.getByText(pannes.telechargement.texte)).toBeVisible();
          // Page seule, sans les styles du site : elle suit le thème de l'appareil.
          for (const colorScheme of ['light', 'dark'] as const) {
            await onglet.emulateMedia({ colorScheme });
            expect((await new AxeBuilder({ page: onglet }).analyze()).violations).toEqual([]);
          }
        }
      });
      for (const adresse of adresses) expect((await onglet.request.get(adresse)).status(), adresse).toBe(200);
      await onglet.close();

      // Déconnexion : faite sur l'appareil même sans stockage, et la page dit ce qui reste incertain.
      const jeton = await session();
      if (!jeton) throw new Error('La personne doit être connectée.');
      const connexion = page.locator('form').filter({ has: page.locator('[name="motDePasse"]') });
      await pendantLaPanne(async () => {
        if (testInfo.project.name === 'mobile') await page.getByRole('button', { name: t('a11y.openMenu') }).click();
        await page.getByRole('button', { name: t('nav.signOut') }).click();
        await expect(page).toHaveURL(new RegExp(`${prefixe}/compte/connexion\\?deconnexion=incertaine$`));
        // Sur téléphone, le menu s'est refermé : la page qui suit se lit.
        await expect(page.getByRole('dialog')).toHaveCount(0);
        await expect(page.getByRole('status').filter({ hasText: pannes.deconnexion })).toBeVisible();
        expect(await session()).toBeUndefined();

        // Connexion, pendant la même panne : l'adresse reste, le mot de passe non.
        await connexion.locator('[name="courriel"]').fill(saisie.courriel);
        await connexion.locator('[name="motDePasse"]').fill(motDePasse);
        await envoyerSousPanne(connexion, pannes.avant.connexion);
      });
      await expect(connexion.locator('[name="courriel"]')).toHaveValue(saisie.courriel);
      await expect(connexion.locator('[name="motDePasse"]')).toHaveValue('');
      expect(await session()).toBeUndefined();
      expect(await stockage.lire((d) => d.sessions.parEmpreinte(empreinteJeton(jeton)))).not.toBeNull();
      if (langue === 'fr') await verifierAccessibilite(page);
      await connexion.locator('[name="motDePasse"]').fill(motDePasse);
      await bouton(connexion).click();
      await expect(page).toHaveURL(new RegExp(`${prefixe}/mon-espace$`));
      await contexte.close();
      contextes.pop();
    }
  } finally {
    try {
      try {
        for (const contexte of contextes) await contexte.close();
      } finally {
        await serveur?.fermer();
      }
    } finally {
      try {
        await ouverte?.fermer();
      } finally {
        await rm(dossier, { recursive: true, force: true });
      }
    }
  }
});
