// Consentements séparés pour les données sensibles de l'enregistrement (Loi 25 du Québec, art. 8.1, 9.1 et 12).
// Chaque choix est demandé à part, jamais précoché, journalisé (date, version du texte, source) et révocable.
// Partagé entre le serveur et l'application.

export const VERSION_TEXTES = '2026-12-v1';

export const CONSENTEMENTS = {
  gps_precis: {
    titre: 'Position précise pendant une sortie',
    texte: 'BENEX ATHLETIC utilise la position précise de ton appareil, seulement entre « Démarrer » et « Terminer », pour mesurer la distance et dessiner ton parcours. Tes sorties restent privées tant que tu ne les publies pas ; le départ et l’arrivée sont masqués pour les autres.',
  },
  gps_arriere_plan: {
    titre: 'Position écran verrouillé (application installée)',
    texte: 'Dans l’application iPhone ou Android installée, BENEX ATHLETIC peut continuer à mesurer ta sortie quand l’écran est verrouillé, uniquement pendant une sortie en cours. Sans ce choix, le suivi s’arrête quand l’écran se verrouille.',
  },
  frequence_cardiaque: {
    titre: 'Fréquence cardiaque (ceinture, montre, fichier importé)',
    texte: 'Donnée de santé. Avec ton accord, BENEX ATHLETIC enregistre ta fréquence cardiaque avec tes sorties pour te montrer moyenne, maximum et évolution. Elle n’est jamais montrée aux autres membres ni envoyée à l’assistant IA. Tu peux retirer ton accord et effacer ces mesures à tout moment.',
  },
};

export const TYPES_CONSENTEMENT = Object.keys(CONSENTEMENTS);

export function typeConsentementValide(t) {
  return TYPES_CONSENTEMENT.includes(t);
}
