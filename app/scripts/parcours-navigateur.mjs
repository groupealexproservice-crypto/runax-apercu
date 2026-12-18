// Parcours complet dans Chromium (Playwright) avec captures d'écran.
// ATTENTION : la position est SIMULÉE par le navigateur et le fond de carte est remplacé par des
// TUILES D'ESSAI NON GÉOGRAPHIQUES. Ce parcours vérifie le code de l'application, pas le GPS d'un
// téléphone ni le fournisseur de carte. Comptes, sorties et photos sont fictifs (domaine exemple.test).
//
// Usage : node scripts/parcours-navigateur.mjs   (Playwright et Chromium doivent être installés)

import { createRequire } from 'node:module';
import { spawn } from 'node:child_process';
import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const { chromium } = createRequire(import.meta.url)('playwright');
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const CAPTURES = process.env.CAPTURES_DIR || path.join(RACINE, 'captures');
const PORT = Number(process.env.PORT_ESSAI || 8097);
const B = `http://localhost:${PORT}`;
const DONNEES = mkdtempSync(path.join(tmpdir(), 'runax-parcours-'));
mkdirSync(CAPTURES, { recursive: true });

const serveur = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.mjs'], {
  cwd: RACINE,
  env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', RUNAX_DONNEES: DONNEES, RUNAX_ORIGINE: B, RUNAX_ADMINS: 'equipe@exemple.test', RUNAX_COACHS: 'coach@exemple.test', RUNAX_CHRONO_JETON: 'jeton-chrono-essai' },
});
let journalServeur = '';
serveur.stdout.on('data', (d) => { journalServeur += d; });
serveur.stderr.on('data', (d) => { journalServeur += d; });
await new Promise((ok) => setTimeout(ok, 1500));

const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined });
const resultats = [];
const erreurs = [];
let n = 0;
let etapeCourante = '';

async function image(html, l, h) {
  const p = await browser.newPage({ viewport: { width: l, height: h } });
  await p.setContent(`<body style="margin:0">${html}</body>`);
  const b = await p.screenshot({ type: l === 256 ? 'png' : 'jpeg', quality: l === 256 ? undefined : 85 });
  await p.close();
  return b;
}
const TUILE = await image('<div style="width:256px;height:256px;background:#e3e6e8;border:1px solid #c4cacf;box-sizing:border-box;font:600 10px sans-serif;color:#8a9197;display:grid;place-items:center;text-align:center">TUILE D’ESSAI<br>non géographique</div>', 256, 256);
const PHOTO = await image('<div style="width:800px;height:600px;background:linear-gradient(135deg,#2b3a31,#9fc3d4);display:grid;place-items:center;font:700 44px sans-serif;color:#fff;text-align:center">PHOTO D’ESSAI 1<br><span style="font-size:24px">générée par le script de test</span></div>', 800, 600);
const PHOTO2 = await image('<div style="width:800px;height:600px;background:linear-gradient(135deg,#5a3d33,#d9a79c);display:grid;place-items:center;font:700 44px sans-serif;color:#fff;text-align:center">PHOTO D’ESSAI 2<br><span style="font-size:24px">générée par le script de test</span></div>', 800, 600);

async function contexte({ geoloc = true } = {}) {
  const ctx = await browser.newContext({
    viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, locale: 'fr-CA', timezoneId: 'America/Toronto',
    ...(geoloc ? { geolocation: { latitude: 45.5017, longitude: -73.5673, accuracy: 6 }, permissions: ['geolocation'] } : {}),
  });
  await ctx.route(/tile\.openstreetmap\.org/, (r) => r.fulfill({ body: TUILE, contentType: 'image/png' }));
  const page = await ctx.newPage();
  pages.push(page);
  page.on('pageerror', (e) => erreurs.push(`[${etapeCourante}] ${e.message}`));
  // Les réponses 4xx attendues (champ invalide, accès refusé testé) sont journalisées par Chromium : on les ignore.
  page.on('console', (m) => { if (m.type() === 'error' && !page.horsLigne && !/status of 4\d\d/.test(m.text())) erreurs.push(`[${etapeCourante}] console : ${m.text()}`); });
  return { ctx, page };
}

async function capture(page, nom, { plein = false } = {}) {
  n++;
  const fichier = `${String(n).padStart(2, '0')}-${nom}.jpg`;
  await page.waitForTimeout(350);
  await page.screenshot({ path: path.join(CAPTURES, fichier), fullPage: plein, type: 'jpeg', quality: 78 });
  resultats.push(fichier);
}

const pages = [];
async function etape(nom, fn) {
  etapeCourante = nom;
  try { await fn(); console.log(`ok   ${nom}`); } catch (e) {
    console.log(`ÉCHEC ${nom} : ${e.message.split('\n')[0]}`);
    for (const [i, p] of pages.entries()) {
      const t = await p.textContent('#toasts').catch(() => '');
      console.log(`  page ${i} : ${p.url()} · messages : ${t || '(aucun)'}`);
      await p.screenshot({ path: path.join(CAPTURES, `erreur-${i}.png`) }).catch(() => {});
    }
    throw e;
  }
}

async function inscrire(page, nom, courriel) {
  await page.goto(`${B}/#/compte/inscription`);
  await page.fill('#nom', nom); await page.fill('#courriel', courriel); await page.fill('#mdp', 'motdepasse1');
  await page.check('[name=conditions]');
  await page.getByRole('button', { name: 'Créer mon compte' }).click();
  await page.waitForURL(/configuration/);
}

async function profilRapide(page) {
  await page.check('[name=niveau][value=intermediaire]');
  for (const j of ['1', '3', '5', '6']) await page.locator(`[name=jours][value="${j}"]`).check({ force: true });
  await page.locator('[name=sports][value=course]').check({ force: true });
  await page.getByRole('button', { name: 'Continuer' }).click();
  await page.waitForURL(/objectif/);
}

/** Avance vers le nord à 3 m/s : une position toutes les 500 ms. */
async function courir(ctx, page, etat, secondes, { pas = 500, precision = 6 } = {}) {
  for (let t = 0; t < secondes * 1000; t += pas) {
    etat.lat += (3 * pas) / 1000 / 111320;
    await ctx.setGeolocation({ latitude: etat.lat, longitude: -73.5673, accuracy: precision });
    await page.waitForTimeout(pas);
  }
}

try {
  // ---------------- Compte A : parcours principal ----------------
  const { ctx, page } = await contexte();
  const pos = { lat: 45.5017 };

  await etape('Bienvenue et inscription', async () => {
    await page.goto(`${B}/`);
    await page.waitForSelector('text=Créer un compte');
    await capture(page, 'bienvenue');
    await page.getByText('Créer un compte').click();
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await page.waitForSelector('.erreur');
    await capture(page, 'inscription-erreurs');
    await page.fill('#nom', 'Camille Essai'); await page.fill('#courriel', 'camille@exemple.test'); await page.fill('#mdp', 'motdepasse1');
    await page.check('[name=conditions]');
    await page.getByRole('button', { name: 'Créer mon compte' }).click();
    await page.waitForURL(/configuration/);
  });

  await etape('Profil sportif', async () => {
    await page.check('[name=niveau][value=intermediaire]');
    for (const j of ['1', '3', '5', '6']) await page.locator(`[name=jours][value="${j}"]`).check({ force: true });
    await page.locator('[name=sports][value=course]').check({ force: true });
    await page.locator('[name=sports][value=trail]').check({ force: true });
    await capture(page, 'profil-sportif', { plein: true });
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.waitForURL(/objectif/);
  });

  await etape('Formulaire : objectif, pratique, semaine et plan annuel', async () => {
    await capture(page, 'objectif');
    // Scénario du cahier : 5 km sur un an, 28:00 visé, trois créneaux (mardi 45, jeudi 50, dimanche 60).
    await page.check('[name=objectif][value="5k"]');
    await page.locator('[name=intention][value=chrono]').check({ force: true });
    await page.fill('[name=objectifTemps]', '28:00');
    await page.locator('[name=duree][value=annee]').check({ force: true });
    await capture(page, 'objectif-chrono', { plein: true });
    await page.getByRole('button', { name: 'Continuer' }).click();
    await page.check('[name=niveau][value=intermediaire]');
    await page.locator('[name=frequence][value="3-4"]').check({ force: true });
    await page.fill('[name=volumeMin]', '95');
    await page.fill('[name=plusLongueMin]', '50');
    await page.locator('details', { hasText: 'Chrono de référence' }).locator('summary').click();
    await page.selectOption('[name=perfDistance]', '10000');
    await page.fill('[name=perfTemps]', '1:00:00');
    await capture(page, 'pratique', { plein: true });
    await page.getByRole('button', { name: 'Continuer' }).click();
    for (const j of ['1', '3', '5', '6']) { const c = page.locator(`[name=jours][value="${j}"]`); if (await c.isChecked()) await c.uncheck({ force: true }); }
    for (const j of ['1', '3', '6']) await page.locator(`[name=jours][value="${j}"]`).check({ force: true });
    await page.fill('[name="creneau-1"]', '45'); await page.fill('[name="creneau-3"]', '50'); await page.fill('[name="creneau-6"]', '60');
    await page.selectOption('[name=jourLong]', '6');
    await page.locator('label.option', { hasText: 'Ajouter du renforcement' }).click();
    await capture(page, 'disponibilites', { plein: true });
    await page.getByRole('button', { name: 'Voir le récapitulatif' }).click();
    await page.waitForSelector('text=Plan IA actif dès la validation');
    await page.waitForSelector('text=Allure observée');
    await capture(page, 'plan-apercu', { plein: true });
    await page.getByRole('button', { name: 'Générer mon plan' }).click();
    await page.waitForURL(/#\/accueil$/);
    await page.waitForSelector('a.vedette');
    await capture(page, 'accueil-premiere-seance', { plein: true });
    await page.goto(`${B}/#/entrainement`);
    await page.waitForSelector('.semaine');
    await page.waitForSelector('text=Semaine 1 sur 52');
    await capture(page, 'entrainement-calendrier', { plein: true });
  });

  await etape('Assistant : un 10 km dans deux mois, clarifié puis confirmé', async () => {
    await page.goto(`${B}/#/assistant`);
    await page.waitForSelector('text=mode règles');
    await page.fill('[name=texte]', 'Je fais un 10 km dans deux mois. Peux-tu adapter mon plan ?');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await page.waitForSelector('text=Quelle est la date exacte');
    await capture(page, 'assistant-clarification', { plein: true });
    await page.fill('[name=texte]', 'Oui c’est la date, une course test, juste finir');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await page.waitForSelector('.carte-proposition');
    await page.locator('.carte-proposition details summary').click();
    await capture(page, 'assistant-proposition', { plein: true });
    await page.locator('[data-confirmer-prop]').click();
    await page.waitForSelector('text=Confirmé');
    await page.goto(`${B}/#/entrainement`);
    await page.waitForSelector('text=Ta saison');
    await capture(page, 'saison-avec-course', { plein: true });
  });

  await etape('Calendrier : ajouter une sortie de club avec aperçu', async () => {
    await page.goto(`${B}/#/entrainement/course`);
    await page.fill('[name=nom]', 'Sortie du club (essai)');
    const d = new Date(Date.now() + 26 * 864e5);
    while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
    await page.fill('[name=date]', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`);
    await page.locator('label.puce', { hasText: /^5 km$/ }).click();
    await page.locator('label.option', { hasText: 'Sortie de club' }).click();
    await capture(page, 'ajouter-competition', { plein: true });
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await page.waitForSelector('text=Séances qui changent');
    await capture(page, 'apercu-competition', { plein: true });
    await page.getByRole('button', { name: 'Confirmer ce changement' }).click();
    await page.waitForURL(/#\/entrainement$/);
    await page.locator('[data-historique] summary').click();
    await page.waitForSelector('text=Course ajoutée');
    await capture(page, 'historique-versions', { plein: true });
  });

  await etape('Séance du plan et déplacement', async () => {
    const lien = page.locator('a.seance').filter({ hasNotText: 'Repos' }).last();
    await lien.click();
    await page.waitForURL(/seance/);
    await capture(page, 'seance-detail', { plein: true });
    if (await page.locator('[data-action=deplacer]').count()) {
      await page.click('[data-action=deplacer]');
      await page.waitForSelector('dialog #nd');
      await capture(page, 'deplacement');
      await page.keyboard.press('Escape');
    }
  });

  await etape('Séance guidée : préparation et autorisation de position', async () => {
    await page.goto(`${B}/#/seances/intervalles`);
    await page.fill('#repetitions', '2'); await page.fill('#effortS', '20'); await page.fill('#recupS', '20');
    await capture(page, 'seance-intervalles', { plein: true });
    await page.click('[data-action=demarrer]');
    await page.waitForSelector('text=Ta position, pendant la sortie seulement');
    await capture(page, 'preparation-avant-autorisation', { plein: true });
    // Position simulée rafraîchie : les étapes précédentes ont pris du temps.
    await ctx.setGeolocation({ latitude: pos.lat, longitude: -73.5673, accuracy: 6 });
    await page.click('[data-action=autoriser]');
    await ctx.setGeolocation({ latitude: pos.lat, longitude: -73.5673, accuracy: 6 });
    await page.waitForSelector('.signal.excellent', { timeout: 10000 });
    await capture(page, 'preparation-signal', { plein: true });
  });

  await etape('Sortie en direct sur la carte, guidage, tour, pause', async () => {
    await page.click('[data-action=demarrer]');
    await page.waitForSelector('.decompte');
    await capture(page, 'decompte');
    await page.waitForSelector('[data-m=duree]', { timeout: 8000 });
    await courir(ctx, page, pos, 12);
    await page.click('[data-action=etape-suivante]');
    await courir(ctx, page, pos, 26);
    await capture(page, 'direct-guidage');
    await page.click('[data-action=tour]');
    await courir(ctx, page, pos, 6);
    await page.click('[data-action=pause]');
    await page.waitForSelector('text=En pause');
    await capture(page, 'direct-pause');
    await page.click('[data-action=pause]');
  });

  await etape('Perte du signal GPS', async () => {
    await page.waitForTimeout(23000); // aucune position pendant 23 s
    await page.waitForSelector('text=Signal GPS perdu');
    await capture(page, 'signal-perdu');
    await courir(ctx, page, pos, 8);
  });

  await etape('Hors ligne pendant la sortie', async () => {
    page.horsLigne = true;
    await ctx.setOffline(true);
    await page.evaluate(() => window.dispatchEvent(new Event('offline')));
    await courir(ctx, page, pos, 6);
    await capture(page, 'direct-hors-ligne');
  });

  await etape('Résumé : carte, album, enregistrement privé hors ligne', async () => {
    await page.click('[data-action=terminer]');
    await page.getByRole('button', { name: 'Terminer' }).last().click();
    await page.waitForSelector('[data-form-resume]');
    await page.click('[data-action=vue-autres]');
    await capture(page, 'resume-si-publiee', { plein: true });
    await page.setInputFiles('[name=photo]', [{ name: 'photo-essai-1.jpg', mimeType: 'image/jpeg', buffer: PHOTO }, { name: 'photo-essai-2.jpg', mimeType: 'image/jpeg', buffer: PHOTO2 }]);
    await page.waitForSelector('[data-photo-apercu] img >> nth=1');
    await page.fill('#titre', 'Intervalles du soir (sortie fictive)');
    await page.fill('#legende', 'Notes de test.');
    await capture(page, 'resume-formulaire', { plein: true });
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.waitForURL(/activite/, { timeout: 20000 });
    await page.waitForSelector('text=En attente d’envoi');
    await capture(page, 'sortie-en-attente-hors-ligne');
    await ctx.setOffline(false);
    page.horsLigne = false;
    await page.evaluate(() => window.dispatchEvent(new Event('online')));
    await page.waitForTimeout(3000);
    await page.reload();
    await page.waitForSelector('[data-carte] .leaflet-container');
    await page.waitForSelector('text=Publier dans le fil', { timeout: 10000 });
    await capture(page, 'sortie-privee-detail', { plein: true });
  });

  await etape('Publication séparée : visibilité, carte masquée au départ', async () => {
    await page.getByRole('link', { name: 'Publier dans le fil' }).click();
    await page.waitForSelector('[data-pub]');
    await page.fill('#d', 'Description de test pour la publication.');
    await capture(page, 'publier', { plein: true });
    await page.getByRole('button', { name: 'Publier dans le fil' }).click();
    await page.waitForSelector('text=Publiée');
    await capture(page, 'sortie-publiee');
  });

  await etape('Interruption de l’application et reprise', async () => {
    await page.goto(`${B}/#/enregistrer`);
    await page.waitForSelector('[data-action=autoriser], .signal');
    if (await page.locator('[data-action=autoriser]').count()) await page.click('[data-action=autoriser]');
    // Position fraîche : sans elle, l'étape dépendait du temps écoulé depuis la dernière position simulée
    // (signal « perdu » au-delà de 10 s si les étapes précédentes sont plus lentes).
    await courir(ctx, page, pos, 1);
    await page.waitForSelector('.signal.excellent', { timeout: 10000 });
    await page.click('[data-action=demarrer]');
    await page.waitForSelector('[data-m=duree]', { timeout: 8000 });
    await courir(ctx, page, pos, 8);
    await page.waitForTimeout(5500);
    await page.reload();
    await page.waitForSelector('text=Sortie interrompue');
    await capture(page, 'sortie-interrompue');
    await page.click('[data-action=terminer-interruption]');
    await page.waitForSelector('[data-form-resume]');
    await capture(page, 'resume-apres-interruption', { plein: true });
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.waitForURL(/activite/, { timeout: 15000 });
  });

  await etape('Historique, progression, cartes', async () => {
    await page.goto(`${B}/#/historique`);
    await page.waitForSelector('.carte-activite');
    await capture(page, 'historique', { plein: true });
    await page.goto(`${B}/#/progression`);
    await page.waitForSelector('.graph');
    await capture(page, 'progression', { plein: true });
    await page.goto(`${B}/#/cartes`);
    await page.waitForSelector('[data-carte] .leaflet-container');
    await page.click('[data-action=dessiner]');
    const carte = await page.locator('[data-carte]').boundingBox();
    for (const [x, y] of [[0.3, 0.7], [0.5, 0.4], [0.7, 0.55]]) await page.mouse.click(carte.x + carte.width * x, carte.y + carte.height * y);
    await page.fill('#nom', 'Parcours dessiné (essai)');
    await capture(page, 'cartes-dessin', { plein: true });
    await page.click('[data-action=enregistrer-dessin]');
    await page.waitForURL(/cartes\//);
  });

  await etape('Récupération et journal des ressentis', async () => {
    await page.goto(`${B}/#/recuperation`);
    await page.check('[data-consentement]');
    await page.click('[data-action=activer]');
    await page.waitForSelector('[data-ajout]');
    await page.selectOption('#z', 'Mollet');
    await page.fill('#i', '6');
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await page.waitForSelector('text=Dernier : 6/10');
    await capture(page, 'recuperation-journal', { plein: true });
  });

  await etape('Accueil, Vous, Réglages, Appareils, Aide, Boutique', async () => {
    await page.goto(`${B}/#/accueil`);
    await page.waitForSelector('.vedette, .visuel-entete');
    await capture(page, 'accueil', { plein: true });
    for (const [h, nom] of [['#/vous', 'vous'], ['#/reglages/confidentialite', 'confidentialite'], ['#/appareils', 'appareils'], ['#/aide', 'aide'], ['#/boutique', 'boutique-non-reliee'], ['#/seances', 'bibliotheque-seances']]) {
      await page.goto(`${B}/${h}`);
      await page.waitForSelector('.contenu');
      await capture(page, nom, { plein: true });
    }
  });

  await etape('Capteurs et autorisations : FC accordée puis retirée, rien de pré-coché', async () => {
    await page.goto(`${B}/#/capteurs`);
    await page.waitForSelector('[data-consentement=frequence_cardiaque]');
    // La position précise a été accordée plus haut en touchant « Autoriser » ; les deux autres jamais.
    if (await page.locator('[data-retirer=frequence_cardiaque], [data-retirer=gps_arriere_plan]').count()) throw new Error('une autorisation est déjà accordée sans choix');
    await capture(page, 'capteurs', { plein: true });
    await page.click('[data-accorder=frequence_cardiaque]');
    await page.waitForSelector('[data-retirer=frequence_cardiaque]');
    const etat = await page.evaluate(async () => (await (await fetch('/api/consentements')).json()));
    if (!etat.etat?.frequence_cardiaque?.accorde) throw new Error('consentement FC non journalisé : ' + JSON.stringify(etat));
    await page.click('[data-retirer=frequence_cardiaque]');
    await page.getByRole('button', { name: 'Non, les garder' }).click();
    await page.getByRole('button', { name: 'Retirer seulement' }).click();
    await page.waitForSelector('[data-accorder=frequence_cardiaque]');
    const j = await page.evaluate(async () => (await (await fetch('/api/consentements')).json()).journal);
    if (j[0]?.type !== 'frequence_cardiaque' || j[0].accorde !== false || j[1]?.accorde !== true) throw new Error('retrait non journalisé : ' + JSON.stringify(j.slice(0, 3)));
  });

  await etape('Musculation : séries, repos, résumé et détail', async () => {
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/enregistrer`);
    await page.locator('[data-sport=renforcement]').click();
    await page.waitForSelector('[data-action=demarrer]');
    await page.click('[data-action=demarrer]');
    await page.waitForSelector('[data-carnet]', { timeout: 15000 });
    await page.fill('#se-ex', 'Squat'); await page.fill('#se-rep', '10'); await page.fill('#se-kg', '20');
    await page.getByRole('button', { name: 'Noter la série' }).click();
    await page.fill('#se-ex', 'Pont fessier'); await page.fill('#se-rep', '12'); await page.fill('#se-kg', '');
    await page.getByRole('button', { name: 'Noter la série' }).click();
    await page.waitForTimeout(4000);
    await page.locator('[data-action=repos][data-s="60"]').click();
    await page.waitForSelector('[data-repos]:not(:empty)');
    await capture(page, 'musculation-series', { plein: true });
    await page.click('[data-action=terminer]');
    await page.locator('dialog').getByRole('button', { name: 'Terminer' }).click();
    await page.waitForSelector('[data-form-resume]');
    await capture(page, 'musculation-resume', { plein: true });
    await page.getByRole('button', { name: 'Enregistrer', exact: true }).click();
    await page.waitForURL(/#\/activite\//);
    await page.waitForSelector('text=Pont fessier');
    await capture(page, 'musculation-detail', { plein: true });
  });

  await etape('Séance : version courte (fatigue) et agenda .ics révocable', async () => {
    await page.goto(`${B}/#/entrainement`);
    await page.locator('[data-sem="1"]').click();
    await page.locator('a.seance').filter({ hasNotText: 'Repos' }).first().click();
    await page.waitForURL(/seance/);
    await page.getByRole('button', { name: 'Fatigué·e : version courte' }).click();
    await page.locator('dialog').getByRole('button', { name: 'Version courte' }).click();
    await page.waitForURL(/#\/entrainement$/);
    await page.locator('[data-sem="1"]').click();
    await page.waitForSelector('text=version courte');
    await capture(page, 'seance-version-courte', { plein: true });
    await page.goto(`${B}/#/appareils`);
    await page.getByRole('button', { name: 'Créer un lien d’abonnement' }).click();
    await page.waitForSelector('#url-cal');
    const lien = await page.inputValue('#url-cal');
    const ics = await (await fetch(lien.replace(/^https?:\/\/[^/]+/, B))).text();
    if (!ics.includes('BEGIN:VEVENT')) throw new Error('Agenda .ics vide');
    await capture(page, 'connexions-agenda', { plein: true });
    await page.getByRole('button', { name: 'Révoquer le lien' }).click();
    await page.locator('dialog').getByRole('button', { name: 'Révoquer' }).click();
    await page.waitForSelector('text=Aucun lien d’abonnement');
    if ((await fetch(lien.replace(/^https?:\/\/[^/]+/, B))).status !== 404) throw new Error('Lien révoqué encore actif');
  });

  // ---------------- Compte B : relations, fil, messages, groupe ----------------
  const b = await contexte();
  await etape('Second membre : recherche et demande d’abonnement', async () => {
    // Nom distinct de l’assistant IA « Alex » : compte fictif de parcours seulement.
    await inscrire(b.page, 'Pat Essai', 'pat@exemple.test');
    await profilRapide(b.page);
    await b.page.goto(`${B}/#/relations/recherche`);
    await b.page.fill('[data-q]', 'Cami');
    await b.page.waitForSelector('[data-suivre]');
    await b.page.click('[data-suivre]');
    await b.page.waitForTimeout(800);
    await b.page.fill('[data-q]', 'Camil');
    await b.page.waitForSelector('text=Demande envoyée');
    await capture(b.page, 'recherche-demande-envoyee');
  });

  await etape('Demande acceptée, profil et fil des abonnements', async () => {
    await page.goto(`${B}/#/relations/demandes`);
    await page.waitForSelector('[data-dec=accepter]');
    await capture(page, 'demandes-abonnement');
    await page.click('[data-dec=accepter]');
    await page.waitForTimeout(600);
    const idCamille = await page.evaluate(async () => (await (await fetch('/api/moi')).json()).id);
    await b.page.goto(`${B}/#/membre/${idCamille}`);
    await b.page.waitForSelector('.carte-activite');
    await capture(b.page, 'profil-membre', { plein: true });
    await b.page.goto(`${B}/#/club/fil`);
    await b.page.click('[data-portee=abonnements]');
    await b.page.waitForSelector('[data-bravo]');
    await b.page.click('[data-bravo]');
    await b.page.waitForTimeout(600);
    await capture(b.page, 'fil-abonnements', { plein: true });
    await b.page.locator('.carte-activite .titre').first().click();
    await b.page.waitForSelector('[data-commenter]');
    await b.page.fill('#com', 'Commentaire de test.');
    await b.page.getByRole('button', { name: 'Publier le commentaire' }).click();
    await b.page.waitForSelector('text=Commentaire de test.');
    await capture(b.page, 'sortie-autre-membre-masquee', { plein: true });
    await page.goto(`${B}/#/notifications`);
    await page.waitForSelector('text=a commenté');
    await capture(page, 'notifications');
  });

  await etape('Profil public et publication à tous les membres', async () => {
    await b.page.goto(`${B}/#/reglages/confidentialite`);
    await b.page.check('[name=profilPublic][value=oui]');
    await capture(b.page, 'confidentialite', { plein: true });
    await b.page.getByRole('button', { name: 'Enregistrer' }).click();
    await b.page.waitForTimeout(600);
    await b.page.goto(`${B}/#/enregistrer`);
    await b.page.click('[data-action=autoriser]');
    // Renouveler la position simulée après les autres parcours, avant le départ.
    await courir(b.ctx, b.page, { lat: 45.52 }, 1);
    await b.page.waitForSelector('.signal.excellent', { timeout: 10000 });
    await b.page.click('[data-action=demarrer]');
    await b.page.waitForSelector('[data-m=duree]', { timeout: 8000 });
    await courir(b.ctx, b.page, { lat: 45.52 }, 20);
    await b.page.click('[data-action=terminer]');
    await b.page.getByRole('button', { name: 'Terminer' }).last().click();
    await b.page.getByRole('button', { name: 'Enregistrer puis publier' }).click();
    await b.page.waitForURL(/publier/, { timeout: 15000 });
    await b.page.check('[name=visibilite][value=membres]');
    await b.page.getByRole('button', { name: 'Publier dans le fil' }).click();
    await b.page.waitForSelector('text=Publiée');
  });

  await etape('Messages privés', async () => {
    const idAlex = await b.page.evaluate(async () => (await (await fetch('/api/moi')).json()).id);
    await page.goto(`${B}/#/membre/${idAlex}`);
    await page.getByRole('button', { name: 'Suivre' }).click();
    await page.waitForSelector('text=Abonné ✓');
    await b.page.goto(`${B}/#/messages/nouveau/${await page.evaluate(async () => (await (await fetch('/api/moi')).json()).id)}`);
    await b.page.fill('#t', 'Bonjour, message de test.');
    await b.page.getByRole('button', { name: 'Envoyer' }).click();
    await b.page.waitForURL(/messages\//);
    await page.goto(`${B}/#/messages`);
    await page.waitForSelector('text=Pat Essai');
    await page.locator('a.element').first().click();
    await page.fill('#m', 'Réponse de test.');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await page.waitForSelector('text=Réponse de test.');
    await page.waitForSelector('text=· Envoyé');
    await capture(page, 'messages-conversation');
    // Envoyer une sortie à un ami : écran de choix de la conversation (la règle de visibilité est vérifiée côté serveur).
    const sorties = await page.evaluate(async () => (await (await fetch('/api/activites')).json()));
    const idSortie = (Array.isArray(sorties) ? sorties : sorties.activites || [])[0]?.id;
    if (idSortie) {
      await page.goto(`${B}/#/messages/partager/${idSortie}`);
      await page.waitForSelector('text=Envoyer à un ami');
      await page.waitForSelector('[data-conv]');
      await capture(page, 'messages-partager-sortie');
    }
  });

  await etape('Partage et messagerie : accusés réciproques, suppression, masquage, lien de sortie', async () => {
    // Accusés de lecture : désactivés par défaut, « Vu » seulement si les deux membres les activent.
    for (const p of [page, b.page]) {
      await p.goto(`${B}/#/reglages/partage`);
      await p.waitForSelector('[data-partage=accusesLecture]');
      if (await p.locator('[data-partage=accusesLecture]').isChecked()) throw new Error('accusés de lecture activés sans choix');
      await p.locator('label.interrupteur', { hasText: 'Accusés de lecture' }).click();
      await p.waitForSelector('text=Partage activé');
    }
    await b.page.waitForSelector('.toast', { state: 'detached', timeout: 8000 }).catch(() => {});
    await capture(b.page, 'partage-reglages', { plein: true });
    const conv = (await page.evaluate(async () => (await (await fetch('/api/conversations')).json())))[0].id;
    await page.goto(`${B}/#/messages/${conv}`);
    await page.fill('#m', 'Message à supprimer (essai).');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await page.waitForSelector('text=Message à supprimer (essai).');
    await b.page.goto(`${B}/#/messages/${conv}`);
    await b.page.waitForSelector('text=Message à supprimer (essai).');
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/messages/${conv}`);
    await page.waitForSelector('text=· Vu');
    await page.waitForSelector('.toast', { state: 'detached', timeout: 8000 }).catch(() => {});
    await capture(page, 'messages-vu-reciproque', { plein: true });
    await page.locator('[data-supprimer]').last().click();
    await page.locator('dialog').getByRole('button', { name: 'Supprimer' }).click();
    await page.waitForSelector('text=Tu as supprimé ce message.');
    await b.page.goto(`${B}/#/accueil`);
    await b.page.goto(`${B}/#/messages/${conv}`);
    await b.page.waitForSelector('text=Message supprimé.');
    if (await b.page.locator('text=Message à supprimer (essai).').count()) throw new Error('contenu supprimé encore visible');
    await b.page.waitForSelector('.toast', { state: 'detached', timeout: 8000 }).catch(() => {});
    await capture(b.page, 'messages-supprime', { plein: true });
    // Masquer la conversation : elle disparaît de la liste, puis revient avec un nouveau message.
    await page.goto(`${B}/#/messages`);
    await page.locator('[data-masquer]').first().click();
    await page.locator('dialog').getByRole('button', { name: 'Masquer' }).click();
    await page.waitForSelector('text=Aucun message');
    await b.page.fill('#m', 'Je relance la conversation.');
    await b.page.getByRole('button', { name: 'Envoyer' }).click();
    await b.page.waitForSelector('text=Je relance la conversation.');
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/messages`);
    await page.waitForSelector('text=Je relance la conversation.');
    await page.waitForSelector('.toast', { state: 'detached', timeout: 8000 }).catch(() => {});
    await capture(page, 'messages-liste-actions', { plein: true });
    // Lien de sortie : sortie publiée d'Alex, page publique réduite, puis révocation.
    const sortiesAlex = await b.page.evaluate(async () => (await (await fetch('/api/activites')).json()));
    const publiee = (Array.isArray(sortiesAlex) ? sortiesAlex : sortiesAlex.activites || []).find((x) => x.visibilite && x.visibilite !== 'prive');
    if (!publiee) throw new Error('aucune sortie publiée pour le lien');
    await b.page.goto(`${B}/#/activite/${publiee.id}/liens`);
    await b.page.getByRole('button', { name: 'Créer le lien' }).click();
    await b.page.waitForSelector('[data-nouveau]:not([hidden])');
    const url = await b.page.inputValue('[data-url]');
    await b.page.waitForSelector('.toast', { state: 'detached', timeout: 8000 }).catch(() => {});
    await capture(b.page, 'lien-sortie-cree', { plein: true });
    const visiteur = await contexte();
    await visiteur.page.goto(url.replace(/^https?:\/\/[^/]+/, B));
    await visiteur.page.waitForSelector('text=par Pat Essai');
    if (await visiteur.page.locator('text=@exemple.test').count()) throw new Error('courriel visible sur la page publique');
    await capture(visiteur.page, 'lien-sortie-public', { plein: true });
    await b.page.goto(`${B}/#/accueil`);
    await b.page.goto(`${B}/#/activite/${publiee.id}/liens`);
    await b.page.locator('[data-retirer]').first().click();
    await b.page.locator('dialog').getByRole('button', { name: 'Retirer' }).click();
    await b.page.waitForSelector('text=Aucun lien actif');
    await visiteur.page.goto(`${B}/#/bienvenue`);
    await visiteur.page.goto(url.replace(/^https?:\/\/[^/]+/, B));
    await visiteur.page.waitForSelector('text=Lien indisponible');
    await capture(visiteur.page, 'lien-sortie-retire');
  });

  await etape('Groupe sur demande et échanges', async () => {
    await page.goto(`${B}/#/club/groupes`);
    await page.click('[data-action=creer-groupe]');
    await page.fill('dialog #gn', 'Groupe du mardi (essai)');
    await page.fill('dialog #gd', 'Groupe de test créé par le script.');
    await page.check('dialog [name=prive]');
    await page.getByRole('button', { name: 'Créer', exact: true }).click();
    await page.waitForURL(/groupe\//);
    const url = page.url();
    await b.page.goto(url);
    await b.page.getByRole('button', { name: 'Demander à rejoindre' }).click();
    await b.page.waitForSelector('text=Demande envoyée');
    await page.reload();
    await page.click('[data-dec=accepter]');
    await page.waitForTimeout(500);
    await b.page.reload();
    await b.page.fill('[data-ecrire] textarea', 'Premier message du groupe (test).');
    await b.page.locator('[data-ecrire]').getByRole('button', { name: 'Publier' }).click();
    await b.page.waitForSelector('text=Premier message du groupe (test).');
    await capture(b.page, 'groupe', { plein: true });
    await page.goto(`${B}/#/club/groupes`);
    await capture(page, 'groupes');
  });

  // ---------------- Équipe BENEX ATHLETIC et coach ----------------
  const eq = await contexte();
  await etape('Équipe BENEX ATHLETIC : sortie de groupe, défi, adhésions', async () => {
    await page.goto(`${B}/#/club/club`);
    await page.getByRole('button', { name: 'Demander à rejoindre le Club' }).click();
    await page.fill('dialog #m', 'Demande de test.');
    await page.getByRole('button', { name: 'Envoyer ma demande' }).click();
    await page.waitForSelector('text=en attente de validation');
    await capture(page, 'club-demande-en-attente');
    await inscrire(eq.page, 'Équipe Essai', 'equipe@exemple.test');
    await profilRapide(eq.page);
    await eq.page.goto(`${B}/#/admin`);
    await eq.page.fill('#et', 'Sortie de groupe (essai)');
    const demain = new Date(Date.now() + 2 * 864e5); demain.setHours(18, 30, 0, 0);
    const local = new Date(demain.getTime() - demain.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
    await eq.page.fill('#ed', local);
    await eq.page.fill('#el', 'Lieu de rendez-vous (essai)');
    await eq.page.fill('#ek', '8'); await eq.page.fill('#ep', '12'); await eq.page.fill('#en', 'Tous niveaux');
    await eq.page.setInputFiles('#eph', { name: 'couverture-essai.jpg', mimeType: 'image/jpeg', buffer: PHOTO });
    await capture(eq.page, 'admin', { plein: true });
    await eq.page.getByRole('button', { name: 'Publier', exact: true }).click();
    await eq.page.waitForURL(/club\/evenements/);
    await eq.page.waitForSelector('a.bloc.lien');
    await eq.page.goto(`${B}/#/admin`);
    await eq.page.waitForSelector('[data-defi]');
    await eq.page.fill('#dt', 'Défi de test : 20 km');
    await eq.page.selectOption('#dm', 'collectif');
    await eq.page.fill('#dc', '20');
    await eq.page.fill('#d2', new Date(Date.now() + 20 * 864e5).toISOString().slice(0, 10));
    await eq.page.getByRole('button', { name: 'Publier le défi' }).click();
    await eq.page.waitForURL(/club\/defis/, { timeout: 15000 });
    await eq.page.goto(`${B}/#/club/club`);
    await eq.page.waitForSelector('[data-decision=accepter]');
    await capture(eq.page, 'club-demandes', { plein: true });
    await eq.page.click('[data-decision=accepter]');
    await eq.page.waitForTimeout(500);
  });

  await etape('Membre : Club, inscription à la sortie, défi', async () => {
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/club/club`);
    await page.waitForSelector('text=Tu es membre du Club BENEX ATHLETIC');
    await page.fill('[data-discussion=club] textarea', 'Bonjour le Club (message de test).');
    await page.locator('[data-discussion=club]').getByRole('button', { name: 'Publier' }).click();
    await page.waitForSelector('text=Bonjour le Club (message de test).');
    await capture(page, 'club-membre', { plein: true });
    await page.goto(`${B}/#/club/evenements`);
    await page.locator('a.bloc.lien').first().click();
    await page.getByRole('button', { name: 'M’inscrire' }).click();
    await page.waitForSelector('text=Tu es inscrit');
    await capture(page, 'evenement-inscrit', { plein: true });
    await page.goto(`${B}/#/club/defis`);
    await page.getByRole('button', { name: 'Participer' }).click();
    await page.getByRole('button', { name: 'Oui, apparaître' }).click();
    await page.waitForSelector('text=Total du groupe');
    await capture(page, 'defis', { plein: true });
  });

  await etape('Événement : « Ajouter à mon plan » avec aperçu', async () => {
    await page.goto(`${B}/#/club/evenements`);
    await page.locator('a.bloc.lien').first().click();
    await page.waitForURL(/evenement\//);
    await page.getByRole('link', { name: /Ajouter à mon plan/ }).click();
    await page.waitForURL(/entrainement\/course/);
    await page.waitForSelector('[name=nom]');
    if (!(await page.inputValue('[name=nom]'))) throw new Error('Formulaire non prérempli');
    await page.getByRole('button', { name: 'Voir l’aperçu' }).click();
    await page.waitForSelector('text=Séances qui changent');
    await capture(page, 'evenement-ajout-plan', { plein: true });
    await page.getByRole('button', { name: 'Confirmer ce changement' }).click();
    await page.waitForURL(/#\/entrainement$/);
  });

  const coach = await contexte();
  await etape('Coach : validation du plan et allure cible', async () => {
    await inscrire(coach.page, 'Coach Essai', 'coach@exemple.test');
    await profilRapide(coach.page);
    await coach.page.goto(`${B}/#/coach`);
    await coach.page.waitForSelector('text=Aucun dossier assigné');
    // L'équipe active le suivi (mode test, sans paiement) : le coach ne voit que ce dossier.
    await eq.page.goto(`${B}/#/admin`);
    await eq.page.fill('#dos-athlete', 'camille@exemple.test'); await eq.page.fill('#dos-coach', 'coach@exemple.test');
    await eq.page.getByRole('button', { name: 'Activer (mode test)' }).click();
    await eq.page.waitForSelector('text=Camille Essai');
    await capture(eq.page, 'admin-dossiers', { plein: true });
    await page.goto(`${B}/#/coaching`);
    await page.waitForSelector('text=Ton suivi est actif');
    await capture(page, 'coaching-alex', { plein: true });
    await coach.page.goto(`${B}/#/accueil`);
    await coach.page.goto(`${B}/#/coach`);
    await coach.page.waitForSelector('text=Camille Essai');
    await capture(coach.page, 'coach-tableau', { plein: true });
    await coach.page.locator('[data-valider]').first().click();
    await coach.page.fill('#facile-min', '5:45'); await coach.page.fill('#facile-max', '6:15');
    await coach.page.fill('#c', 'Validation de test.');
    await capture(coach.page, 'coach-validation');
    await coach.page.getByRole('button', { name: 'Valider cette version' }).click();
    await coach.page.waitForSelector('text=Validé (v');
    await page.goto(`${B}/#/entrainement`);
    await page.waitForSelector('text=Validé par Coach Essai');
    await capture(page, 'plan-valide', { plein: true });
  });

  await etape('Fil privé avec le coach : message, réponse signée', async () => {
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/coaching`);
    await page.fill('[data-ecrire] [name=texte]', 'Bonjour, je vise toujours 28 min au 5 km. Le 10 km du printemps te semble raisonnable ?');
    await page.getByRole('button', { name: 'Envoyer' }).click();
    await page.waitForSelector('text=Le 10 km du printemps');
    await coach.page.goto(`${B}/#/accueil`);
    await coach.page.goto(`${B}/#/coach`);
    await coach.page.getByRole('link', { name: 'Ouvrir le fil et le plan' }).first().click();
    await coach.page.waitForSelector('[data-repondre]');
    await coach.page.fill('[data-repondre] [name=texte]', 'Oui : on garde le 5 km comme objectif principal, le 10 km reste une course test.');
    await coach.page.getByRole('button', { name: 'Répondre' }).click();
    await coach.page.waitForSelector('text=course test.');
    await capture(coach.page, 'coach-fil', { plein: true });
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/coaching`);
    await page.waitForSelector('text=Coach Essai · coach');
    await capture(page, 'coaching-fil-athlete', { plein: true });
  });

  await etape('Profil partagé par lien révocable, Découvrir et invitation au Club', async () => {
    await b.page.goto(`${B}/#/partage-profil`);
    await b.page.locator('label.interrupteur', { hasText: 'Apparaître dans Découvrir' }).click();
    await b.page.waitForSelector('text=Choix enregistré');
    await b.page.locator('label.interrupteur', { hasText: 'Ouvert aux invitations' }).click();
    await b.page.getByRole('button', { name: 'Créer un lien' }).click();
    await b.page.waitForSelector('[aria-label="Lien de profil"]');
    const url = await b.page.inputValue('[aria-label="Lien de profil"]');
    await capture(b.page, 'partage-profil', { plein: true });
    const anonyme = await contexte();
    await anonyme.page.goto(url.replace(/^https?:\/\/[^/]+/, B));
    await anonyme.page.waitForSelector('text=Rejoindre BENEX ATHLETIC');
    await capture(anonyme.page, 'profil-partage-public', { plein: true });
    await b.page.getByRole('button', { name: 'Retirer le lien' }).click();
    await b.page.locator('dialog').getByRole('button', { name: 'Retirer' }).click();
    await b.page.waitForSelector('text=Aucun lien actif');
    await anonyme.page.goto(`${B}/#/bienvenue`);
    await anonyme.page.goto(url.replace(/^https?:\/\/[^/]+/, B));
    await anonyme.page.waitForSelector('text=a été retiré');
    await capture(anonyme.page, 'profil-partage-retire');
    await eq.page.goto(`${B}/#/decouvrir`);
    await eq.page.waitForSelector('text=Pat Essai');
    await eq.page.getByRole('button', { name: 'Inviter au Club' }).first().click();
    await eq.page.waitForSelector('text=Invitation envoyée');
    await capture(eq.page, 'decouvrir', { plein: true });
    await b.page.goto(`${B}/#/invitations`);
    await b.page.waitForSelector('text=Club BENEX ATHLETIC');
    await capture(b.page, 'invitation-recue', { plein: true });
    await b.page.getByRole('button', { name: 'Accepter' }).click();
    await b.page.waitForSelector('text=Invitation acceptée');
  });

  await etape('Compétition en direct : organisation, passages du chronométreur, classement', async () => {
    // Événement chronométré qui commence dans quelques minutes (essai) : inscription encore ouverte.
    const debut = Date.now() + 5 * 60e3;
    const id = await eq.page.evaluate(async (d) => (await (await fetch('/api/evenements', { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' },
      body: JSON.stringify({ type: 'evenement', titre: '5 km chronométré (essai)', debut: d, lieu: 'Parc (essai)', distanceKm: 5 }) })).json()).id, debut);
    await page.goto(`${B}/#/evenement/${id}`);
    await page.getByRole('button', { name: 'M’inscrire' }).click();
    await page.waitForSelector('text=Tu es inscrit');
    await eq.page.goto(`${B}/#/evenement/${id}`);
    await eq.page.getByRole('link', { name: 'Préparer une compétition chronométrée' }).click();
    await eq.page.waitForSelector('[data-parcours]');
    await eq.page.fill('#cd', '5000');
    await eq.page.fill('#cc', 'Chrono partenaire (essai)');
    await eq.page.fill('#cp', 'km2;2,5 km;2500\narrivee;Arrivée;5000');
    await eq.page.getByRole('button', { name: 'Créer la compétition' }).click();
    await eq.page.waitForSelector('[data-dossards]');
    await eq.page.fill('[data-dossards] textarea', '101;camille@exemple.test');
    await eq.page.getByRole('button', { name: 'Attribuer' }).click();
    await eq.page.waitForSelector('text=1 dossard(s) attribué(s)');
    await capture(eq.page, 'competition-organisation', { plein: true });
    await eq.page.getByRole('button', { name: /En cours/ }).click();
    await eq.page.locator('dialog').getByRole('button', { name: 'Confirmer' }).click();
    await eq.page.waitForSelector('text=voir le direct');
    const idc = (await eq.page.getAttribute('a[href^="#/competition/"]', 'href')).split('/').pop();
    // Le chronométreur partenaire envoie ses passages (jeton d'essai) : un dossard BENEX ATHLETIC, un autre inconnu.
    const r = await fetch(`${B}/api/partenaires/chrono/${idc}/passages`, { method: 'POST', headers: { Authorization: 'Bearer jeton-chrono-essai', 'Content-Type': 'application/json' },
      body: JSON.stringify({ passages: [{ id: 'e1', dossard: '101', point: 'km2', tempsMs: 760e3 }, { id: 'e2', dossard: '202', point: 'km2', tempsMs: 700e3 }, { id: 'e3', dossard: '101', point: 'arrivee', tempsMs: 1530e3 }] }) });
    if (r.status !== 200) throw new Error(`Import chronométreur : ${r.status}`);
    const anonyme = await contexte();
    await anonyme.page.goto(`${B}/#/competition/${idc}`);
    await anonyme.page.waitForSelector('text=Dossard 101');
    await capture(anonyme.page, 'competition-direct-public', { plein: true });
    await page.goto(`${B}/#/competition/${idc}`);
    await page.waitForSelector('text=Mon dossard n° 101');
    await page.locator('[data-public]').check({ force: true });
    await page.waitForSelector('text=Ton nom apparaît dans le classement');
    await capture(page, 'competition-athlete', { plein: true });
    for (const etapeOrga of [/Provisoire/, /Officiel/]) {
      await eq.page.getByRole('button', { name: etapeOrga }).click();
      await eq.page.locator('dialog').getByRole('button', { name: 'Confirmer' }).click();
      await eq.page.waitForTimeout(400);
    }
    await page.goto(`${B}/#/accueil`);
    await page.goto(`${B}/#/competition/${idc}`);
    await page.waitForSelector('text=Résultat officiel');
    await capture(page, 'competition-resultat-officiel', { plein: true });
  });

  await etape('Connexions (Strava, agenda Google à configurer) et essai terrain', async () => {
    await page.goto(`${B}/#/appareils`);
    await page.waitForSelector('text=Services en ligne');
    await capture(page, 'connexions-services', { plein: true });
    await page.goto(`${B}/#/essai-terrain`);
    await page.locator('[data-armer]').check({ force: true });
    await page.waitForSelector('text=Tes prochaines sorties seront mesurées');
    await capture(page, 'essai-terrain', { plein: true });
    await page.locator('[data-armer]').uncheck({ force: true });
    await page.goto(`${B}/#/coaching`);
    await page.waitForSelector('text=Offres');
    await capture(page, 'coaching-offres-boutique', { plein: true });
  });

  // ---------------- Position refusée ----------------
  const refus = await contexte({ geoloc: false });
  await etape('Position refusée', async () => {
    await refus.ctx.clearPermissions();
    await inscrire(refus.page, 'Refus Essai', 'refus@exemple.test');
    await profilRapide(refus.page);
    await refus.page.goto(`${B}/#/enregistrer`);
    await refus.page.click('[data-action=autoriser]');
    await refus.page.waitForSelector('text=Tu as refusé l’accès à ta position', { timeout: 10000 });
    await capture(refus.page, 'position-refusee', { plein: true });
  });

  await etape('Suppression du compte', async () => {
    await refus.page.goto(`${B}/#/reglages/donnees`);
    await refus.page.fill('#mdp', 'motdepasse1');
    await refus.page.getByRole('button', { name: 'Supprimer définitivement' }).click();
    await refus.page.getByRole('button', { name: 'Supprimer mon compte' }).click();
    await refus.page.waitForURL(/bienvenue/);
    await capture(refus.page, 'compte-supprime');
  });
} catch (e) {
  console.error(e);
  erreurs.push(`ÉCHEC : ${etapeCourante} — ${e.message}`);
} finally {
  await browser.close();
  serveur.kill();
  rmSync(DONNEES, { recursive: true, force: true });
  writeFileSync(path.join(CAPTURES, 'LISEZMOI.txt'), `Captures produites par scripts/parcours-navigateur.mjs le ${new Date().toISOString()}.
Position SIMULÉE par Chromium ; fond de carte remplacé par des tuiles d'essai NON GÉOGRAPHIQUES ;
comptes, sorties et photo fictifs (domaine exemple.test). Elles ne prouvent pas le fonctionnement du GPS
d'un téléphone ni du fournisseur de carte réel.
\n${resultats.join('\n')}\n`);
  console.log(`\n${resultats.length} captures dans ${CAPTURES}`);
  console.log(erreurs.length ? `${erreurs.length} erreur(s) :\n${erreurs.join('\n')}` : '0 erreur JavaScript ou console');
  if (/\[erreur serveur\]/.test(journalServeur)) console.log('Erreurs serveur :\n', journalServeur.split('\n').filter((l) => /erreur serveur/.test(l)).join('\n'));
  process.exitCode = erreurs.length ? 1 : 0;
}
