/**
 * Copie le contenu éditorial vers theme/assets/moteur-donnees-*.json
 * et insère le Markdown des cours. Aucun secret.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const racine = join(dirname(fileURLToPath(import.meta.url)), "..");
const assets = join(racine, "theme", "assets");

async function lireJson(chemin) {
  return JSON.parse(await readFile(join(racine, chemin), "utf8"));
}

function interdit(texte, fichier) {
  const bas = texte.toLowerCase();
  for (const mot of ["youtube", "youtu.be", "olympique", "sk_live", "api_key", "secret_key"]) {
    if (bas.includes(mot)) {
      throw new Error(`${fichier} contient « ${mot} ».`);
    }
  }
}

const videos = await lireJson("content/videos/catalogue.json");
const coursDoc = await lireJson("content/cours/catalogue.json");
const glossaire = await lireJson("content/glossaire/glossaire.json");
const plans = {
  route: await lireJson("content/plans/route.json"),
  piste: await lireJson("content/plans/piste.json"),
  trail: await lireJson("content/plans/trail.json"),
};
const clips = await readFile(join(racine, "reference", "clips.md"), "utf8");
const idsClips = [...clips.matchAll(/clip n° (\d+)/g)].map((m) => m[1]);
const idsCatalogue = new Set(videos.videos.map((v) => v.id));
for (const id of idsClips) {
  if (id === "608") continue;
  if (!idsCatalogue.has(id)) throw new Error(`Clip Mixkit ${id} absent du catalogue.`);
}
if (videos.videos.length !== 36) throw new Error(`36 vidéos attendues, ${videos.videos.length} trouvées.`);
for (const video of videos.videos) {
  if (!video.url.startsWith("https://mixkit.co/free-stock-video/")) {
    throw new Error(`URL Mixkit manquante pour ${video.id}.`);
  }
  if (video.licence !== "https://mixkit.co/license/#videoFree") {
    throw new Error(`Licence Mixkit manquante pour ${video.id}.`);
  }
  if (video.statut !== "Vidéo RUNAX à produire") throw new Error(`Statut manquant pour ${video.id}.`);
}

const cours = [];
for (const item of coursDoc.cours) {
  const markdown = await readFile(join(racine, "content", "cours", item.introduction), "utf8");
  const corpsLecon = item.kine
    ? "Contenu à produire. À valider par un kinésithérapeute. Aucun diagnostic."
    : "Contenu à produire.";
  cours.push({
    ...item,
    introductionFichier: item.introduction,
    introduction: markdown.trim(),
    lecons: item.lecons.map((lecon) => ({ ...lecon, corps: corpsLecon, statut: "à produire" })),
  });
}

const sorties = {
  "moteur-donnees-videos.json": videos,
  "moteur-donnees-cours.json": { ...coursDoc, cours },
  "moteur-donnees-plans.json": { version: 1, mention: "Exemple — plan à valider par un entraîneur", plans },
  "moteur-donnees-glossaire.json": glossaire,
};

await mkdir(assets, { recursive: true });
for (const [nom, valeur] of Object.entries(sorties)) {
  const texte = `${JSON.stringify(valeur, null, 2)}\n`;
  interdit(texte, nom);
  await writeFile(join(assets, nom), texte);
  console.log(`écrit ${nom}`);
}
