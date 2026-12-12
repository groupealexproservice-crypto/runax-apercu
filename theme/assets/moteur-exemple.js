/**
 * Indicateurs fictifs du tableau de bord, repris de la maquette.
 * Chaque bloc porte `exemple: true`. Ce ne sont pas des mesures.
 */

export function indicateursExemple() {
  return {
    exemple: true,
    mention: "exemple",
    prenom: "Prénom",
    resume: "Plan route · objectif 10 km · semaine 2 sur 4",
    volumeKm: 27,
    volumeCibleKm: 42,
    seancesFaites: 3,
    seancesPrevues: 5,
    allure: "5:02",
    serieJours: 9,
    barres: [
      { libelle: "S-6", km: 32 },
      { libelle: "S-5", km: 35 },
      { libelle: "S-4", km: 38 },
      { libelle: "S-3", km: 30 },
      { libelle: "S-2", km: 41 },
      { libelle: "S-1", km: 44 },
      { libelle: "Cette sem.", km: 27 },
    ],
    records: [
      { epreuve: "5 km", temps: "23:40", exemple: true },
      { epreuve: "10 km", temps: "49:55", exemple: true },
    ],
    seances: [
      { jour: "Lun", titre: "Repos", etat: "fait" },
      { jour: "Mar", titre: "Footing 45 min + 6 lignes droites", etat: "fait" },
      { jour: "Mer", titre: "Renforcement 30 min", etat: "fait" },
      { jour: "Jeu", titre: "Seuil 3 × 8 min", etat: "fait" },
      { jour: "Sam", titre: "Sortie longue 70 min", etat: "aujourdhui" },
      { jour: "Dim", titre: "Footing récupération 30 min", etat: "avenir" },
    ],
  };
}

/** Écran GPS d'exemple (maquette). Tracé décoratif, pas une sortie réelle. */
export const GPS_EXEMPLE = {
  exemple: true,
  titre: "Sortie du matin",
  distanceMetres: 7420,
  dureeSecondes: 34 * 60 + 12,
  denivelePositifMetres: 58,
  allureLibelle: "4:37",
  passagesSecondes: [281, 275, 278, 273, 276, 280, 271],
};
