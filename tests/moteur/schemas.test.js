import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { test } from "node:test";

const racine = fileURLToPath(new URL("../..", import.meta.url));

const sections = [
  "moteur-chrono",
  "moteur-intervalles",
  "moteur-allure",
  "moteur-gps-exemple",
  "moteur-plan-questionnaire",
  "moteur-plan-calendrier",
  "moteur-videotheque",
  "moteur-video",
  "moteur-cours-catalogue",
  "moteur-cours-detail",
  "moteur-tableau-de-bord",
];

test("chaque section a un schéma Shopify valide", async () => {
  for (const nom of sections) {
    const source = await readFile(new URL(`../../theme/sections/${nom}.liquid`, import.meta.url), "utf8");
    const debut = source.indexOf("{% schema %}");
    const fin = source.indexOf("{% endschema %}");
    assert.ok(debut > 0 && fin > debut, nom);
    const schema = JSON.parse(source.slice(debut + "{% schema %}".length, fin));
    assert.ok(schema.name && schema.name.length <= 25, nom);
    assert.ok(Array.isArray(schema.settings), nom);
    assert.ok(schema.presets?.length, nom);
    assert.equal(schema.settings.some((s) => s.id === "ancre"), true, nom);
    assert.equal(/youtube|olympique/i.test(source), false, nom);
  }
});

test("les modules d'interface se chargent sans toucher au DOM", async () => {
  const dossier = new URL("../../theme/assets/", import.meta.url);
  const fichiers = (await readdir(dossier)).filter((nom) => nom.startsWith("moteur-") && nom.endsWith(".js"));
  assert.ok(fichiers.length >= 15);
  for (const nom of fichiers) {
    const module = await import(new URL(nom, dossier));
    assert.equal(typeof module, "object");
  }
});

test("le fondateur s'appelle Alexandre Ben Amor, 12 fois champion de Tunisie", async () => {
  const textes = [];
  async function marcher(dossier) {
    const noms = await readdir(dossier, { withFileTypes: true });
    for (const entree of noms) {
      if (entree.name.startsWith(".")) continue;
      const chemin = join(dossier, entree.name);
      if (entree.isDirectory()) await marcher(chemin);
      else textes.push(await readFile(chemin, "utf8"));
    }
  }
  await marcher(join(racine, "content"));
  for (const dossier of ["assets", "sections", "snippets"]) {
    const noms = await readdir(join(racine, "theme", dossier));
    for (const nom of noms) {
      if (!nom.startsWith("moteur-")) continue;
      textes.push(await readFile(join(racine, "theme", dossier, nom), "utf8"));
    }
  }
  const page = await readFile(join(racine, "reference/maquette/fondateur.html"), "utf8");
  textes.push(page);
  const blob = textes.join("\n");
  assert.equal(/Malek/i.test(blob), false);
  assert.equal(/Méditerranée/i.test(blob), false);
  assert.equal(/20 fois/i.test(blob), false);
  assert.match(page, /12/);
  assert.match(page, /Alexandre Ben Amor/);
});

test("le contenu construit ne contient ni secret ni affirmation olympique", async () => {
  const noms = [
    "moteur-donnees-videos.json",
    "moteur-donnees-cours.json",
    "moteur-donnees-plans.json",
    "moteur-donnees-glossaire.json",
  ];
  for (const nom of noms) {
    const texte = await readFile(new URL(`../../theme/assets/${nom}`, import.meta.url), "utf8");
    assert.equal(/youtube|olympique|sk_live|api_key|password/i.test(texte), false, nom);
  }
});
