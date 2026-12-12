function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

function lien(base, id) {
  const url = new URL(base || window.location.href, window.location.href);
  url.searchParams.set("v", id);
  url.hash = "";
  return `${url.pathname}${url.search}`;
}

function vignette(video, href, libelle) {
  const a = document.createElement("a");
  a.className = "moteur-vignette";
  a.href = href;
  const visuel = document.createElement("span");
  visuel.className = "moteur-visuel";
  visuel.setAttribute("aria-hidden", "true");
  visuel.textContent = "▶";
  const badge = document.createElement("span");
  badge.className = "moteur-badge";
  badge.textContent = "Vidéo RUNAX à produire";
  const titre = document.createElement("b");
  titre.textContent = video.titre;
  const meta = document.createElement("span");
  meta.textContent = `${libelle} · vidéo RUNAX à produire`;
  a.append(visuel, badge, titre, meta);
  return a;
}

export function monterVideotheque(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const videos = deps.catalogue.videos || [];
  const categories = deps.categories;
  const puces = q(root, "[data-puces]");
  const grille = q(root, "[data-grille]");
  const compte = q(root, "[data-compte]");
  const vide = q(root, "[data-vide]");
  const recherche = q(root, "[data-recherche]");
  const tri = q(root, "[data-tri]");
  let categorie = "";

  function libelle(id) {
    return categories.find((c) => c.id === id)?.libelle || id;
  }

  function peindrePuces() {
    puces.replaceChildren();
    const toutes = document.createElement("button");
    toutes.type = "button";
    toutes.className = "moteur-puce";
    toutes.textContent = "Toutes";
    toutes.setAttribute("aria-pressed", String(categorie === ""));
    toutes.addEventListener("click", () => {
      categorie = "";
      peindre();
    });
    puces.append(toutes);
    for (const cat of categories) {
      const bouton = document.createElement("button");
      bouton.type = "button";
      bouton.className = "moteur-puce";
      bouton.textContent = cat.libelle;
      bouton.setAttribute("aria-pressed", String(categorie === cat.id));
      bouton.addEventListener("click", () => {
        categorie = cat.id;
        peindre();
      });
      puces.append(bouton);
    }
  }

  function peindre() {
    peindrePuces();
    const liste = deps.trierVideos(
      deps.filtrerVideos(videos, { texte: recherche.value, categorie }),
      tri.value,
    );
    grille.replaceChildren();
    for (const video of liste) {
      grille.append(vignette(video, lien(root.dataset.pageVideo, video.id), libelle(video.categorie)));
    }
    texte(compte, `${liste.length} vidéo${liste.length > 1 ? "s" : ""} · vidéos RUNAX à produire`);
    vide.hidden = liste.length > 0;
  }

  const series = q(root, "[data-series]");
  for (const serie of deps.catalogue.series || []) {
    const article = document.createElement("article");
    article.className = "moteur-serie";
    const badge = document.createElement("span");
    badge.className = "moteur-badge";
    badge.textContent = `Série · ${serie.episodesPrevus} épisodes prévus · ${serie.statut}`;
    const h = document.createElement("h3");
    h.textContent = serie.titre;
    const p = document.createElement("p");
    p.textContent = serie.resume;
    article.append(badge, h, p);
    series.append(article);
  }

  recherche.addEventListener("input", peindre);
  tri.addEventListener("change", peindre);
  peindre();
}

export function monterVideo(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const videos = deps.catalogue.videos || [];
  const params = new URLSearchParams(window.location.search);
  const id = params.get("v") || videos[0]?.id;
  const video = deps.trouverVideo(videos, id);
  const manquant = q(root, "[data-manquant]");
  if (!video) {
    manquant.hidden = false;
    return;
  }
  const libelle = deps.libelleCategorie(video.categorie);
  texte(q(root, "[data-categorie]"), libelle);
  texte(q(root, "[data-titre]"), video.titre);
  document.title = `${video.titre} · RUNAX`;
  const licence = q(root, "[data-licence]");
  licence.textContent = "";
  const phrase = document.createElement("span");
  phrase.textContent = `Vidéo RUNAX à produire. Clip d'illustration Mixkit « ${video.clip} », licence ${video.licenceNom}. `;
  const a = document.createElement("a");
  a.href = video.url;
  a.rel = "noopener noreferrer";
  a.target = "_blank";
  a.textContent = "Page du clip Mixkit";
  const b = document.createElement("a");
  b.href = video.licence;
  b.rel = "noopener noreferrer";
  b.target = "_blank";
  b.textContent = "Licence";
  licence.append(phrase, a, document.createTextNode(" · "), b);

  const chapitres = q(root, "[data-chapitres]");
  const direct = q(root, "[data-direct]");
  for (const chapitre of deps.chapitresDe(video)) {
    const li = document.createElement("li");
    const bouton = document.createElement("button");
    bouton.type = "button";
    bouton.textContent = `${chapitre.temps || "—"} · ${chapitre.titre}`;
    const em = document.createElement("em");
    em.textContent = ` ${chapitre.statut}`;
    bouton.append(em);
    bouton.addEventListener("click", () => {
      texte(direct, `${chapitre.titre} : chapitre à produire. Le lecteur RUNAX n'a pas encore de vidéo.`);
    });
    li.append(bouton);
    chapitres.append(li);
  }

  const suite = q(root, "[data-suite]");
  for (const suivant of deps.aSuivre(videos, video.id, 5)) {
    const href = lien(root.dataset.pageVideo || window.location.pathname, suivant.id);
    const aSuite = document.createElement("a");
    aSuite.href = href;
    aSuite.textContent = suivant.titre;
    suite.append(aSuite);
  }
  if (video.categorie === "prevention") {
    q(root, "[data-sante]").hidden = false;
  }
}
