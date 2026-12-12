function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

function lienCours(base, id) {
  const url = new URL(base || window.location.href, window.location.href);
  url.searchParams.set("cours", id);
  url.hash = "";
  return `${url.pathname}${url.search}`;
}

const DISCIPLINES = [
  { id: "", libelle: "Toutes" },
  { id: "piste", libelle: "Piste" },
  { id: "route", libelle: "Route" },
  { id: "trail", libelle: "Trail" },
  { id: "musculation", libelle: "Musculation" },
  { id: "kine", libelle: "Kiné" },
];
const NIVEAUX = [
  { id: "", libelle: "Tous" },
  { id: "debutant", libelle: "Débutant" },
  { id: "intermediaire", libelle: "Intermédiaire" },
  { id: "avance", libelle: "Avancé" },
];

export function monterCours(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const cours = deps.catalogue.cours || [];
  let discipline = "";
  let niveau = "";
  const grille = q(root, "[data-grille]");
  const compte = q(root, "[data-compte]");

  function puces(zone, liste, courant, choisir) {
    zone.replaceChildren();
    for (const item of liste) {
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "moteur-puce";
      bouton.textContent = item.libelle;
      bouton.setAttribute("aria-pressed", String(item.id === courant));
      bouton.addEventListener("click", () => choisir(item.id));
      zone.append(bouton);
    }
  }

  function peindre() {
    puces(q(root, "[data-disciplines]"), DISCIPLINES, discipline, (id) => {
      discipline = id;
      peindre();
    });
    puces(q(root, "[data-niveaux]"), NIVEAUX, niveau, (id) => {
      niveau = id;
      peindre();
    });
    const liste = deps.filtrerCours(cours, { discipline, niveau, texte: q(root, "[data-recherche]").value });
    grille.replaceChildren();
    for (const item of liste) {
      const a = document.createElement("a");
      a.className = "moteur-cours-carte";
      a.href = lienCours(root.dataset.pageCours, item.id);
      const visuel = document.createElement("span");
      visuel.className = "moteur-visuel";
      visuel.setAttribute("aria-hidden", "true");
      visuel.textContent = item.disciplineLibelle.slice(0, 1);
      const badge = document.createElement("span");
      badge.className = "moteur-badge";
      badge.textContent = "À produire";
      const meta = document.createElement("span");
      meta.textContent = `${item.disciplineLibelle} · ${item.niveauxLibelle}`;
      const b = document.createElement("b");
      b.textContent = item.titre;
      const m = document.createElement("span");
      m.textContent = `${item.lecons.length} leçons prévues · cours RUNAX à produire`;
      a.append(visuel, badge, meta, b, m);
      grille.append(a);
    }
    texte(compte, `${liste.length} cours · contenus à produire`);
    q(root, "[data-vide]").hidden = liste.length > 0;
  }

  q(root, "[data-recherche]").addEventListener("input", peindre);
  peindre();
}

export function monterCoursDetail(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const cours = deps.catalogue.cours || [];
  const id = new URLSearchParams(window.location.search).get("cours") || "steeple";
  const item = deps.trouverCours(cours, id) || cours[0];
  if (!item) return;
  texte(q(root, "[data-kicker]"), `Cours · ${item.disciplineLibelle} · ${item.niveauxLibelle}`);
  texte(q(root, "[data-titre]"), item.titre);
  texte(q(root, "[data-intro]"), item.introduction || "");
  texte(q(root, "[data-compte-lecons]"), String(item.lecons.length));
  texte(q(root, "[data-niveau]"), item.niveauxLibelle);
  q(root, "[data-sante]").hidden = !item.sante;
  q(root, "[data-kine]").hidden = !item.kine;
  const fondateur = q(root, "[data-fondateur]");
  if (item.fondateur) {
    fondateur.hidden = false;
    texte(fondateur, item.fondateur);
  }

  const progres = deps.stockage.lire("cours") || {};
  const faites = new Set(progres[item.id]?.lecons || []);
  const liste = q(root, "[data-lecons]");
  const corps = q(root, "[data-corps]");
  const direct = q(root, "[data-direct]");
  let courante = item.lecons[0];

  function sauver() {
    if (!q(root, "[data-consentement]").checked) {
      texte(direct, "Cochez le consentement pour garder la progression sur cet appareil.");
      return false;
    }
    if (!deps.stockage.consentement()) deps.stockage.donnerConsentement(new Date().toISOString());
    progres[item.id] = { lecons: [...faites], maj: new Date().toISOString() };
    return deps.stockage.ecrire("cours", progres).ok;
  }

  function montrer(lecon) {
    courante = lecon;
    texte(corps, lecon.corps || "Contenu à produire.");
    texte(q(root, "[data-lecon-titre]"), lecon.titre);
    texte(
      q(root, "[data-acces]"),
      lecon.acces === "apercu" ? "Aperçu" : "Abonnés — le verrou boutique n'est pas branché ici. Contenu à produire.",
    );
    for (const bouton of liste.querySelectorAll("button")) {
      bouton.classList.toggle("is-on", bouton.dataset.id === lecon.id);
    }
    q(root, "[data-faite]").checked = faites.has(lecon.id);
    texte(q(root, "[data-progression]"), `${faites.size} / ${item.lecons.length} leçons ouvertes sur cet appareil`);
  }

  item.lecons.forEach((lecon, index) => {
    const li = document.createElement("li");
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.dataset.id = lecon.id;
    const n = document.createElement("span");
    n.textContent = String(index + 1).padStart(2, "0");
    const t = document.createElement("span");
    t.textContent = lecon.titre;
    const s = document.createElement("span");
    s.textContent = lecon.acces === "apercu" ? "Aperçu" : "Abonnés";
    bouton.append(n, t, s);
    bouton.addEventListener("click", () => montrer(lecon));
    li.append(bouton);
    liste.append(li);
  });

  q(root, "[data-faite]").addEventListener("change", (event) => {
    const etaitCochee = faites.has(courante.id);
    if (event.target.checked) faites.add(courante.id);
    else faites.delete(courante.id);
    if (!sauver()) {
      if (etaitCochee) faites.add(courante.id);
      else faites.delete(courante.id);
      event.target.checked = etaitCochee;
      return;
    }
    texte(q(root, "[data-progression]"), `${faites.size} / ${item.lecons.length} leçons ouvertes sur cet appareil`);
    texte(direct, "Progression enregistrée sur cet appareil seulement.");
  });

  if (deps.stockage.consentement()) q(root, "[data-consentement]").checked = true;
  montrer(courante);
}
