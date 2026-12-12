function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

export function monterAllure(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const form = q(root, "[data-form]");
  const distance = q(root, "[data-distance]");
  const custom = q(root, "[data-custom]");
  const customKm = q(root, "[data-custom-km]");
  const temps = q(root, "[data-temps]");
  const allure = q(root, "[data-allure-saisie]");
  const erreur = q(root, "[data-erreur]");
  const uniteBtns = [...root.querySelectorAll("[data-unite]")];
  let unite = "km";
  let courant = null;

  function distanceChoisie() {
    if (distance.value === "autre") return Number(customKm.value);
    return Number(distance.value);
  }

  function calculer() {
    const resultat = deps.resoudreEffort({
      distanceKm: distanceChoisie(),
      temps: temps.value,
      allure: allure.value,
    });
    if (!resultat.ok) {
      courant = null;
      texte(erreur, resultat.erreur);
      texte(q(root, "[data-allure]"), "—");
      texte(q(root, "[data-temps-res]"), "—");
      texte(q(root, "[data-vitesse]"), "—");
      q(root, "[data-passages]").replaceChildren();
      q(root, "[data-predictions]").replaceChildren();
      return;
    }
    courant = resultat;
    texte(erreur, "");
    texte(q(root, "[data-allure]"), deps.formaterDuree(resultat.allureParKm));
    texte(q(root, "[data-temps-res]"), deps.formaterDuree(resultat.secondes));
    texte(q(root, "[data-vitesse]"), deps.formaterNombre(resultat.vitesseKmh, 2));
    texte(
      q(root, "[data-milles]"),
      `${deps.formaterNombre(resultat.distanceMilles, 2)} milles · allure ${deps.formaterDuree(resultat.allureParMille)} / mille · ${deps.formaterNombre(resultat.vitesseMph, 2)} mph`,
    );
    peindrePassages();
    peindrePredictions(resultat);
  }

  function peindrePassages() {
    const corps = q(root, "[data-passages]");
    corps.replaceChildren();
    if (!courant) return;
    for (const passage of deps.passages(courant.distanceKm, courant.allureParKm, unite)) {
      const tr = document.createElement("tr");
      const a = document.createElement("td");
      const b = document.createElement("td");
      a.textContent = passage.libelle;
      b.textContent = deps.formaterDuree(passage.secondes);
      tr.append(a, b);
      corps.append(tr);
    }
  }

  function peindrePredictions(resultat) {
    const corps = q(root, "[data-predictions]");
    corps.replaceChildren();
    for (const prediction of deps.predictionsRiegel(resultat.distanceKm, resultat.secondes)) {
      const tr = document.createElement("tr");
      const a = document.createElement("td");
      const b = document.createElement("td");
      a.textContent = prediction.libelle;
      b.textContent = `${deps.formaterDuree(prediction.secondes)} · estimation`;
      tr.append(a, b);
      corps.append(tr);
    }
  }

  distance.addEventListener("change", () => {
    const autre = distance.value === "autre";
    custom.hidden = !autre;
    calculer();
  });
  form.addEventListener("submit", (event) => {
    event.preventDefault();
    calculer();
  });
  for (const bouton of uniteBtns) {
    bouton.addEventListener("click", () => {
      unite = bouton.dataset.unite;
      for (const autre of uniteBtns) autre.setAttribute("aria-pressed", String(autre === bouton));
      peindrePassages();
    });
  }
  const glossaire = q(root, "[data-glossaire]");
  if (glossaire && Array.isArray(deps.glossaire)) {
    for (const entree of deps.glossaire) {
      const details = document.createElement("details");
      const summary = document.createElement("summary");
      const p = document.createElement("p");
      summary.textContent = entree.terme;
      p.textContent = entree.definition;
      details.append(summary, p);
      glossaire.append(details);
    }
  }
  calculer();
}
