/**
 * Faits confirmés sur l'athlète et coach (brief, section 2.2). Source unique :
 * la page, les données structurées et les tests lisent ce fichier.
 * Ne rien ajouter, arrondir ni embellir. Toute modification passe par le coach.
 */
export const athlete = {
  nom: 'Alexandre Ben Amor',
  titre: 'Athlète et coach',
  palmares: [
    'Deux participations aux Championnats du monde, dont une finale',
    '5 fois champion de France',
    '12 fois champion de Tunisie',
    "Finaliste aux championnats d'Afrique",
    'Record personnel de 8:33.23 au 3000 m steeple (Montbéliard, 1er juin 2016)',
  ],
  disciplines: ['3000 m steeple', '1500 m', '10 km'],
  record: {
    temps: '8:33.23',
    epreuve: '3000 m steeple',
    lieu: 'Montbéliard',
    date: '2016-06-01',
    dateLisible: '1er juin 2016',
  },
} as const;
