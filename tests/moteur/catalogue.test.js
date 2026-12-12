import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  CATEGORIES,
  aSuivre,
  chapitresDe,
  filtrerCours,
  filtrerVideos,
  normaliser,
  trierVideos,
} from "../../theme/assets/moteur-catalogue.js";
import { indicateursExemple, GPS_EXEMPLE } from "../../theme/assets/moteur-exemple.js";
import { creerStockage, resumeGps } from "../../theme/assets/moteur-stockage.js";

function memoire() {
  const map = new Map();
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
  };
}

test("recherche insensible aux accents et filtre de catégorie", async () => {
  const doc = JSON.parse(
    await readFile(new URL("../../content/videos/catalogue.json", import.meta.url), "utf8"),
  );
  assert.equal(doc.videos.length, 36);
  assert.equal(new Set(doc.videos.map((v) => v.categorie)).size, CATEGORIES.length);
  assert.equal(normaliser("Côtes"), "cotes");
  const cotes = filtrerVideos(doc.videos, { texte: "cotes" });
  assert.ok(cotes.some((v) => v.id === "44353"));
  const trail = filtrerVideos(doc.videos, { categorie: "trail" });
  assert.equal(trail.length, 6);
  assert.equal(filtrerVideos(doc.videos, { texte: "zzzz-rien" }).length, 0);
  const tries = trierVideos(doc.videos, "categorie");
  assert.equal(tries[0].categorie <= tries.at(-1).categorie, true);
  const suite = aSuivre(doc.videos, "719", 5);
  assert.equal(suite.length, 5);
  assert.equal(suite.some((v) => v.id === "719"), false);
  assert.equal(suite.every((v) => v.categorie === "trail"), true);
  assert.equal(chapitresDe(doc.videos[0]).every((c) => c.statut === "à produire"), true);
  for (const video of doc.videos) {
    assert.equal(video.url.includes("youtube"), false);
    assert.match(video.url, /^https:\/\/mixkit\.co\/free-stock-video\//);
    assert.equal(video.statut, "Vidéo RUNAX à produire");
  }
});

test("filtre des cours sans inventer de leçon rédigée", async () => {
  const doc = JSON.parse(
    await readFile(new URL("../../content/cours/catalogue.json", import.meta.url), "utf8"),
  );
  assert.equal(filtrerCours(doc.cours, { discipline: "piste" }).length, 1);
  assert.equal(filtrerCours(doc.cours, { niveau: "debutant" }).length, 4);
  const steeple = doc.cours.find((c) => c.id === "steeple");
  assert.equal(steeple.lecons.length, 9);
  assert.match(steeple.fondateur, /Alexandre Ben Amor/);
  assert.match(steeple.fondateur, /athlète international/);
  assert.equal(/olympique|Malek|Méditerranée|20 fois/i.test(JSON.stringify(doc)), false);
});

test("consentement, effacement et résumé GPS sans coordonnées", () => {
  const stock = creerStockage(memoire());
  assert.equal(stock.ecrire("plan", { ok: true }).ok, false);
  stock.donnerConsentement("2026-12-12");
  assert.equal(stock.ecrire("plan", { ok: true, mention: "exemple" }).ok, true);
  assert.equal(stock.lire("plan").ok, true);
  const resume = resumeGps(
    {
      format: "gpx",
      distanceMetres: 1000,
      dureeSecondes: 300,
      denivelePositifMetres: 12,
      allureSecondesParKm: 300,
      points: [{ lat: 45, lon: -73 }],
    },
    "sortie.gpx",
  );
  assert.equal("points" in resume, false);
  assert.equal("lat" in resume, false);
  stock.ecrire("gpsResume", resume);
  stock.effacerDonnees();
  assert.equal(stock.lire("plan"), null);
  assert.equal(stock.consentement(), true);
  stock.retirerConsentement();
  assert.equal(stock.consentement(), false);
});

test("les indicateurs d'exemple sont tous marqués exemple", () => {
  const indicateurs = indicateursExemple();
  assert.equal(indicateurs.exemple, true);
  assert.ok(indicateurs.records.every((r) => r.exemple === true));
  assert.equal(GPS_EXEMPLE.exemple, true);
  assert.equal(GPS_EXEMPLE.distanceMetres, 7420);
});
