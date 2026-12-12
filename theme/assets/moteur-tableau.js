function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

const ETATS = { fait: "Fait", aujourdhui: "Aujourd'hui", avenir: "À venir" };

export function monterTableau(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const exemple = deps.indicateursExemple();
  const zone = q(root, "[data-exemple]");
  texte(q(root, "[data-prenom]"), exemple.prenom);
  texte(q(root, "[data-resume-exemple]"), exemple.resume);

  const kpis = [
    ["Volume de la semaine", `${exemple.volumeKm}`, `/ ${exemple.volumeCibleKm} km`],
    ["Séances faites", `${exemple.seancesFaites}`, `/ ${exemple.seancesPrevues}`],
    ["Allure moyenne", exemple.allure, "/km"],
    ["Série en cours", `${exemple.serieJours}`, "jours"],
  ];
  const grille = q(root, "[data-kpis]");
  for (const [libelle, valeur, unite] of kpis) {
    const div = document.createElement("div");
    const s = document.createElement("small");
    const b = document.createElement("b");
    const em = document.createElement("em");
    s.textContent = libelle;
    b.textContent = valeur;
    em.textContent = ` ${unite} · exemple`;
    div.append(s, b, em);
    grille.append(div);
  }

  const seances = q(root, "[data-seances-exemple]");
  for (const seance of exemple.seances) {
    const li = document.createElement("li");
    li.className = "moteur-seance";
    const j = document.createElement("b");
    const t = document.createElement("span");
    const e = document.createElement("em");
    j.textContent = seance.jour;
    t.textContent = seance.titre;
    e.textContent = ETATS[seance.etat] || seance.etat;
    e.className = "moteur-faits";
    li.append(j, t, e);
    seances.append(li);
  }

  const max = Math.max(...exemple.barres.map((b) => b.km));
  const barres = q(root, "[data-barres]");
  for (const barre of exemple.barres) {
    const div = document.createElement("div");
    const i = document.createElement("i");
    const b = document.createElement("b");
    const s = document.createElement("span");
    i.style.height = `${Math.round((barre.km / max) * 140)}px`;
    b.textContent = String(barre.km);
    s.textContent = barre.libelle;
    div.append(i, b, s);
    barres.append(div);
  }

  const records = q(root, "[data-records]");
  for (const record of exemple.records) {
    const tr = document.createElement("tr");
    const a = document.createElement("td");
    const b = document.createElement("td");
    a.textContent = record.epreuve;
    b.textContent = `${record.temps} · exemple`;
    tr.append(a, b);
    records.append(tr);
  }

  const plan = deps.stockage.lire("plan");
  const blocPlan = q(root, "[data-plan-local]");
  if (plan?.ok) {
    const aujourdhui = new Date().toISOString().slice(0, 10);
    const resume = deps.resumeSemaineCourante(plan, aujourdhui);
    blocPlan.hidden = false;
    const bilan = deps.syntheseProgression(plan, new Date().toISOString().slice(0, 10));
    const allure = plan.allureEstimee?.estimation
      ? ` Allure estimée d'après le temps saisi : ${plan.allureEstimee.libelle}/km. Estimation.`
      : "";
    texte(
      q(root, "[data-plan-texte]"),
      `${plan.mention} ${plan.disciplineLibelle} · ${plan.objectifLibelle} · semaine ${resume.semaine.index} sur ${plan.semaines}, phase ${resume.semaine.phase || resume.semaine.cycle}. Sur cet appareil : ${bilan.seancesFaites} faite(s), ${bilan.seancesManquees} manquée(s), ${bilan.minutesFaites} min cochées sur ${bilan.minutesPrevues} min prévues des séances échues. Ce n'est pas une mesure de charge.${allure}`,
    );
  }

  const cours = deps.stockage.lire("cours");
  const blocCours = q(root, "[data-cours-local]");
  if (cours && Object.keys(cours).length) {
    const lignes = Object.entries(cours).map(([id, valeur]) => {
      const n = (valeur.lecons || []).length;
      return `${id} · ${n} leçon(s) ouverte(s)`;
    });
    blocCours.hidden = false;
    texte(q(root, "[data-cours-texte]"), `Progression sur cet appareil : ${lignes.join(" · ")}.`);
  }

  const gps = deps.stockage.lire("gpsResume");
  if (gps && !gps.points && !gps.lat) {
    q(root, "[data-gps-local]").hidden = false;
    const km = gps.distanceMetres == null ? "—" : deps.formaterNombre(gps.distanceMetres / 1000, 2);
    texte(
      q(root, "[data-gps-texte]"),
      `Dernier fichier sur cet appareil : ${gps.nomFichier}, ${km} km. Résumé sans coordonnées.`,
    );
  }

  q(root, "[data-effacer]")?.addEventListener("click", () => {
    deps.stockage.effacerDonnees();
    texte(q(root, "[data-direct]"), "Données du moteur effacées de cet appareil. Les indicateurs d'exemple restent affichés.");
    blocPlan.hidden = true;
    blocCours.hidden = true;
    q(root, "[data-gps-local]").hidden = true;
  });

  texte(zone, "Tous les chiffres de ce bloc sont des exemples, repris de la maquette. Ils ne décrivent personne.");
}
