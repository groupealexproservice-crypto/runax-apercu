function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

export function monterChrono(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const affichage = q(root, "[data-corps]");
  const dixiemes = q(root, "[data-dixiemes]");
  const direct = q(root, "[data-direct]");
  const liste = q(root, "[data-tours]");
  const bascule = q(root, "[data-action='bascule']");
  const tour = q(root, "[data-action='tour']");
  const reset = q(root, "[data-action='reset']");
  let accumule = 0;
  let depart = 0;
  let enCours = false;
  let raf = 0;
  let horloge = 0;
  let derniereSeconde = -1;
  const tours = [];

  function ecoule() {
    return accumule + (enCours ? performance.now() - depart : 0);
  }
  function dessiner() {
    const forme = deps.formaterChronoMs(ecoule());
    texte(affichage, forme.corps);
    texte(dixiemes, `.${forme.dixiemes}`);
    if (enCours) raf = requestAnimationFrame(dessiner);
  }
  function annoncer(force) {
    const seconde = Math.floor(ecoule() / 1000);
    if (!force && seconde === derniereSeconde) return;
    derniereSeconde = seconde;
    const etat = enCours ? "En cours. " : accumule > 0 ? "En pause. " : "Prêt. ";
    texte(direct, `${etat}${deps.formaterDureeParlee(ecoule() / 1000)}.`);
  }

  bascule.addEventListener("click", () => {
    if (enCours) {
      accumule += performance.now() - depart;
      enCours = false;
      cancelAnimationFrame(raf);
      clearInterval(horloge);
      texte(bascule, "Reprendre");
      dessiner();
      annoncer(true);
      return;
    }
    depart = performance.now();
    enCours = true;
    texte(bascule, "Pause");
    dessiner();
    clearInterval(horloge);
    horloge = setInterval(() => annoncer(false), 1000);
    annoncer(true);
  });

  tour.addEventListener("click", () => {
    const temps = ecoule();
    if (temps <= 0) return;
    const precedent = tours.length ? tours[tours.length - 1] : 0;
    tours.push(temps);
    const partiel = temps - precedent;
    const li = document.createElement("li");
    li.textContent = `Tour ${tours.length} · ${deps.formaterChronoMs(temps).texte} · intermédiaire ${deps.formaterChronoMs(partiel).texte}`;
    liste.prepend(li);
    texte(
      direct,
      `Tour ${tours.length}, ${deps.formaterDureeParlee(temps / 1000)}, intermédiaire ${deps.formaterDureeParlee(partiel / 1000)}.`,
    );
  });

  reset.addEventListener("click", () => {
    enCours = false;
    accumule = 0;
    tours.length = 0;
    cancelAnimationFrame(raf);
    clearInterval(horloge);
    liste.replaceChildren();
    texte(bascule, "Démarrer");
    dessiner();
    derniereSeconde = -1;
    texte(direct, "Réinitialisé. 0 seconde.");
  });

  dessiner();
  texte(direct, "Prêt. 0 seconde.");
}
