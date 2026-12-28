/** Textes de la page des zones et des mesures du laboratoire. Même forme dans les deux langues ; aucune promesse. */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

/** Raison d'un refus du service (lib/serveur/mesures-lab.ts). */
export type RefusMesure =
  'date' | 'dateFuture' | 'vitesse' | 'ordre' | 'dejaCetteDate' | 'tropDeMesures' | 'introuvable';

interface TextesZones {
  metaTitre: string;
  kicker: string;
  lead: string;
  zones: {
    titre: string;
    vide: string;
    source: string;
    zone1: string;
    zone2: string;
    zone3: string;
    largeur: string;
    ancienne: string;
    age: Formes;
    jourMeme: string;
    limite: string;
    details: string;
    methodeNom: string;
    methode: string;
    lectureNom: string;
    lecture: string;
  };
  seuils: {
    titre: string;
    intro: string;
    date: string;
    premier: string;
    second: string;
    indice: string;
    enregistrer: string;
    enregistres: string;
    gardes: string;
    aucun: string;
    ligne: string;
    corrigee: string;
    corriger: string;
    corrigerBouton: string;
    corriges: string;
    supprimer: string;
    supprimerAvertissement: string;
    supprimerBouton: string;
    supprimee: string;
  };
  autres: {
    titre: string;
    intro: string;
    ligne: string;
    provenances: { mesuree: string; declaree: string; estimee: string };
    supprimer: string;
    supprimerAvertissement: string;
  };
  absents: { titre: string; texte: string };
  lien: string;
  refus: Record<RefusMesure, string>;
}

export const textesZones = textesParLangue<TextesZones>({
  fr: {
    metaTitre: 'Zones d’entraînement',
    kicker: 'Laboratoire',
    lead: 'Des limites d’allure tirées d’une mesure, jamais de l’âge. Elles ne changent ni votre score, ni vos estimations, ni votre plan.',
    zones: {
      titre: 'Vos zones d’allure',
      vide: 'Aucune zone : il faut les deux vitesses de seuil d’un test en laboratoire.',
      source: 'Test en laboratoire du {date} : premier seuil à {v1} km/h, second seuil à {v2} km/h.',
      zone1: 'Zone 1, sous le premier seuil : plus lent que {a1}.',
      zone2: 'Zone 2, entre les deux seuils : de {a1} à {a2}.',
      zone3: 'Zone 3, au-dessus du second seuil : plus rapide que {a2}.',
      largeur: 'Marge d’erreur inconnue : elle dépend du laboratoire. Son rapport peut la donner.',
      ancienne: 'Mesure ancienne',
      age: { un: 'Mesure d’il y a {n} jour.', plusieurs: 'Mesure d’il y a {n} jours.' },
      jourMeme: 'Mesure d’aujourd’hui.',
      limite:
        'Ces zones décrivent une intensité. Elles ne disent pas combien courir dans chacune, et aucune personne qualifiée n’a encore relu cette page. Ce n’est pas un avis médical.',
      details: 'Comment ces zones sont-elles tracées ?',
      methodeNom: 'Méthode',
      methode:
        'Trois zones séparées par les deux seuils mesurés (Seiler et Kjerland, 2006, skieurs de fond juniors). L’allure est 60 minutes divisées par la vitesse. Au-delà de {jours} jours, la mesure est dite ancienne : ce délai est un choix du produit.',
      lectureNom: 'Fiabilité publiée',
      lecture:
        'D’un test à l’autre, moins de 3,1 % de variation chez 22 hommes entraînés à la course (Cerezuela-Espejo et coll., 2018). Rien ne dit que votre laboratoire fait aussi bien.',
    },
    seuils: {
      titre: 'Seuils mesurés en laboratoire',
      intro:
        'Recopiez les deux vitesses écrites sur le rapport du test. Elles servent à tracer vos trois zones, sur cette page seulement : ni coach, ni club, ni calcul d’une autre page ne les lit.',
      date: 'Date du test',
      premier: 'Vitesse au premier seuil (km/h)',
      second: 'Vitesse au second seuil (km/h)',
      indice: 'De {min} à {max} km/h, par exemple 12,5.',
      enregistrer: 'Enregistrer les seuils',
      enregistres: 'Seuils enregistrés.',
      gardes: 'Seuils gardés',
      aucun: 'Aucun seuil gardé.',
      ligne: '{date} : {v1} et {v2} km/h',
      corrigee: 'Corrigée le {date}.',
      corriger: 'Corriger les seuils du {date}',
      corrigerBouton: 'Enregistrer la correction',
      corriges: 'Seuils corrigés.',
      supprimer: 'Supprimer les seuils du {date}',
      supprimerAvertissement:
        'Les deux vitesses sont effacées et ne peuvent pas être retrouvées. Leurs zones disparaissent.',
      supprimerBouton: 'Supprimer définitivement',
      supprimee: 'Mesure supprimée.',
    },
    autres: {
      titre: 'Autres mesures gardées',
      intro: 'Aucun calcul ne lit ces mesures. Vous pouvez les supprimer.',
      ligne: '{type} : {valeur} {unite}, {provenance} le {date}',
      provenances: { mesuree: 'mesurée', declaree: 'déclarée', estimee: 'estimée' },
      supprimer: 'Supprimer « {type} » du {date}',
      supprimerAvertissement: 'La mesure est effacée et ne peut pas être retrouvée.',
    },
    absents: {
      titre: 'Ce que cette page ne demande pas',
      texte:
        'Fréquence cardiaque, VO₂max, lactate, poids : aucun calcul ne s’en sert, et ce sont des données de santé. Des zones de fréquence cardiaque demanderaient un accord propre à cet usage ; elles n’existent pas encore.',
    },
    lien: 'Zones et mesures du laboratoire',
    refus: {
      date: 'Indiquez la date du test, depuis 1950.',
      dateFuture: 'La date du test ne peut pas être dans le futur.',
      vitesse: 'Indiquez une vitesse entre {min} et {max} km/h, par exemple 12,5.',
      ordre: 'La vitesse au second seuil doit être plus rapide que la première.',
      dejaCetteDate: 'Des seuils existent déjà à cette date : corrigez-les plutôt.',
      tropDeMesures: 'Vous gardez déjà le nombre maximal de tests. Supprimez-en un d’abord.',
      introuvable: 'Cette mesure est introuvable. Actualisez la page.',
    },
  },
  en: {
    metaTitre: 'Training zones',
    kicker: 'Lab',
    lead: 'Pace limits taken from a measurement, never from age. They change neither your score, nor your estimates, nor your plan.',
    zones: {
      titre: 'Your pace zones',
      vide: 'No zones: both threshold speeds from a laboratory test are needed.',
      source: 'Laboratory test on {date}: first threshold at {v1} km/h, second threshold at {v2} km/h.',
      zone1: 'Zone 1, below the first threshold: slower than {a1}.',
      zone2: 'Zone 2, between the two thresholds: from {a1} to {a2}.',
      zone3: 'Zone 3, above the second threshold: faster than {a2}.',
      largeur: 'Margin of error unknown: it depends on the laboratory. Its report may state it.',
      ancienne: 'Old measurement',
      age: { un: 'Measured {n} day ago.', plusieurs: 'Measured {n} days ago.' },
      jourMeme: 'Measured today.',
      limite:
        'These zones describe an intensity. They do not say how much to run in each, and no qualified person has reviewed this page yet. This is not medical advice.',
      details: 'How are these zones drawn?',
      methodeNom: 'Method',
      methode:
        'Three zones separated by the two measured thresholds (Seiler and Kjerland, 2006, junior cross-country skiers). The pace is 60 minutes divided by the speed. After {jours} days, the measurement is called old: that delay is a product choice.',
      lectureNom: 'Published reliability',
      lecture:
        'From one test to the next, less than 3.1% variation in 22 trained male runners (Cerezuela-Espejo et al., 2018). Nothing says your laboratory does as well.',
    },
    seuils: {
      titre: 'Thresholds measured in a laboratory',
      intro:
        'Copy the two speeds written in the test report. They are used to draw your three zones, on this page only: no coach, club or calculation on another page reads them.',
      date: 'Test date',
      premier: 'Speed at the first threshold (km/h)',
      second: 'Speed at the second threshold (km/h)',
      indice: 'From {min} to {max} km/h, for example 12.5.',
      enregistrer: 'Save the thresholds',
      enregistres: 'Thresholds saved.',
      gardes: 'Saved thresholds',
      aucun: 'No threshold saved.',
      ligne: '{date}: {v1} and {v2} km/h',
      corrigee: 'Corrected on {date}.',
      corriger: 'Correct the thresholds of {date}',
      corrigerBouton: 'Save the correction',
      corriges: 'Thresholds corrected.',
      supprimer: 'Delete the thresholds of {date}',
      supprimerAvertissement: 'Both speeds are erased and cannot be recovered. Their zones disappear.',
      supprimerBouton: 'Delete permanently',
      supprimee: 'Measurement deleted.',
    },
    autres: {
      titre: 'Other saved measurements',
      intro: 'No calculation reads these measurements. You can delete them.',
      ligne: '{type}: {valeur} {unite}, {provenance} on {date}',
      provenances: { mesuree: 'measured', declaree: 'reported', estimee: 'estimated' },
      supprimer: 'Delete “{type}” of {date}',
      supprimerAvertissement: 'The measurement is erased and cannot be recovered.',
    },
    absents: {
      titre: 'What this page does not ask for',
      texte:
        'Heart rate, VO₂max, lactate, weight: no calculation uses them, and they are health data. Heart rate zones would need their own consent; they do not exist yet.',
    },
    lien: 'Zones and lab measurements',
    refus: {
      date: 'Enter the test date, from 1950 on.',
      dateFuture: 'The test date cannot be in the future.',
      vitesse: 'Enter a speed between {min} and {max} km/h, for example 12.5.',
      ordre: 'The speed at the second threshold must be faster than the first.',
      dejaCetteDate: 'Thresholds already exist for this date: correct them instead.',
      tropDeMesures: 'You already keep the maximum number of tests. Delete one first.',
      introuvable: 'This measurement cannot be found. Refresh the page.',
    },
  },
});
