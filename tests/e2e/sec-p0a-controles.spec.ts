/**
 * SEC-P0-A et contrôles serveur liés : autorisation, RBAC, isolation entre comptes, TOTP, sessions, en-têtes et
 * limites de débit, sur le serveur construit. Une capture d'écran ne remplace aucune de ces lectures HTTP.
 * Comptes et secrets fictifs seulement (@example.test).
 */
import { randomBytes } from 'node:crypto';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { hacherMotDePasse } from '../../lib/serveur/mots-de-passe';
import { activerSecondFacteur, codeCourant, preparerSecondFacteur } from '../../lib/serveur/second-facteur';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { insererUsagers, SAISIE_MAIN, usagerDeTest } from '../partages/stockages';
import { basePourHttp, demandeur, demarrer } from './sec-p0a-serveur';

const MOT_DE_PASSE = 'une phrase de passe de test';
const CLE_FACTEUR = Buffer.alloc(32, 7).toString('base64');

type Manifeste = {
  node: Record<string, { exportedName?: string }>;
};

async function actionId(nom: string): Promise<string> {
  const man = JSON.parse(await readFile('.next/server/server-reference-manifest.json', 'utf8')) as Manifeste;
  const trouve = Object.entries(man.node).find(([, a]) => a.exportedName === nom);
  if (!trouve) throw new Error(`Action ${nom} absente du manifeste.`);
  return trouve[0];
}

async function posterAction(
  baseURL: string,
  chemin: string,
  nom: string,
  champs: Record<string, string>,
  cookie?: string,
  ip = '203.0.113.40',
): Promise<{ statut: number; texte: string; temoins: string[]; redirection: string }> {
  const id = await actionId(nom);
  const page = await fetch(baseURL + chemin, { headers: cookie ? { cookie } : {}, redirect: 'manual' });
  const html = await page.text();
  const corps = new FormData();
  for (const input of html.matchAll(/<input[^>]*type="hidden"[^>]*>/g)) {
    const nomChamp = /name="([^"]+)"/.exec(input[0])?.[1];
    const valeur = (/value="([^"]*)"/.exec(input[0])?.[1] ?? '').replace(/&quot;/g, '"');
    if (nomChamp) corps.set(nomChamp, valeur);
  }
  for (const [cle, valeur] of Object.entries(champs)) corps.set(cle, valeur);
  const entetes: Record<string, string> = {
    origin: baseURL,
    'x-forwarded-for': ip,
  };
  if (cookie) entetes.cookie = cookie;
  const reponse = await fetch(baseURL + chemin, { method: 'POST', headers: entetes, body: corps, redirect: 'manual' });
  void id;
  return {
    statut: reponse.status,
    texte: await reponse.text(),
    temoins: reponse.headers.getSetCookie?.() ?? [],
    redirection: reponse.headers.get('x-action-redirect') ?? reponse.headers.get('location') ?? '',
  };
}

test('SEC-P0-A HTTP : autorisation, RBAC, isolation, TOTP, sessions, en-têtes et limites', async ({}, info) => {
  test.skip(info.project.name !== 'chromium', 'Réponses HTTP, sans écran : une fois suffit.');
  test.setTimeout(180_000);
  process.env.RUNAX_CLE_SECOND_FACTEUR = CLE_FACTEUR;
  const dossier = await mkdtemp(join(tmpdir(), 'runax-controles-p0a-'));
  const base = await basePourHttp(dossier);
  const serveur = await demarrer(dossier, {
    ...base.env,
    RUNAX_CLE_SECOND_FACTEUR: CLE_FACTEUR,
    RUNAX_ADMIN_EMAILS: 'equipe-p0a@example.test',
  });
  try {
    const maintenant = new Date();
    const debut = maintenant.toISOString();
    const hash = await hacherMotDePasse(MOT_DE_PASSE);
    const compte = (role: string, extra: Record<string, unknown> = {}) => ({
      ...usagerDeTest(crypto.randomUUID(), `test-${role}-${randomBytes(3).toString('hex')}`, debut),
      politiqueVersion: POLITIQUE_VERSION,
      motDePasse: hash,
      courrielVerifieLe: debut,
      ...extra,
    });
    const ana = compte('ana');
    const bob = compte('bob');
    const equipe = compte('equipe', { courriel: 'equipe-p0a@example.test' });
    await insererUsagers(base.stockage, ana, bob, equipe);
    const jetonAna = nouveauJeton();
    const jetonBob = nouveauJeton();
    const jetonEquipe = nouveauJeton();
    await base.stockage.transaction(async (d) => {
      for (const [usagerId, jeton] of [
        [ana.id, jetonAna],
        [bob.id, jetonBob],
        [equipe.id, jetonEquipe],
      ] as const) {
        await d.sessions.inserer({
          usagerId,
          empreinte: empreinteJeton(jeton),
          creeLe: debut,
          expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
        });
      }
      await d.sorties.inserer({
        ...SAISIE_MAIN,
        id: crypto.randomUUID(),
        auteurId: ana.id,
        date: debut.slice(0, 10),
        type: 'facile',
        titre: 'Sortie privée Ana P0A',
        notes: 'Note confidentielle Ana',
        ressenti: '',
        rpe: 6,
        distanceM: 8123,
        dureeS: 2400,
        deniveleM: null,
        fcMoyenne: null,
        fcMax: null,
        partage: 'prive',
        partageLe: null,
        bravos: [],
        commentaires: [],
        masquee: false,
        origine: 'saisie',
        creeLe: debut,
        modifieLe: debut,
      });
    });

    const demander = demandeur(serveur.baseURL, 'fr');
    const privee = (await base.stockage.lire((d) => d.sorties.deAuteur(ana.id)))[0]!;

    // En-têtes de sécurité sur le serveur construit.
    for (const chemin of ['/', '/api/sante', '/compte/connexion', '/mon-espace']) {
      const r = await fetch(serveur.baseURL + chemin, { redirect: 'manual' });
      expect(r.headers.get('strict-transport-security'), chemin).toBe('max-age=63072000; includeSubDomains');
      expect(r.headers.get('x-content-type-options'), chemin).toBe('nosniff');
      expect(r.headers.get('x-frame-options'), chemin).toBe('DENY');
      expect(r.headers.get('referrer-policy'), chemin).toBe('strict-origin-when-cross-origin');
      expect(r.headers.get('cross-origin-opener-policy'), chemin).toBe('same-origin');
      expect(r.headers.get('x-permitted-cross-domain-policies'), chemin).toBe('none');
      expect(r.headers.get('origin-agent-cluster'), chemin).toBe('?1');
      const csp = r.headers.get('content-security-policy') ?? '';
      if (!chemin.startsWith('/api/')) {
        expect(csp, chemin).toContain("frame-ancestors 'none'");
        expect(csp, chemin).toContain("object-src 'none'");
        expect(csp, chemin).toMatch(/nonce-/);
      }
      expect(r.headers.get('x-powered-by'), chemin).toBeNull();
    }
    const prive = await fetch(serveur.baseURL + '/mon-espace', {
      headers: { cookie: `${NOM_COOKIE}=${jetonAna}` },
      redirect: 'manual',
    });
    expect(prive.headers.get('cache-control') ?? '').toContain('no-store');
    expect(prive.headers.get('x-robots-tag')).toBe('noindex, nofollow');

    // Autorisation et isolation : Bob ne lit ni la sortie privée ni l'export d'Ana.
    const lectureBob = await demander(`/mon-espace/sorties/${privee.id}`, jetonBob, false);
    expect(lectureBob.corps).not.toContain('Sortie privée Ana P0A');
    expect(lectureBob.corps).not.toContain('Note confidentielle Ana');
    const exportBob = await fetch(serveur.baseURL + '/mon-espace/export', {
      headers: { cookie: `${NOM_COOKIE}=${jetonBob}` },
    });
    expect(exportBob.status).toBe(200);
    expect(await exportBob.text()).not.toContain('Sortie privée Ana P0A');
    const exportVisiteur = await fetch(serveur.baseURL + '/mon-espace/export', { redirect: 'manual' });
    expect(exportVisiteur.status).toBe(401);

    // RBAC : un membre n'ouvre pas l'administration ; l'équipe si.
    const adminMembre = await demander('/administration', jetonAna, false);
    expect(['refus 404', 'connexion']).toContain(
      adminMembre.statut === 404
        ? 'refus 404'
        : adminMembre.statut === 307 || adminMembre.statut === 303
          ? 'connexion'
          : `statut ${adminMembre.statut}`,
    );
    expect(adminMembre.corps).not.toContain(ana.courriel);
    const adminEquipe = await fetch(serveur.baseURL + '/administration', {
      headers: { cookie: `${NOM_COOKIE}=${jetonEquipe}` },
      redirect: 'manual',
    });
    expect(adminEquipe.status).toBe(200);

    // Session : jeton inconnu ou d'un autre compte.
    const inconnue = await fetch(serveur.baseURL + '/mon-espace/export', {
      headers: { cookie: `${NOM_COOKIE}=jeton-inconnu-p0a` },
    });
    expect(inconnue.status).toBe(401);
    const exportAna = await fetch(serveur.baseURL + '/mon-espace/export', {
      headers: { cookie: `${NOM_COOKIE}=${jetonAna}` },
    });
    expect(await exportAna.text()).toContain('Sortie privée Ana P0A');

    // Connexion : cookie HttpOnly, SameSite=lax, Secure en production Node.
    const connexion = await posterAction(
      serveur.baseURL,
      '/compte/connexion',
      'seConnecter',
      { courriel: ana.courriel, motDePasse: MOT_DE_PASSE, suite: '/mon-espace' },
      undefined,
      '203.0.113.41',
    );
    const pose = connexion.temoins.find((t) => t.startsWith(`${NOM_COOKIE}=`)) ?? '';
    expect(pose, connexion.texte.slice(0, 200)).toMatch(/HttpOnly/i);
    expect(pose).toMatch(/SameSite=lax/i);
    expect(pose).toMatch(/Secure/i);
    expect(connexion.texte).not.toContain(MOT_DE_PASSE);

    // Limite de débit : trop de mots de passe faux ferment la case du courriel.
    const mauvais: string[] = [];
    for (let i = 0; i < 12; i++) {
      const r = await posterAction(
        serveur.baseURL,
        '/compte/connexion',
        'seConnecter',
        { courriel: bob.courriel, motDePasse: 'mauvais mot de passe xx', suite: '/mon-espace' },
        undefined,
        '203.0.113.42',
      );
      mauvais.push(r.texte);
    }
    expect(mauvais.some((t) => /trop de tentatives|Too many attempts/i.test(t))).toBe(true);

    // TOTP : le mot de passe seul n'ouvre plus la session.
    const { secret } = await preparerSecondFacteur(ana.id, MOT_DE_PASSE, {
      stockage: base.stockage,
      maintenant: new Date(),
    });
    await activerSecondFacteur(ana.id, codeCourant(secret, new Date()), {
      stockage: base.stockage,
      maintenant: new Date(),
    });
    const sansCode = await posterAction(
      serveur.baseURL,
      '/compte/connexion',
      'seConnecter',
      { courriel: ana.courriel, motDePasse: MOT_DE_PASSE, suite: '/mon-espace' },
      undefined,
      '203.0.113.43',
    );
    expect(sansCode.temoins.some((t) => t.startsWith(`${NOM_COOKIE}=`) && !t.includes('Max-Age=0'))).toBe(false);
    expect(sansCode.texte).toMatch(/second-facteur|code/i);
    const defi = sansCode.temoins.find((t) => t.startsWith('runax-second-facteur=')) ?? '';
    expect(defi).toMatch(/HttpOnly/i);
    // Le pas TOTP déjà consommé à l’activation ne peut pas être rejoué.
    const pas = Math.floor(Date.now() / 30_000);
    while (Math.floor(Date.now() / 30_000) === pas) await new Promise((r) => setTimeout(r, 250));
    const avecCode = await posterAction(
      serveur.baseURL,
      '/compte/connexion',
      'seConnecter',
      { code: codeCourant(secret, new Date()), suite: '/mon-espace' },
      defi.split(';')[0],
      '203.0.113.43',
    );
    expect(
      avecCode.temoins.some((t) => t.startsWith(`${NOM_COOKIE}=`)),
      avecCode.texte.slice(0, 300),
    ).toBe(true);

    // Images publiques : pas de texte de membre dans la réponse binaire relue en latin1.
    const image = await fetch(serveur.baseURL + '/partage.png');
    expect(image.status).toBe(200);
    const octets = Buffer.from(await image.arrayBuffer()).toString('latin1');
    expect(octets).not.toContain('Sortie privée Ana P0A');
    expect(octets).not.toContain(ana.courriel);
  } finally {
    await serveur.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
