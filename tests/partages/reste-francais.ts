/**
 * Reste de français dans un texte anglais : guillemets français, espace avant une ponctuation double, mots courants.
 * Partagé par les tests des textes (tests/unit/langues.test.ts) et ceux des pages rendues (tests/unit/pages-*.test.ts,
 * par tests/partages/pages-rendues.ts).
 */
export const RESTE_FRANCAIS =
  /[«»]|\s[:;?!]|\b(le|la|les|de|des|du|un|une|au|aux|et|ou|est|sont|sera|vous|votre|vos|sur|pour|dans|avec|sans|pas|ne|que|qui|ce|cette)\b/i;
