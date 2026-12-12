function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

const LIBELLES = { debutant: "Débutant", intermediaire: "Intermédiaire", avance: "Avancé" };

export function monterQuestionnaire(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const etapes = [...root.querySelectorAll("[data-etape]")];
  const panneaux = [...root.querySelectorAll("[data-panneau]")];
  const objectif = q(root, "[data-objectif]");
  const direct = q(root, "[data-direct]");
  const recap = q(root, "[data-recap]");
  let etape = 1;

  function valeurRadio(attribut) {
    return [...root.querySelectorAll(`[${attribut}]`)].find((r) => r.checked)?.value || "";
  }
  function jours() {
    return [...root.querySelectorAll("[data-jour]:checked")].map((c) => Number(c.value));
  }
  function montrer(n) {
    etape = n;
    for (const bouton of etapes) bouton.classList.toggle("is-on", Number(bouton.dataset.etape) === n);
    for (const panneau of panneaux) panneau.hidden = Number(panneau.dataset.panneau) !== n;
    if (n >= 3) remplirJourLong();
    if (n === 4) peindreRecap();
  }
  function remplirObjectifs() {
    const id = valeurRadio("data-discipline") || "route";
    const modele = deps.modeles[id];
    objectif.replaceChildren();
    for (const item of modele?.objectifs || []) {
      const option = document.createElement("option");
      option.value = item.id;
      option.textContent = item.libelle;
      objectif.append(option);
    }
  }
  function reponses() {
    return {
      discipline: valeurRadio("data-discipline"),
      niveau: q(root, "[data-niveau]").value,
      objectif: objectif.value,
      jours: jours(),
      jourLong: Number(q(root, "[data-jour-long]")?.value),
      dateDebut: q(root, "[data-date]").value,
      semaines: Number(q(root, "[data-semaines]").value),
    };
  }
  function remplirJourLong() {
    const select = q(root, "[data-jour-long]");
    if (!select) return;
    const choisi = select.value;
    const noms = ["", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];
    select.replaceChildren();
    for (const jour of jours()) {
      const option = document.createElement("option");
      option.value = String(jour);
      option.textContent = noms[jour];
      select.append(option);
    }
    if ([...select.options].some((option) => option.value === choisi)) select.value = choisi;
    else if ([...select.options].some((option) => option.value === "6")) select.value = "6";
  }
  function peindreRecap() {
    const r = reponses();
    const modele = deps.modeles[r.discipline];
    const obj = modele?.objectifs?.find((o) => o.id === r.objectif);
    texte(
      recap,
      `${modele?.libelle || "—"} · ${obj?.libelle || "—"} · ${LIBELLES[r.niveau] || "—"} · ${r.jours.length} jours · sortie longue le jour ${r.jourLong || "—"} · ${r.semaines} semaines à partir du ${deps.formaterDate(r.dateDebut) || "—"}. Modèle d'exemple.`,
    );
  }

  remplirObjectifs();
  remplirJourLong();
  for (const caseJour of root.querySelectorAll("[data-jour]")) {
    caseJour.addEventListener("change", remplirJourLong);
  }
  for (const radio of root.querySelectorAll("[data-discipline]")) {
    radio.addEventListener("change", remplirObjectifs);
  }
  for (const bouton of etapes) {
    bouton.addEventListener("click", () => montrer(Number(bouton.dataset.etape)));
  }
  q(root, "[data-action='suivant']")?.addEventListener("click", () => montrer(Math.min(4, etape + 1)));
  q(root, "[data-action='precedent']")?.addEventListener("click", () => montrer(Math.max(1, etape - 1)));

  q(root, "[data-form]").addEventListener("submit", (event) => {
    event.preventDefault();
    const saisie = reponses();
    const plan = deps.genererPlan(deps.modeles, saisie);
    if (!plan.ok) {
      texte(direct, plan.erreurs.join(" "));
      return;
    }
    if (!q(root, "[data-consentement]").checked) {
      texte(direct, "Cochez le consentement pour enregistrer le plan sur cet appareil.");
      return;
    }
    const tempsRecent = q(root, "[data-temps-recent]")?.value?.trim();
    const distanceRecente = Number(q(root, "[data-distance-recente]")?.value);
    let allureEstimee = null;
    if (tempsRecent && deps.resoudreEffort && distanceRecente > 0) {
      const effort = deps.resoudreEffort({ distanceKm: distanceRecente, temps: tempsRecent, allure: "" });
      if (effort.ok) {
        allureEstimee = {
          estimation: true,
          distanceKm: distanceRecente,
          allureParKm: effort.allureParKm,
          libelle: deps.formaterDuree(effort.allureParKm),
        };
      }
    }
    deps.stockage.donnerConsentement(new Date().toISOString());
    const ecrit = deps.stockage.ecrire("plan", {
      ...plan,
      allureEstimee,
      genereLe: new Date().toISOString(),
    });
    if (!ecrit.ok) {
      texte(direct, ecrit.erreur);
      return;
    }
    texte(
      direct,
      `Plan enregistré sur cet appareil. ${plan.mention} Du ${deps.formaterDate(plan.dateDebut)} au ${deps.formaterDate(plan.dateFin)}.`,
    );
    const lien = q(root, "[data-lien]");
    if (lien) lien.hidden = false;
  });
  montrer(1);
}
