import assert from "node:assert/strict";
import { test } from "node:test";
import {
  avancer,
  avancerSequence,
  annonceIntervalle,
  arreter,
  demarrer,
  demarrerSequence,
  etatPret,
  libellePhase,
  progression,
} from "../../theme/assets/moteur-intervalles.js";

test("un effort de 3 secondes dure 3 tics avant la transition", () => {
  let etat = demarrer({ effort: 3, recup: 0, repetitions: 1 });
  assert.equal(etat.restant, 3);
  etat = avancer(etat, 1).etat;
  assert.equal(etat.phase, "effort");
  assert.equal(etat.restant, 2);
  etat = avancer(etat, 1).etat;
  assert.equal(etat.restant, 1);
  const fin = avancer(etat, 1);
  assert.equal(fin.etat.phase, "termine");
  assert.equal(fin.etat.actif, false);
  assert.ok(fin.evenements.includes("termine"));
});

test("la récupération est sautée sur la dernière répétition", () => {
  const debut = demarrer({ effort: 2, recup: 1, repetitions: 2 });
  const course = avancer(debut, 2);
  assert.equal(course.etat.phase, "recup");
  assert.equal(course.etat.rep, 1);
  assert.equal(course.etat.restant, 1);
  const suivant = avancer(course.etat, 1);
  assert.equal(suivant.etat.phase, "effort");
  assert.equal(suivant.etat.rep, 2);
  assert.equal(suivant.etat.restant, 2);
  const fin = avancer(suivant.etat, 2);
  assert.equal(fin.etat.phase, "termine");
});

test("récupération nulle enchaîne les efforts", () => {
  const debut = demarrer({ effort: 1, recup: 0, repetitions: 2 });
  const milieu = avancer(debut, 1);
  assert.equal(milieu.etat.phase, "effort");
  assert.equal(milieu.etat.rep, 2);
  assert.equal(avancer(milieu.etat, 1).etat.phase, "termine");
});

test("une séance en blocs enchaîne les étapes", () => {
  const etat = demarrerSequence([
    { libelle: "Échauffement", secondes: 2 },
    { libelle: "Effort", secondes: 1 },
  ]);
  assert.equal(etat.libelle, "Échauffement");
  const milieu = avancerSequence(etat, 2);
  assert.equal(milieu.etat.libelle, "Effort");
  assert.equal(milieu.etat.restant, 1);
  assert.equal(avancerSequence(milieu.etat, 1).etat.phase, "termine");
  assert.equal(demarrerSequence([]), null);
});

test("une durée décimale est arrondie, une saisie vide reprend la valeur de départ", () => {
  assert.equal(etatPret({ effort: 45.6 }).effort, 46);
  assert.equal(etatPret({ effort: 0 }).effort, 1);
  assert.equal(etatPret({ effort: "" }).effort, 60);
  assert.equal(etatPret({ recup: 1.2 }).recup, 1);
});

test("arrêt, prêt et progression", () => {
  const pret = etatPret({ effort: 60, recup: 90, repetitions: 8 });
  assert.equal(pret.phase, "pret");
  assert.equal(pret.rep, 0);
  assert.equal(libellePhase(pret.phase), "Prêt");
  assert.match(annonceIntervalle(pret), /8 répétitions/);
  const cours = demarrer({ effort: 10, recup: 10, repetitions: 4 });
  const stop = arreter(cours);
  assert.equal(stop.phase, "arrete");
  assert.equal(avancer(stop, 5).etat.phase, "arrete");
  const milieu = avancer(cours, 5).etat;
  assert.ok(progression(milieu) > 40 && progression(milieu) < 60);
});
