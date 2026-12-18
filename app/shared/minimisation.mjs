// Minimisation des données envoyées au service d'IA : les coordonnées et identifiants que l'athlète pourrait écrire
// dans un message (courriel, téléphone, adresse web, code postal canadien, longues suites de chiffres : carte, NAS)
// sont remplacés avant l'envoi. Le message d'origine reste chez BENEX ATHLETIC (jamais modifié en base). Limite connue : un nom
// propre ou une adresse postale rédigée en toutes lettres ne sont pas détectés (aucune détection fiable sans service tiers).
const MOTIFS = [
  ['courriel', /[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g, '[courriel retiré]'],
  ['adresse web', /\b(?:https?:\/\/|www\.)[^\s<>"']+/gi, '[lien retiré]'],
  ['numéro long', /\b(?:\d[ -]?){13,19}\b/g, '[numéro retiré]'], // carte de paiement
  ['NAS', /\b\d{3}[ -]\d{3}[ -]\d{3}\b/g, '[numéro retiré]'],
  ['téléphone', /(?<!\d)(?:\+?1[ .-]?)?\(?\d{3}\)?[ .-]\d{3}[ .-]\d{4}(?!\d)/g, '[téléphone retiré]'],
  ['code postal', /\b[A-CEGHJ-NPRSTVXY]\d[A-CEGHJ-NPRSTV-Z][ -]?\d[A-CEGHJ-NPRSTV-Z]\d\b/gi, '[code postal retiré]'],
];

/** Retourne { texte, retraits } (retraits : nombre de remplacements, jamais le contenu retiré). */
export function caviarder(entree) {
  let texte = String(entree ?? ''); let retraits = 0;
  for (const [, re, par] of MOTIFS) texte = texte.replace(re, () => { retraits++; return par; });
  return { texte, retraits };
}
