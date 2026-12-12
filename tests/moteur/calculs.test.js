import assert from "node:assert/strict";
import { test } from "node:test";
import {
  MILLE_KM,
  RIEGEL_EXPOSANT,
  analyserDuree,
  formaterDuree,
  formaterDureeParlee,
  formaterChronoMs,
  formaterNombre,
  kmVersMilles,
  resoudreEffort,
  passages,
  riegel,
  predictionsRiegel,
  vitesseKmh,
} from "../../theme/assets/moteur-calculs.js";

test("10 km en 45:00 donne 4:30/km et 13,33 km/h", () => {
  const r = resoudreEffort({ distanceKm: 10, temps: "0:45:00", allure: "" });
  assert.equal(r.ok, true);
  assert.equal(r.source, "temps");
  assert.equal(Math.round(r.allureParKm), 270);
  assert.equal(formaterDuree(r.allureParKm), "4:30");
  assert.equal(formaterDuree(r.secondes), "45:00");
  assert.equal(formaterNombre(r.vitesseKmh, 2), "13,33");
  assert.equal(vitesseKmh(10, 45 * 60), 10 / 0.75);
});

test("l'allure saisie prime sur le temps visé", () => {
  const r = resoudreEffort({ distanceKm: 10, temps: "0:50:00", allure: "4:30" });
  assert.equal(r.source, "allure");
  assert.equal(formaterDuree(r.secondes), "45:00");
});

test("1 500 m en 4:00", () => {
  const r = resoudreEffort({ distanceKm: 1.5, temps: "4:00" });
  assert.equal(formaterDuree(r.allureParKm), "2:40");
  assert.equal(formaterNombre(r.vitesseKmh, 2), "22,50");
});

test("marathon en 3:00:00", () => {
  const r = resoudreEffort({ distanceKm: 42.195, temps: "3:00:00" });
  assert.equal(r.secondes, 3 * 3600);
  assert.ok(r.allureParKm > 250 && r.allureParKm < 270);
});

test("passages du 10 km, du 1 500 m et du marathon", () => {
  const dix = passages(10, 270, "km");
  assert.equal(dix.length, 10);
  assert.equal(dix[0].libelle, "1 km");
  assert.equal(formaterDuree(dix[9].secondes), "45:00");

  const quinze = passages(1.5, 160, "km");
  assert.equal(quinze[0].libelle, "200 m");
  assert.equal(quinze.at(-1).libelle, "1,5 km");

  const marathon = passages(42.195, 18000 / 42.195, "km");
  assert.equal(marathon.at(-1).libelle, "Marathon");
  assert.equal(marathon.some((p) => p.libelle === "Semi-marathon"), false);
});

test("conversion au mille terrestre", () => {
  assert.equal(MILLE_KM, 1.609344);
  const r = resoudreEffort({ distanceKm: 10, allure: "5:00" });
  assert.equal(Math.round(r.distanceMilles * 1000) / 1000, Math.round(kmVersMilles(10) * 1000) / 1000);
  assert.equal(formaterDuree(r.allureParMille), "8:03");
  const mi = passages(10, 300, "mi");
  assert.equal(mi[0].libelle, "1 mi");
  assert.ok(mi.at(-1).libelle.includes("mi"));
});

test("Riegel : 10 km en 40:00 vers le semi et le marathon", () => {
  assert.equal(RIEGEL_EXPOSANT, 1.06);
  const semi = riegel({ distanceRefKm: 10, tempsRefSecondes: 2400, distanceCibleKm: 21.0975 });
  const marathon = riegel({ distanceRefKm: 10, tempsRefSecondes: 2400, distanceCibleKm: 42.195 });
  assert.equal(semi.estimation, true);
  assert.equal(semi.secondes, 5295);
  assert.equal(marathon.secondes, 11040);
  assert.ok(marathon.secondesExactes > 2400 * (42.195 / 10));
  const preds = predictionsRiegel(10, 2400);
  assert.equal(preds.find((p) => p.km === 10), undefined);
  assert.equal(preds.find((p) => p.libelle === "Marathon").secondes, 11040);
});

test("durées refusées ou parlées", () => {
  assert.equal(analyserDuree(""), null);
  assert.equal(analyserDuree("abc"), null);
  assert.equal(analyserDuree("4:60"), null);
  assert.equal(analyserDuree("1:30:00"), 5400);
  assert.equal(analyserDuree("90:00"), 5400);
  assert.equal(formaterDureeParlee(0), "0 seconde");
  assert.equal(formaterDureeParlee(45 * 60), "45 minutes");
  assert.equal(formaterDureeParlee(3661), "1 heure et 1 minute et 1 seconde");
  assert.equal(formaterChronoMs(125400).texte, "02:05.4");
  assert.equal(resoudreEffort({ distanceKm: 0, temps: "10:00" }).ok, false);
});
