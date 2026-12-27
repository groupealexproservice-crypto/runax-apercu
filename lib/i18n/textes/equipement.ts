/** Textes de l'équipement (Mon espace) et du choix de la paire sur une sortie, par langue. */
import type { Locale } from '../locales';

interface TextesEquipement {
  metaTitre: string;
  titre: string;
  lead: string;
  paires: string;
  vide: string;
  usage: { un: string; plusieurs: string; aucune: string };
  rangees: string;
  ranger: string;
  reprendre: string;
  supprimer: string;
  supprimerIndice: string;
  supprimerBouton: string;
  ajouter: string;
  nom: string;
  nomIndice: string;
  km: string;
  kmIndice: string;
  ajouterBouton: string;
  sansPaire: string;
  sansPaireIndice: string;
  sorties: string;
  paire: string;
  choisir: string;
  attribuer: string;
  note: string;
  sortie: { titre: string; aucune: string; bouton: string; vide: string; lien: string };
}

export const textesEquipement: Record<Locale, TextesEquipement> = {
  fr: {
    metaTitre: 'Équipement',
    titre: 'Vos chaussures',
    lead: 'Les kilomètres de chaque paire, comptés depuis votre journal. Personne d’autre ne les voit.',
    paires: 'Paires en service',
    vide: 'Aucune paire pour l’instant.',
    usage: { un: '1 sortie du journal', plusieurs: '{nombre} sorties du journal', aucune: 'aucune sortie du journal' },
    rangees: 'Paires rangées',
    ranger: 'Ranger',
    reprendre: 'Remettre en service',
    supprimer: 'Supprimer « {nom} »',
    supprimerIndice: 'La paire et ses liens avec vos sorties sont effacés. Vos sorties restent.',
    supprimerBouton: 'Supprimer la paire',
    ajouter: 'Ajouter une paire',
    nom: 'Nom de la paire',
    nomIndice: 'Modèle, couleur, ou ce qui vous aide à la reconnaître.',
    km: 'Kilomètres déjà courus',
    kmIndice: 'Facultatif. Laissez vide pour une paire neuve.',
    ajouterBouton: 'Ajouter la paire',
    sansPaire: 'Sorties sans paire',
    sansPaireIndice: 'Cochez les sorties faites avec une même paire. Les 20 plus récentes sont listées.',
    sorties: 'Sorties',
    paire: 'Paire portée',
    choisir: 'Choisir une paire',
    attribuer: 'Enregistrer la paire',
    note: 'Ce compte ne dit pas quand changer de chaussures : l’usure dépend du modèle, du terrain et de la personne.',
    sortie: {
      titre: 'Chaussures',
      aucune: 'Aucune paire',
      bouton: 'Enregistrer la paire',
      vide: 'Ajoutez une paire pour compter ses kilomètres.',
      lien: 'Voir mes chaussures',
    },
  },
  en: {
    metaTitre: 'Gear',
    titre: 'Your shoes',
    lead: 'Distance for each pair, counted from your journal. Only you can see it.',
    paires: 'Pairs in use',
    vide: 'No pairs yet.',
    usage: { un: '1 run in the journal', plusieurs: '{nombre} runs in the journal', aucune: 'no runs in the journal' },
    rangees: 'Retired pairs',
    ranger: 'Retire',
    reprendre: 'Use again',
    supprimer: 'Delete “{nom}”',
    supprimerIndice: 'The pair and its links to your runs are deleted. Your runs stay.',
    supprimerBouton: 'Delete the pair',
    ajouter: 'Add a pair',
    nom: 'Pair name',
    nomIndice: 'Model, color, or anything that helps you recognize it.',
    km: 'Kilometers already run',
    kmIndice: 'Optional. Leave empty for a new pair.',
    ajouterBouton: 'Add the pair',
    sansPaire: 'Runs without a pair',
    sansPaireIndice: 'Select the runs done in the same pair. The 20 most recent are listed.',
    sorties: 'Runs',
    paire: 'Pair worn',
    choisir: 'Choose a pair',
    attribuer: 'Save the pair',
    note: 'This count does not tell you when to replace your shoes: wear depends on the model, the terrain and the runner.',
    sortie: {
      titre: 'Shoes',
      aucune: 'No pair',
      bouton: 'Save the pair',
      vide: 'Add a pair to count its kilometers.',
      lien: 'See my shoes',
    },
  },
};
