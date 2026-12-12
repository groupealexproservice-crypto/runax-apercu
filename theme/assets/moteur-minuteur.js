function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

export function monterIntervalles(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const effort = q(root, "[data-effort]");
  const recup = q(root, "[data-recup]");
  const repetitions = q(root, "[data-reps]");
  const phase = q(root, "[data-phase]");
  const temps = q(root, "[data-temps]");
  const barre = q(root, "[data-barre]");
  const remplissage = q(root, "[data-remplissage]");
  const rep = q(root, "[data-rep]");
  const direct = q(root, "[data-direct]");
  const son = q(root, "[data-son]");
  const vibration = q(root, "[data-vibration]");
  const demarrerBtn = q(root, "[data-action='demarrer']");
  const arreterBtn = q(root, "[data-action='arreter']");
  const signaux = deps.creerSignaux();
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) vibration.checked = false;

  let etat = deps.etatPret(lire());
  let sequence = null;
  let actif = false;
  let dernier = 0;
  let raf = 0;

  function borne(input, defaut, min, max) {
    const brut = String(input.value ?? "").trim();
    const n = Number(brut);
    const choisi = brut === "" || !Number.isFinite(n) ? defaut : Math.min(max, Math.max(min, Math.round(n)));
    input.value = String(choisi);
    return choisi;
  }
  function lire() {
    return {
      effort: borne(effort, 60, 1, 36000),
      recup: borne(recup, 90, 0, 36000),
      repetitions: borne(repetitions, 8, 1, 200),
    };
  }
  function verrouiller(cours) {
    effort.disabled = cours;
    recup.disabled = cours;
    repetitions.disabled = cours;
  }
  function dessiner() {
    if (etat.mode === "sequence") {
      const libelle = etat.phase === "termine" ? "Terminé" : etat.phase === "arrete" ? "Arrêté" : etat.libelle;
      texte(phase, libelle);
      phase.classList.toggle("moteur-phase--effort", etat.libelle === "Effort" && etat.actif);
      texte(temps, deps.formaterDuree(etat.restant));
      const pct = deps.progression(etat);
      remplissage.style.width = `${pct}%`;
      barre.setAttribute("aria-valuenow", String(Math.round(pct)));
      const indice = etat.phase === "pret" ? 0 : etat.index + 1;
      texte(rep, `Étape ${indice} / ${etat.etapes.length} · exemple`);
      texte(direct, `${libelle}. ${deps.formaterDuree(etat.restant)}. Étape ${indice} sur ${etat.etapes.length}.`);
      return;
    }
    texte(phase, deps.libellePhase(etat.phase));
    phase.classList.toggle("moteur-phase--effort", etat.phase === "effort");
    texte(temps, deps.formaterDuree(etat.restant));
    const pct = deps.progression(etat);
    remplissage.style.width = `${pct}%`;
    barre.setAttribute("aria-valuenow", String(Math.round(pct)));
    const indice = etat.phase === "pret" ? 0 : etat.rep;
    texte(rep, `Répétition ${indice} / ${etat.repetitions}`);
    texte(direct, deps.annonceIntervalle(etat));
  }
  function frame(now) {
    if (!actif) return;
    const secondes = Math.floor((now - dernier) / 1000);
    if (secondes > 0) {
      const tour = etat.mode === "sequence" ? deps.avancerSequence(etat, secondes) : deps.avancer(etat, secondes);
      etat = tour.etat;
      dernier += secondes * 1000;
      if (tour.evenements.includes("bip")) {
        if (son.checked) signaux.bip(etat.phase === "termine");
        if (vibration.checked) signaux.vibrer();
      }
      if (!etat.actif) {
        actif = false;
        verrouiller(false);
        texte(demarrerBtn, "Démarrer");
      }
    }
    dessiner();
    if (actif) raf = requestAnimationFrame(frame);
  }

  demarrerBtn.addEventListener("click", () => {
    if (actif) {
      actif = false;
      cancelAnimationFrame(raf);
      texte(demarrerBtn, "Reprendre");
      dessiner();
      return;
    }
    const frais = etat.phase === "pret" || etat.phase === "termine" || etat.phase === "arrete";
    if (frais) etat = sequence ? deps.demarrerSequence(sequence) : deps.demarrer(lire());
    actif = true;
    dernier = performance.now();
    verrouiller(true);
    texte(demarrerBtn, "Pause");
    if (frais && son.checked) signaux.bip(false);
    if (frais && vibration.checked) signaux.vibrer();
    cancelAnimationFrame(raf);
    raf = requestAnimationFrame(frame);
    dessiner();
  });

  arreterBtn.addEventListener("click", () => {
    etat = deps.arreter(etat.phase === "pret" ? deps.etatPret(lire()) : etat);
    actif = false;
    cancelAnimationFrame(raf);
    verrouiller(false);
    texte(demarrerBtn, "Démarrer");
    dessiner();
  });

  for (const input of [effort, recup, repetitions]) {
    input.addEventListener("change", () => {
      if (actif) return;
      etat = deps.etatPret(lire());
      dessiner();
    });
  }
  const seance = deps.stockage?.lire("seanceActive");
  const bandeau = q(root, "[data-seance-plan]");
  if (bandeau && seance?.etapes?.length) {
    bandeau.hidden = false;
    texte(q(root, "[data-seance-titre]"), `${seance.titre} · ${seance.date} · exemple`);
    q(root, "[data-charger-seance]")?.addEventListener("click", () => {
      sequence = seance.etapes;
      const preparee = deps.demarrerSequence(sequence);
      etat = { ...preparee, actif: false, phase: "pret" };
      actif = false;
      cancelAnimationFrame(raf);
      verrouiller(false);
      texte(demarrerBtn, "Démarrer");
      dessiner();
    });
  }
  dessiner();
}
