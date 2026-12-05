// Thème « Zénith » (sombre) et « Menthe » (clair) : accessibilité (WCAG 2.1 AA) vérifiables sans navigateur : contraste des couleurs de
// texte, tailles des cibles tactiles, repère <main>, tableaux qui ne débordent pas à 390 px.
// L'audit navigateur (axe-core, 390 × 844) complète ces tests ; il ne remplace pas un essai au lecteur d'écran.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const RACINE = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const css = readFileSync(path.join(RACINE, 'web', 'css', 'app.css'), 'utf8');
// Deux jeux de jetons : :root (Zénith, sombre, par défaut) et :root[data-theme="clair"] (Menthe).
const bloc = (sel) => { const i = css.indexOf(`${sel} {`); assert.ok(i >= 0, `bloc ${sel} trouvé`); return css.slice(i, css.indexOf('}', i)); };
const THEMES = { zenith: () => bloc(':root'), menthe: () => bloc(':root[data-theme="clair"]') };
const jetonDe = (texte, nom) => texte.match(new RegExp(`--${nom}:\\s*(#[0-9a-fA-F]{6})`))?.[1];
function luminance(h) {
  const c = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255).map((x) => (x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
const contraste = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const [nomTheme, lireBloc] of Object.entries(THEMES)) {
  test(`contraste (${nomTheme}) : chaque couleur de texte atteint 4,5:1 sur les fonds du thème`, () => {
    const b = lireBloc();
    const jeton = (nom) => { const v = jetonDe(b, nom); assert.ok(v, `--${nom} défini dans ${nomTheme}`); return v; };
    const fonds = ['surface', 'fond', 'surface-2'].map(jeton);
    for (const t of ['titre', 'texte', 'doux', 'discret', 'primaire', 'danger', 'succes', 'ambre', 'jade', 'violet', 'corail']) {
      for (const f of fonds) assert.ok(contraste(jeton(t), f) >= 4.5, `${nomTheme} --${t} (${jeton(t)}) sur ${f} : ${contraste(jeton(t), f).toFixed(2)}:1`);
    }
    // Texte des boutons pleins : --sur-primaire sur l'accent, blanc sur le rouge d'alerte.
    assert.ok(contraste(jeton('sur-primaire'), jeton('primaire')) >= 4.5, `${nomTheme} --sur-primaire sur --primaire`);
    assert.ok(contraste('#ffffff', jeton('danger-plein')) >= 4.5, `${nomTheme} blanc sur --danger-plein`);
    // Texte sur les pastilles de couleur (phases, guidage) : --sur-accent.
    for (const t of ['primaire', 'jade', 'violet', 'corail', 'menthe', 'cyan', 'soleil']) assert.ok(contraste(jeton('sur-accent'), jeton(t)) >= 4.5, `${nomTheme} --sur-accent sur --${t}`);
  });
}

test('mouvement réduit : toutes les animations et transitions sont coupées', () => {
  assert.match(css, /@media \(prefers-reduced-motion: reduce\) \{ \*, \*::before, \*::after \{ animation: none !important; transition: none !important; \} \}/);
});

test('aucune ressource externe dans le thème (polices et images locales)', () => {
  assert.doesNotMatch(css, /@import|url\(\s*["']?https?:/);
});

test('cibles tactiles : boutons, puces, onglets et icônes d’au moins 44 px', () => {
  const regle = (sel) => css.split('\n').filter((l) => l.startsWith(sel + ' {') || l.startsWith(sel + ' { '));
  const hauteurs = (sel) => regle(sel).flatMap((l) => [...l.matchAll(/(?:min-height|height|width):\s*(\d+)px/g)].map((m) => Number(m[1])));
  for (const sel of ['.btn-icone', '.banniere .btn-icone', '.galerie figure .btn-icone', '.puce', '.btn.petit', '.lien-btn', '.segment a, .segment button']) {
    const h = hauteurs(sel);
    assert.ok(h.length, `règle ${sel} trouvée`);
    for (const v of h) assert.ok(v >= 44, `${sel} : ${v}px`);
  }
  assert.match(css, /input\[type=checkbox\], input\[type=radio\] \{ width: 22px; height: 22px;/);
});

test('structure : repère <main>, pas d’annonce de l’écran entier, titre focalisé au changement d’écran', () => {
  const html = readFileSync(path.join(RACINE, 'web', 'index.html'), 'utf8');
  assert.match(html, /<main id="app">/);
  assert.doesNotMatch(html, /id="app" aria-live/);
  const main = readFileSync(path.join(RACINE, 'web', 'js', 'main.mjs'), 'utf8');
  assert.match(main, /h1\.focus\(\{ preventScroll: true \}\)/);
});

test('390 px : les enfants de la grille et les tableaux ne forcent pas la largeur', () => {
  assert.match(css, /\.contenu > \* \{ min-width: 0; \}/);
  assert.match(css, /\.tableau \{[^}]*table-layout: fixed;[^}]*overflow-wrap: anywhere;/);
});

test('390 px : une ligne titre + étiquette (ex. prix et taxes) passe à la ligne au lieu de déborder', () => {
  assert.match(css, /\.ligne\.espace \{[^}]*flex-wrap: wrap;/);
});
