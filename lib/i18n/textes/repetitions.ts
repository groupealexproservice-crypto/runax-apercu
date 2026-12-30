/** Textes des répétitions d'une course. Même forme dans les deux langues ; aucun conseil. */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';
import type { Essai } from '@/lib/performance-lab/repetitions-bornes';

interface TextesRepetitions {
  titre: string;
  lead: string;
  vide: string;
  essais: Record<Essai, string>;
  essaye: string;
  /** Marques « {km} », « {temps} » et « {allure} ». */
  mesures: string;
  /** Marques « {n} », « {mesures} » et « {allure} ». */
  allureVisee: Formes;
  sansTemps: string;
  sansPassages: string;
  pris: string;
  bilan: string;
  ajouter: string;
  aucuneSortie: string;
  form: {
    sortie: string;
    choisir: string;
    essais: string;
    pris: string;
    prisIndice: string;
    bilan: string;
    bilanIndice: string;
    /** Marque « {max} ». */
    long: string;
    enregistrer: string;
  };
  modifier: string;
  supprimer: string;
  supprimerIndice: string;
  supprimerBouton: string;
  /** Sur la page d'une stratégie. */
  essayes: { titre: string; lien: string };
}

export const textesRepetitions = textesParLangue<TextesRepetitions>({
  fr: {
    titre: 'Répétitions',
    lead: 'Une répétition est une sortie où vous avez essayé ce que vous ferez le jour de la course. Personne d’autre ne lit vos notes. Supprimer la sortie ou la course les efface.',
    vide: 'Aucune répétition notée pour cette course.',
    essais: { allure: 'Allure', ravitaillement: 'Ravitaillement', materiel: 'Matériel', parcours: 'Parcours' },
    essaye: 'Essayé',
    mesures: '{km} km en {temps}, soit {allure} /km',
    allureVisee: {
      un: '{n} kilomètre sur {mesures} à l’allure visée de {allure} /km, à 2 % près et sans tenir compte du relief.',
      plusieurs:
        '{n} kilomètres sur {mesures} à l’allure visée de {allure} /km, à 2 % près et sans tenir compte du relief.',
    },
    sansTemps: 'Ajoutez un temps visé à cette course pour compter les kilomètres courus à cette allure.',
    sansPassages: 'Cette sortie n’a pas de temps par kilomètre : importez son fichier pour les avoir.',
    pris: 'Pris pendant la sortie',
    bilan: 'À retenir',
    ajouter: 'Noter une répétition',
    aucuneSortie:
      'Votre journal n’a aucune course à pied à proposer d’ici là. Les sorties venues de Strava ne servent pas au laboratoire.',
    form: {
      sortie: 'Sortie du journal',
      choisir: 'Choisir une sortie',
      essais: 'Ce que vous avez essayé',
      pris: 'Ce que vous avez pris',
      prisIndice: 'Facultatif : quoi, quand et en quelle quantité. Cette page ne conseille ni aliment ni quantité.',
      bilan: 'Ce que vous en retenez',
      bilanIndice: 'Facultatif. N’écrivez rien sur votre santé : ce champ n’est pas prévu pour cela.',
      long: 'Écrivez {max} caractères au plus.',
      enregistrer: 'Enregistrer la répétition',
    },
    modifier: 'Modifier ces notes',
    supprimer: 'Supprimer cette répétition',
    supprimerIndice: 'Vos notes sont effacées. La sortie reste dans votre journal.',
    supprimerBouton: 'Supprimer la répétition',
    essayes: { titre: 'Essayé en répétition', lien: 'Voir les répétitions de cette course' },
  },
  en: {
    titre: 'Rehearsals',
    lead: 'A rehearsal is an activity where you tried what you will do on race day. Nobody else reads your notes. Deleting the activity or the race erases them.',
    vide: 'No rehearsal noted for this race.',
    essais: { allure: 'Pace', ravitaillement: 'Refuelling', materiel: 'Gear', parcours: 'Course' },
    essaye: 'Tried',
    mesures: '{km} km in {temps}, or {allure} /km',
    allureVisee: {
      un: '{n} kilometre out of {mesures} at the goal pace of {allure} /km, within 2% and not adjusted for hills.',
      plusieurs:
        '{n} kilometres out of {mesures} at the goal pace of {allure} /km, within 2% and not adjusted for hills.',
    },
    sansTemps: 'Add a target time to this race to count the kilometres run at that pace.',
    sansPassages: 'This activity has no time per kilometre: import its file to get them.',
    pris: 'Taken during the activity',
    bilan: 'What to remember',
    ajouter: 'Note a rehearsal',
    aucuneSortie: 'Your log has no run to offer before then. Activities that came from Strava are not used in the lab.',
    form: {
      sortie: 'Activity from the log',
      choisir: 'Choose an activity',
      essais: 'What you tried',
      pris: 'What you took',
      prisIndice: 'Optional: what, when and how much. This page does not recommend any food or quantity.',
      bilan: 'What you take from it',
      bilanIndice: 'Optional. Write nothing about your health: this field is not meant for it.',
      long: 'Write {max} characters at most.',
      enregistrer: 'Save the rehearsal',
    },
    modifier: 'Edit these notes',
    supprimer: 'Delete this rehearsal',
    supprimerIndice: 'Your notes are erased. The activity stays in your log.',
    supprimerBouton: 'Delete the rehearsal',
    essayes: { titre: 'Tried in rehearsal', lien: 'See the rehearsals for this race' },
  },
});
