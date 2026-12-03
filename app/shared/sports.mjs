// Sports pris en charge par l'enregistreur.
// vitesseMaxMs : au-delà, un déplacement entre deux positions est traité comme un saut GPS.
// vitesseArretMs : sous cette vitesse lissée pendant quelques secondes, l'athlète est considéré à l'arrêt.

export const SPORTS = [
  { id: 'course', libelle: 'Course à pied', mesure: 'allure', gps: true, vitesseMaxMs: 11, vitesseArretMs: 0.6, records: true },
  { id: 'trail', libelle: 'Trail', mesure: 'allure', gps: true, vitesseMaxMs: 9, vitesseArretMs: 0.4, records: true },
  { id: 'piste', libelle: 'Piste', mesure: 'allure', gps: true, vitesseMaxMs: 11, vitesseArretMs: 0.6, records: false },
  { id: 'marche', libelle: 'Marche', mesure: 'allure', gps: true, vitesseMaxMs: 4, vitesseArretMs: 0.35, records: false },
  { id: 'randonnee', libelle: 'Randonnée', mesure: 'allure', gps: true, vitesseMaxMs: 4, vitesseArretMs: 0.3, records: false },
  { id: 'velo', libelle: 'Vélo', mesure: 'vitesse', gps: true, vitesseMaxMs: 25, vitesseArretMs: 1.0, records: false },
  { id: 'renforcement', libelle: 'Renforcement', mesure: 'duree', gps: false, vitesseMaxMs: 0, records: false },
  { id: 'mobilite', libelle: 'Mobilité', mesure: 'duree', gps: false, vitesseMaxMs: 0, records: false },
];

const PAR_ID = new Map(SPORTS.map((s) => [s.id, s]));

export function sport(id) {
  return PAR_ID.get(id) || null;
}

export function sportValide(id) {
  return PAR_ID.has(id);
}

/** Libellé par défaut d'une sortie selon l'heure de départ (heure locale de l'appareil). */
export function titreParDefaut(sportId, debutMs) {
  const h = new Date(debutMs).getHours();
  const moment = h < 5 ? 'de nuit' : h < 12 ? 'du matin' : h < 14 ? 'du midi' : h < 18 ? 'de l’après-midi' : 'du soir';
  const noms = {
    course: 'Course', trail: 'Trail', piste: 'Séance sur piste', marche: 'Marche', randonnee: 'Randonnée',
    velo: 'Sortie vélo', renforcement: 'Renforcement', mobilite: 'Mobilité',
  };
  return `${noms[sportId] || 'Sortie'} ${moment}`;
}
