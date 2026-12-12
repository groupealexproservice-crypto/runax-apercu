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
    return deps.dateLocaleISO();
  }

  function peindre() {
    root.querySelectorAll("[data-report]").forEach((bouton) => bouton.remove());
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
      h.textContent = `Semaine ${semaine.index} · ${semaine.cycle}${semaine.phase ? ` · ${semaine.phase}` : ""}${semaine.allegee ? " · allégée" : ""}${semaine.serrees ? " · clé et sortie longue rapprochées" : ""}`;
      statut.textContent = deps.statutSemaine(semaine, aujourdhui());
      header.append(h, statut);
      const jours = document.createElement("div");
      jours.className = "moteur-jours";
      for (const jour of semaine.jours) {
        const carte = document.createElement("div");
        carte.className = `moteur-jour${jour.cle ? " moteur-jour--cle" : ""}${jour.repos ? " moteur-jour--repos" : ""}`;
        const d = document.createElement("span");
        d.textContent = jour.jour;
        const b = document.createElement("b");
        b.textContent = jour.titre;
        const detail = document.createElement("small");
        const etat = plan.faites?.[jour.date] ? " · faite" : plan.manquees?.[jour.date] ? " · manquée" : "";
        detail.textContent = jour.repos ? jour.detail : `${jour.minutes} min · ${jour.detail}${etat}`;
        carte.append(d, b, detail);
        if (!jour.repos && Array.isArray(jour.blocs)) {
          const liste = document.createElement("ul");
          for (const bloc of jour.blocs) {
            const li = document.createElement("li");
            li.textContent = `${bloc.libelle} · ${bloc.minutes} min`;
            liste.append(li);
          }
          carte.append(liste);
          const lancer = document.createElement("button");
          lancer.type = "button";
          lancer.className = "moteur-btn";
          lancer.textContent = "Minuteur";
          lancer.addEventListener("click", () => {
            if (!enregistre || !deps.stockage.consentement()) {
              texte(direct, "Enregistrez le plan avec le consentement pour envoyer la séance au minuteur.");
              return;
            }
            const ecrit = deps.stockage.ecrire("seanceActive", {
              titre: jour.titre,
              date: jour.date,
              etapes: deps.etapesMinuteur(jour.blocs),
              exemple: true,
            });
            texte(direct, ecrit.ok ? `${jour.titre} prête dans les intervalles. Modèle d'exemple.` : ecrit.erreur);
          });
          carte.append(lancer);
          const faite = document.createElement("button");
          faite.type = "button";
          faite.className = "moteur-btn";
          faite.textContent = "Faite";
          const manquee = document.createElement("button");
          manquee.type = "button";
          manquee.className = "moteur-btn";
          manquee.textContent = "Manquée";
          const poser = (statut) => {
            if (!enregistre) {
              texte(direct, "Cet exemple n'est pas enregistré. Le questionnaire permet de le garder sur cet appareil.");
              return;
            }
            const suivant = deps.definirStatut(plan, jour.date, statut);
            const ecrit = deps.stockage.ecrire("plan", suivant);
            if (!ecrit.ok) {
              texte(direct, "Consentement manquant : le suivi n'est pas enregistré.");
              return;
            }
            plan = suivant;
            peindre();
            root.querySelectorAll("[data-report]").forEach((bouton) => bouton.remove());
            const report = statut === "manquee" ? deps.proposerReport(plan, jour.date) : null;
            if (report) {
              texte(direct, `${jour.titre} manquée. Report proposé le ${report.vers}.`);
              const appliquer = document.createElement("button");
              appliquer.type = "button";
              appliquer.className = "moteur-btn moteur-btn--accent";
              appliquer.dataset.report = "1";
              appliquer.textContent = "Appliquer le report";
              appliquer.addEventListener("click", () => {
                const deplace = deps.appliquerReport(plan, jour.date);
                if (deplace === plan) {
                  appliquer.remove();
                  texte(direct, "Ce report n'est plus possible.");
                  return;
                }
                const sauve = deps.stockage.ecrire("plan", deplace);
                if (!sauve.ok) return;
                plan = deplace;
                peindre();
                texte(direct, "Séance clé déplacée dans le modèle d'exemple.");
              });
              direct.after(appliquer);
            } else {
              texte(direct, statut === "faite" ? `${jour.titre} notée faite sur cet appareil.` : `${jour.titre} notée manquée.`);
            }
          };
          faite.addEventListener("click", () => poser("faite"));
          manquee.addEventListener("click", () => poser("manquee"));
          carte.append(faite, manquee);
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
