/** UX : vrai formulaire sur serveur jetable ; panne contrôlée du seul stockage dédié. */
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type BrowserContext, type Request, type Response } from '@playwright/test';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { dateDuJour } from '../../lib/domain/validation';
import { getT } from '../../lib/i18n/messages';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { refuserTemoins } from './controles';
import { basePourPanne, demarrer, type BaseEssai } from './ux-panne-outils';

test('UX panne réelle : le journal garde ses champs avant enregistrement et accepte un seul nouvel envoi, FR/EN', async ({
  browser,
}, testInfo) => {
  test.setTimeout(120_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-panne-e2e-'));
  let base: BaseEssai | undefined;
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  const contextes: BrowserContext[] = [];
  try {
    base = await basePourPanne(dossier);
    serveur = await demarrer(dossier, base.env);
    const { stockage } = base;
    for (const langue of ['fr', 'en'] as const) {
      const id = randomUUID();
      const date = dateDuJour(new Date());
      const titre = `Sortie fictive panne ${langue}`;
      const instant = new Date();
      const membre = {
        ...usagerDeTest(id, `test-panne-${randomBytes(4).toString('hex')}`, instant.toISOString()),
        politiqueVersion: POLITIQUE_VERSION,
      };
      await insererUsagers(stockage, membre);
      const jeton = nouveauJeton();
      await stockage.transaction((d) =>
        d.sessions.inserer({
          usagerId: id,
          empreinte: empreinteJeton(jeton),
          creeLe: instant.toISOString(),
          expireLe: new Date(instant.getTime() + DUREE_SESSION_MS).toISOString(),
        }),
      );
      const contexte = await browser.newContext({
        ...testInfo.project.use,
        baseURL: serveur.baseURL,
        timezoneId: 'America/Montreal',
      });
      contextes.push(contexte);
      await contexte.addCookies([
        { name: NOM_COOKIE, value: jeton, url: serveur.baseURL, httpOnly: true, sameSite: 'Lax' },
      ]);
      const page = await contexte.newPage();
      await page.goto((langue === 'en' ? '/en' : '') + '/mon-espace/sorties/nouvelle');
      await expect(page.locator('html')).toHaveAttribute('lang', langue === 'en' ? 'en-CA' : 'fr-CA');
      await refuserTemoins(page, langue === 'en' ? 'Reject all' : 'Tout refuser');
      const cible = page.locator('form').filter({ has: page.locator('input[name="distance"]') });
      const champs = {
        date,
        titre,
        distance: langue === 'fr' ? '2,5' : '2.5',
        duree: '12:30',
      };
      for (const [nom, valeur] of Object.entries(champs)) await cible.locator(`[name="${nom}"]`).fill(valeur);
      const bouton = cible.locator('button[type="submit"]');
      await expect(bouton).toBeEnabled();
      let soumissions = 0;
      // Diagnostic borné : ni URL, ni en-têtes, ni données de formulaire, ni corps, ni texte d'erreur.
      // Les événements observent le POST existant sans l'intercepter ou attendre une réponse supplémentaire.
      const posts = new Map<Request, { debut: number; statut?: number; finMs?: number; echec?: true }>();
      page.on('request', (requete) => {
        if (requete.method() === 'POST' && new URL(requete.url()).pathname.endsWith('/mon-espace/sorties/nouvelle')) {
          soumissions++;
        }
      });
      const observerPost = (requete: Request) => {
        if (
          posts.size < 5 &&
          requete.method() === 'POST' &&
          new URL(requete.url()).pathname.endsWith('/mon-espace/sorties/nouvelle')
        ) {
          posts.set(requete, { debut: performance.now() });
        }
      };
      const observerReponse = (reponse: Response) => {
        const post = posts.get(reponse.request());
        if (post) post.statut = reponse.status();
      };
      const observerFin = (requete: Request) => {
        const post = posts.get(requete);
        if (post) post.finMs = Math.round(performance.now() - post.debut);
      };
      const observerEchec = (requete: Request) => {
        const post = posts.get(requete);
        if (post) {
          post.finMs = Math.round(performance.now() - post.debut);
          post.echec = true;
        }
      };
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
      // Le navigateur reste en ligne : seule la connexion au stockage de SON serveur est interrompue.
      await base.interrompre();
      try {
        // En PG la base elle-même reste ouverte, via le contrôle qui ne passe pas par le relais coupé.
        if (base.env.RUNAX_STOCKAGE === 'postgres') {
          expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
        }
        const debutClic = performance.now();
        page.on('request', observerPost);
        page.on('response', observerReponse);
        page.on('requestfinished', observerFin);
        page.on('requestfailed', observerEchec);
        try {
          await bouton.click();
          await expect(
            cible.getByRole('alert').filter({ hasText: getT(langue)('run.save.storageUnavailable') }),
          ).toBeVisible();
        } catch (erreur) {
          // Capturer seulement des catégories fixes, sans lire/imprimer le texte du DOM.
          // Le diagnostic ne doit jamais remplacer l'échec original ni modifier l'assertion.
          try {
            const alertes = cible.getByRole('alert');
            const visible = async (message: 'run.save.storageUnavailable' | 'run.save.storageOutcomeUnknown') =>
              alertes
                .filter({ hasText: getT(langue)(message) })
                .first()
                .isVisible()
                .catch(() => null);
            const [indisponible, issueInconnue, alerte] = await Promise.all([
              visible('run.save.storageUnavailable'),
              visible('run.save.storageOutcomeUnknown'),
              alertes
                .first()
                .isVisible()
                .catch(() => null),
            ]);
            console.error(
              'runax:qa-panne-journal',
              JSON.stringify({
                stockage: base.env.RUNAX_STOCKAGE,
                langue,
                projet: testInfo.project.name,
                soumissions,
                clicMs: Math.round(performance.now() - debutClic),
                posts: [...posts.values()].map(({ debut, statut, finMs, echec }) => ({
                  statut: statut ?? null,
                  finMs: finMs ?? null,
                  echec: echec === true,
                  ageMs: Math.round(performance.now() - debut),
                })),
                alerte,
                indisponible,
                issueInconnue,
              }),
            );
          } catch {
            // Un diagnostic indisponible ne masque jamais l'échec initial.
          }
          throw erreur;
        } finally {
          page.off('request', observerPost);
          page.off('response', observerReponse);
          page.off('requestfinished', observerFin);
          page.off('requestfailed', observerEchec);
        }
        for (const [nom, valeur] of Object.entries(champs))
          await expect(cible.locator(`[name="${nom}"]`)).toHaveValue(valeur);
        expect(soumissions).toBe(1);
      } finally {
        await base.reprendre();
      }
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([]);
      expect(soumissions).toBe(1);
      await bouton.click();
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(titre);
      expect(soumissions).toBe(2);
      expect(await stockage.lire((d) => d.sorties.deAuteur(id))).toEqual([
        expect.objectContaining({ titre, distanceM: 2500, dureeS: 750 }),
      ]);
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
        await base?.fermer();
      } finally {
        await rm(dossier, { recursive: true, force: true });
      }
    }
  }
});
