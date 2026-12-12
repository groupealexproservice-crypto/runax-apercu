function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

export function monterCalendrier(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const zone = q(root, "[data-calendrier]");
  const direct = q(root, "[data-direct]");
  const badge = q(root, "[data-badge]");
  const titre = q(root, "[data-titre-plan]");
  let plan = deps.stockage.lire("plan");
  let enregistre = Boolean(plan?.ok);

  if (!enregistre) {
    plan = deps.genererPlan(deps.modeles, deps.EXEMPLE_REPONSES);
    texte(badge, "Exemple");
    badge.hidden = false;
  } else {
    texte(badge, "Enregistré sur cet appareil");
    badge.hidden = false;
  }

  function aujourdhui() {
    return new Date().toISOString().slice(0, 10);
  }

  function peindre() {
    texte(
      titre,
      `${plan.disciplineLibelle} · ${plan.objectifLibelle} · ${plan.niveauLibelle} · du ${deps.formaterDate(plan.dateDebut)} au ${deps.formaterDate(plan.dateFin)}`,
    );
    zone.replaceChildren();
    for (const semaine of plan.semainesDetail) {
      const article = document.createElement("article");
      article.className = "moteur-semaine";
      const header = document.createElement("header");
      const h = document.createElement("h3");
      const statut = document.createElement("span");
      h.textContent = `Semaine ${semaine.index} · ${semaine.cycle}${semaine.allegee ? " · allégée" : ""}`;
      statut.textContent = deps.statutSemaine(semaine, aujourdhui());
      header.append(h, statut);
      const jours = document.createElement("div");
      jours.className = "moteur-jours";
      for (const jour of semaine.jours) {
        const carte = document.createElement(jour.repos ? "div" : "label");
        carte.className = `moteur-jour${jour.cle ? " moteur-jour--cle" : ""}${jour.repos ? " moteur-jour--repos" : ""}`;
        const d = document.createElement("span");
        d.textContent = jour.jour;
        const b = document.createElement("b");
        b.textContent = jour.titre;
        const detail = document.createElement("small");
        detail.textContent = jour.repos ? jour.detail : `${jour.minutes} min · ${jour.detail}`;
        carte.append(d, b, detail);
        if (!jour.repos) {
          const coche = document.createElement("input");
          coche.type = "checkbox";
          coche.checked = Boolean(plan.faites?.[jour.date]);
          coche.setAttribute("aria-label", `Marquer ${jour.titre} du ${jour.date} comme faite`);
          coche.addEventListener("change", () => {
            if (!enregistre) {
              coche.checked = false;
              texte(direct, "Cet exemple n'est pas enregistré. Générez un plan et donnez votre consentement pour garder la progression.");
              return;
            }
            const suivant = deps.marquerSeance(plan, jour.date, coche.checked);
            const ecrit = deps.stockage.ecrire("plan", suivant);
            if (!ecrit.ok) {
              coche.checked = !coche.checked;
              texte(direct, "Le plan n'a pas été mis à jour : consentement manquant sur cet appareil.");
              return;
            }
            plan = suivant;
            texte(direct, coche.checked ? `${jour.titre} marquée faite, sur cet appareil.` : `${jour.titre} retirée.`);
          });
          carte.prepend(coche);
        }
        jours.append(carte);
      }
      article.append(header, jours);
      zone.append(article);
    }
  }

  peindre();
  if (!enregistre) {
    texte(direct, `${plan.mention} Aucun plan n'est enregistré sur cet appareil : ceci est l'exemple route, 10 km, à partir du 4 janvier 2027.`);
  }
}
