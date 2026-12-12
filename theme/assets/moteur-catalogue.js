/** Recherche et filtres du catalogue (vidéos et cours). Aucun contenu inventé ici. */

export const CATEGORIES = [
  { id: "methodes", libelle: "Méthodes du monde" },
  { id: "technique", libelle: "Technique" },
  { id: "steeple", libelle: "Steeple et piste" },
  { id: "trail", libelle: "Trail" },
  { id: "musculation", libelle: "Musculation" },
  { id: "prevention", libelle: "Prévention et kiné" },
  { id: "recuperation", libelle: "Récupération" },
];

export const CHAPITRES_DEFAUT = [
  { temps: "00:00", titre: "Introduction", statut: "à produire" },
  { temps: null, titre: "Échauffement", statut: "à produire" },
  { temps: null, titre: "Démonstration", statut: "à produire" },
  { temps: null, titre: "Erreurs fréquentes", statut: "à produire" },
  { temps: null, titre: "À retenir", statut: "à produire" },
];

export function normaliser(texte) {
  return String(texte || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

export function libelleCategorie(id) {
  return CATEGORIES.find((c) => c.id === id)?.libelle || id;
}

export function filtrerVideos(videos, { texte = "", categorie = "" } = {}) {
  const q = normaliser(texte);
  return (videos || []).filter((v) => {
    if (categorie && v.categorie !== categorie) return false;
    if (!q) return true;
    const blob = normaliser(
      [v.titre, v.categorie, libelleCategorie(v.categorie), v.clip, ...(v.mots || [])].join(" "),
    );
    return blob.includes(q);
  });
}

export function trierVideos(videos, mode = "titre") {
  const copie = [...(videos || [])];
  copie.sort((a, b) => {
    if (mode === "categorie") {
      const c = libelleCategorie(a.categorie).localeCompare(libelleCategorie(b.categorie), "fr");
      if (c) return c;
    }
    return String(a.titre).localeCompare(String(b.titre), "fr");
  });
  return copie;
}

export function aSuivre(videos, id, limite = 5) {
  const liste = videos || [];
  const courant = liste.find((v) => String(v.id) === String(id));
  if (!courant) return [];
  const index = liste.findIndex((v) => String(v.id) === String(id));
  const meme = liste.filter((v, i) => v.categorie === courant.categorie && i !== index);
  const apres = meme.filter((v) => liste.indexOf(v) > index);
  const avant = meme.filter((v) => liste.indexOf(v) < index);
  return [...apres, ...avant].slice(0, limite);
}

export function filtrerCours(cours, { discipline = "", niveau = "", texte = "" } = {}) {
  const q = normaliser(texte);
  return (cours || []).filter((c) => {
    if (discipline && c.discipline !== discipline) return false;
    if (niveau && !(c.niveaux || []).includes(niveau)) return false;
    if (!q) return true;
    const blob = normaliser([c.titre, c.discipline, c.resume, ...(c.niveaux || [])].join(" "));
    return blob.includes(q);
  });
}

export function trouverVideo(videos, id) {
  return (videos || []).find((v) => String(v.id) === String(id)) || null;
}

export function trouverCours(cours, id) {
  return (cours || []).find((c) => c.id === id) || null;
}

export function chapitresDe(video) {
  if (video && Array.isArray(video.chapitres) && video.chapitres.length) return video.chapitres;
  return CHAPITRES_DEFAUT;
}
