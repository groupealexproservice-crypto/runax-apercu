/**
 * Plafond du champ qui reçoit un code. Le code de secours affiché fait déjà 32 caractères
 * (26 caractères et 6 tirets) : un collage avec un espace, un saut de ligne ou des espaces
 * à la place des tirets dépasse 32 et serait coupé avant la vérification, qui ignore ces signes.
 * Fichier séparé de second-facteur.ts : les formulaires sont des composants client, et ce module-là
 * utilise node:crypto.
 */
export const LONGUEUR_SAISIE_CODE = 64;
