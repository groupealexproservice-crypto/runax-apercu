import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { test } from "node:test";
import {
  EXEMPLE_REPONSES,
  MENTION_PLAN,
  dateLocaleISO,
  formaterDate,
  genererPlan,
  appliquerReport,
  blocsDe,
  definirStatut,
  marquerSeance,
  proposerReport,
  resumeSemaineCourante,
  statutSemaine,
  syntheseProgression,
} from "../../theme/assets/moteur-plans.js";

async function modeles() {
  const lire = (nom) =>
    readFile(new URL(`../../content/plans/${nom}.json`, import.meta.url), "utf8").then(JSON.parse);
  return { route: await lire("route"), piste: await lire("piste"), trail: await lire("trail") };
}

test("l'exemple route reproduit la structure de la maquette", async () => {
  const plan = genererPlan(await modeles(), EXEMPLE_REPONSES);
  assert.equal(plan.ok, true);
  assert.equal(plan.mention, MENTION_PLAN);
  assert.match(plan.avertissement, /professionnel de la santé/);
  assert.equal(plan.semainesDetail.length, 4);
  assert.equal(plan.dateDebut, "2027-01-04");
  assert.equal(plan.dateFin, "2027-01-31");
  assert.equal(formaterDate(plan.dateDebut), "4 janvier 2027");
  const soir = new Date(2027, 0, 4, 22, 30, 0);
  assert.equal(dateLocaleISO(soir), "2027-01-04");

  const titres = (semaine) => semaine.jours.filter((j) => !j.repos).map((j) => j.titre);
  assert.deepEqual(titres(plan.semainesDetail[0]), [
    "Footing",
    "Renforcement",
    "Fractionné",
    "Sortie longue",
    "Footing",
  ]);
  assert.deepEqual(titres(plan.semainesDetail[1]), [
    "Footing",
    "Renforcement",
    "Seuil",
    "Sortie longue",
    "Footing",
  ]);
  assert.deepEqual(titres(plan.semainesDetail[2]), [
    "Côtes",
    "Footing",
    "Fractionné",
    "Sortie longue",
    "Mobilité",
  ]);
  assert.deepEqual(titres(plan.semainesDetail[3]), [
    "Footing",
    "Renforcement",
    "Fartlek",
    "Test",
    "Footing",
  ]);

  const s1 = plan.semainesDetail[0];
  assert.equal(s1.cycle, "Reprise");
  assert.equal(s1.jours[0].titre, "Repos");
  assert.equal(s1.jours[4].titre, "Repos");
  assert.equal(s1.jours[1].minutes, 40);
  assert.equal(s1.jours[3].cle, true);
  assert.equal(plan.semainesDetail[3].allegee, true);
  assert.equal(plan.semainesDetail[2].allegee, false);

  const minutes = (semaine) => semaine.jours.reduce((t, j) => t + j.minutes, 0);
  assert.ok(minutes(plan.semainesDetail[3]) < minutes(plan.semainesDetail[2]));
  assert.equal(statutSemaine(s1, "2027-01-04"), "En cours");
  assert.equal(statutSemaine(s1, "2026-12-01"), "À venir");
  assert.equal(statutSemaine(plan.semainesDetail[3], "2027-02-01"), "Terminée");
});

test("huit semaines : allègement aux semaines 4 et 8, puis une légère progression", async () => {
  const plan = genererPlan(await modeles(), { ...EXEMPLE_REPONSES, semaines: 8 });
  assert.equal(plan.semainesDetail[3].allegee, true);
  assert.equal(plan.semainesDetail[7].allegee, true);
  assert.equal(plan.semainesDetail[4].cycle, "Reprise");
  const footingS1 = plan.semainesDetail[0].jours.find((j) => j.titre === "Footing" && !j.repos);
  const footingS5 = plan.semainesDetail[4].jours.find((j) => j.titre === "Footing" && !j.repos);
  assert.equal(footingS1.minutes, 40);
  assert.equal(footingS5.minutes, 42);
});

test("le niveau plafonne les séances et une séance clé manquée se reporte", async () => {
  const base = await modeles();
  const debutant = genererPlan(base, { ...EXEMPLE_REPONSES, niveau: "debutant" });
  assert.equal(debutant.semainesDetail[0].jours[1].minutes, 34);
  assert.equal(debutant.semainesDetail[0].jours.filter((j) => !j.repos).length, 4);
  const intermediaire = genererPlan(base, { ...EXEMPLE_REPONSES, jours: [1, 2, 3, 4, 5, 6, 7] });
  assert.equal(intermediaire.semainesDetail[0].jours.filter((j) => !j.repos).length, 5);
  const avance = genererPlan(base, { ...EXEMPLE_REPONSES, niveau: "avance", jours: [1, 2, 3, 4, 5, 6, 7] });
  assert.equal(avance.semainesDetail[0].jours.filter((j) => !j.repos).length, 6);
  const samedi = genererPlan(base, {
    ...EXEMPLE_REPONSES,
    niveau: "debutant",
    jours: [1, 2, 3, 4, 5, 6],
    jourLong: 6,
  });
  const sortie = samedi.semainesDetail[0].jours.find((j) => j.id === "longue");
  assert.equal(sortie.iso, 6);
  assert.equal(samedi.jourLong, 6);

  const plan = genererPlan(base, EXEMPLE_REPONSES);
  const cle = plan.semainesDetail[0].jours.find((j) => j.cle);
  const longue = plan.semainesDetail[0].jours.find((j) => j.id === "longue");
  assert.equal(longue.iso, 6);
  assert.equal(Math.abs(cle.iso - longue.iso) === 1, false);
  const somme = cle.blocs.reduce((total, bloc) => total + bloc.minutes, 0);
  assert.equal(somme, cle.minutes);
  const suivi = definirStatut(plan, cle.date, "manquee");
  const proposition = proposerReport(suivi, cle.date);
  assert.ok(proposition);
  const deplace = appliquerReport(suivi, cle.date);
  assert.equal(deplace.semainesDetail.flatMap((s) => s.jours).find((j) => j.date === cle.date).titre, "Reportée");
  assert.equal(
    deplace.semainesDetail.flatMap((s) => s.jours).some((j) => j.reporte && j.titre === cle.titre),
    true,
  );
});

test("piste, trail et saisies refusées", async () => {
  const base = await modeles();
  const piste = genererPlan(base, {
    discipline: "piste",
    niveau: "avance",
    objectif: "steeple",
    jours: [2, 4, 6],
    dateDebut: "2027-03-01",
    semaines: 4,
  });
  assert.equal(piste.ok, true);
  assert.equal(piste.objectifLibelle, "3 000 m steeple");
  assert.ok(piste.semainesDetail[0].jours.some((j) => j.titre === "Répétitions" && j.cle));
  const trail = genererPlan(base, {
    discipline: "trail",
    niveau: "intermediaire",
    objectif: "ultra",
    jours: [1, 3, 5, 6],
    dateDebut: "2027-06-07",
    semaines: 4,
  });
  assert.equal(trail.ok, true);
  assert.ok(trail.semainesDetail[2].jours.some((j) => j.titre === "Montées"));
  assert.equal(genererPlan(base, { ...EXEMPLE_REPONSES, discipline: "velo" }).ok, false);
  assert.equal(genererPlan(base, { ...EXEMPLE_REPONSES, jours: [1] }).ok, false);
  assert.equal(genererPlan(base, { ...EXEMPLE_REPONSES, dateDebut: "2027-13-40" }).ok, false);
});

test("une séance cochée reste dans le plan local", async () => {
  const plan = genererPlan(await modeles(), EXEMPLE_REPONSES);
  const date = plan.semainesDetail[0].jours[1].date;
  const suivi = marquerSeance(plan, date, true);
  assert.equal(suivi.faites[date], true);
  const resume = resumeSemaineCourante(suivi, "2027-01-06");
  assert.equal(resume.seancesFaites, 1);
  assert.equal(resume.seancesPrevues, 5);
  assert.equal(marquerSeance(suivi, date, false).faites[date], undefined);
  const bilan = syntheseProgression(suivi, "2027-01-06");
  assert.equal(bilan.seancesFaites, 1);
  assert.equal(bilan.modeleExemple, true);
  assert.equal(blocsDe({ repos: true, minutes: 0 }).length, 0);
});
