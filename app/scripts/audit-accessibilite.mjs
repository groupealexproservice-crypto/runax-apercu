// Audit d'accessibilité automatique (axe-core, règles WCAG 2.1 A et AA) sur les écrans principaux,
// en apparence claire et sombre, avec un compte de test. Un audit automatique ne remplace pas un essai
// avec un lecteur d'écran (VoiceOver, TalkBack).
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
import { spawn } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const AXE = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const SORTIE = process.argv[2] || path.join(RACINE, 'captures', 'accessibilite.json');
const PORT = 8125, B = `http://127.0.0.1:${PORT}`;
const D = mkdtempSync(path.join(tmpdir(), 'runax-a11y-'));
const sv = spawn(process.execPath, ['--disable-warning=ExperimentalWarning', 'server/index.mjs'], { cwd: RACINE, env: { ...process.env, PORT: String(PORT), HOST: '127.0.0.1', RUNAX_DONNEES: D, RUNAX_ORIGINE: B, RUNAX_SAUVEGARDES: '0' } });
await new Promise((ok) => setTimeout(ok, 1200));
const br = await chromium.launch();
const rapport = {};
let seanceDuJour = null; // séance du plan d'audit prévue aujourd'hui (point de forme)
for (const schema of ['light', 'dark']) {
  const ctx = await br.newContext({ viewport: { width: 390, height: 844 }, locale: 'fr-CA', timezoneId: 'America/Toronto', colorScheme: schema, bypassCSP: true });
  await ctx.route(/tile\.openstreetmap\.org/, (r) => r.abort());
  const p = await ctx.newPage();
  await p.goto(`${B}/#/bienvenue`); await p.waitForTimeout(600);
  const vues = ['bienvenue', 'compte/inscription', 'legal/confidentialite'];
  const auditer = async (v, preparer = null) => {
    await p.goto(`${B}/#/${v}`); await p.waitForTimeout(900);
    if (preparer) { await preparer(); v += ' (' + preparer.nom + ')'; }
    await p.addScriptTag({ path: AXE });
    const r = await p.evaluate(async () => (await window.axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] } })).violations
      .map((x) => ({ id: x.id, impact: x.impact, aide: x.help, n: x.nodes.length, exemples: x.nodes.slice(0, 3).map((n) => n.target.join(' ') + ' :: ' + (n.failureSummary || '').split('\n').slice(1, 2).join(' ')) })));
    rapport[`${schema}:${v}`] = r;
  };
  for (const v of vues) await auditer(v);
  if (schema === 'light') {
    seanceDuJour = await p.evaluate(async () => {
      const f = (m, u, b) => fetch(u, { method: m, headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: b ? JSON.stringify(b) : undefined });
      await f('POST', '/api/inscription', { nom: 'Audit Essai', courriel: 'audit@exemple.test', motDePasse: 'motdepasse1', conditions: true });
      await f('PUT', '/api/profil', { profil: { fuseau: 'America/Toronto', niveau: 'intermediaire', sports: ['course'], jours: [1, 3, 6], configure: true } });
      // Jours d'entraînement choisis pour qu'une séance tombe aujourd'hui (date du serveur, fuseau du profil).
      const auj = (await (await f('GET', '/api/plan')).json()).aujourdhui;
      const js = (new Date(`${auj}T12:00:00Z`).getUTCDay() + 6) % 7;
      const jours = [...new Set([js, (js + 2) % 7, (js + 4) % 7])].sort();
      const rp = await (await f('POST', '/api/plan', { cle: 'a1', questionnaire: { objectif: '5k', niveau: 'intermediaire', frequence: '3-4', plusLongueMin: 45, jours, jourLong: (js + 4) % 7, debut: auj, duree: 'annee', objectifTemps: 1680, performance: { distanceM: 10000, tempsS: 3600 } } })).json();
      if (!rp.plan) throw new Error('plan d’audit : ' + JSON.stringify(rp) + ' ' + auj);
      const plan = rp.plan;
      // Parcours d'essai avec altitudes : profil et colonne « Pente » du plan de course.
      const seg = [];
      for (let d = 0; d <= 5000; d += 20) seg.push({ lat: 45.5 + d / 111195, lon: -73.58, alt: d <= 1000 ? 40 : d <= 2000 ? 40 + (d - 1000) * 0.04 : 80 });
      await f('POST', '/api/parcours', { nom: 'Parcours vallonné (audit)', origine: 'gpx', segments: [seg] });
      return plan.semaines.flatMap((w) => w.seances).find((x) => x.date === auj && x.type !== 'competition')?.id || null;
    });
  } else {
    await p.evaluate(async () => { await fetch('/api/connexion', { method: 'POST', headers: { 'X-Runax': '1', 'Content-Type': 'application/json' }, body: JSON.stringify({ courriel: 'audit@exemple.test', motDePasse: 'motdepasse1' }) }); });
  }
  await p.reload(); await p.waitForTimeout(800);
  for (const v of ['accueil', 'entrainement', 'club', 'vous', 'segments', 'reglages', 'reglages/notifications', 'reglages/apparence', 'progression', 'seances', 'appareils', 'coaching', 'assistant', 'enregistrer', 'aide', 'essai-terrain', 'historique', 'decouvrir', 'objectif', 'bilan', 'seances/perso/nouvelle', 'plan/suivi', 'plan-course', 'cartes']) await auditer(v);
  const denivele = async () => {
    const val = await p.locator('#pc-parcours option', { hasText: 'Parcours vallonné (audit)' }).getAttribute('value');
    await p.locator('#pc-parcours').selectOption(val);
    await p.waitForSelector('[data-profil]');
  };
  denivele.nom = 'dénivelé';
  await auditer('plan-course', denivele);
  // Point de forme avant la séance du jour : formulaire, puis suggestion affichée.
  if (!seanceDuJour) throw new Error('Plan d’audit sans séance aujourd’hui : point de forme non audité.');
  await auditer(`entrainement/seance/${seanceDuJour}`);
  const forme = async () => {
    for (const [q, v] of [['sommeil', 'mal'], ['energie', 'moyenne'], ['jambes', 'raides'], ['douleur', 'aucune']]) await p.locator(`[data-point-forme] input[name=${q}][value=${v}]`).check({ force: true });
    await p.getByRole('button', { name: 'Voir la suggestion' }).click();
    await p.waitForSelector('[data-suggestion]');
  };
  forme.nom = 'point de forme';
  await auditer(`entrainement/seance/${seanceDuJour}`, forme);
  await ctx.close();
}
writeFileSync(SORTIE, JSON.stringify(rapport, null, 1));
const total = Object.values(rapport).reduce((s, v) => s + v.length, 0);
console.log(`écrans audités : ${Object.keys(rapport).length}, règles en échec (cumul) : ${total}`);
await br.close(); sv.kill(); rmSync(D, { recursive: true, force: true });
process.exitCode = total ? 1 : 0;
