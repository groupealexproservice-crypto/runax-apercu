import assert from "node:assert/strict";
import { readdir, readFile } from "node:fs/promises";
import { test } from "node:test";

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
