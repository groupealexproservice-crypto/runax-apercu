/**
 * Textes de l'espace coach : la liste des athlètes et le suivi d'une personne (ses programmes), par langue. Même type
 * dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide,
 * que les marques « {nom} » sont les mêmes et que le français reprend mot pour mot les textes d'avant la traduction,
 * sauf le nombre de programmes publiés, maintenant accordé.
 *
 * Les statuts, les boutons d'un programme et les avis après une décision sont dans lib/domain/coaching.ts ; les réponses
 * des actions, dans messages/*.json (« coaching »). Un programme est montré tel que le coach l'a écrit : la plateforme
 * ne le traduit pas. « Mon coaching », la page de l'athlète, a ses textes dans coaching.ts. Traduction à relire
 * (docs/a-confirmer.md, point 7).
 */
import type { Locale } from '@/lib/i18n/locales';
import type { Formes } from '@/lib/i18n/remplir';

interface TextesEspaceCoach {
  /** Surtitre et fil d'Ariane des deux pages. */
  espace: string;
  athletes: {
    metaTitre: string;
    titre: string;
    lead: string;
    aucun: string;
    /** À la suite du statut ; marque « {n} ». */
    publies: Formes;
    ouvrir: string;
    enAttente: string;
  };
  suivi: {
    metaTitre: string;
    /** Marque « {pseudo} ». */
    titre: string;
    lead: string;
    nouveau: string;
    programmes: string;
    aucun: string;
    /** À la suite du statut ; marque « {date} ». */
    modifie: string;
    publie: string;
    modifier: string;
    enDirect: string;
  };
  formulaire: { titre: string; contenu: string; indice: string; enregistrer: string; creer: string };
}

export const textesEspaceCoach: Record<Locale, TextesEspaceCoach> = {
  fr: {
    espace: 'Espace coach',
    athletes: {
      metaTitre: 'Espace coach',
      titre: 'Mes athlètes',
      lead: 'Vous voyez ici le pseudo des athlètes qui vous sont rattachés et les programmes que vous rédigez. Aucune sortie, donnée de santé ni position n’apparaît dans cet espace.',
      aucun: 'Aucun athlète rattaché pour l’instant. L’équipe RUNAX rattache les athlètes à chaque coach.',
      publies: { un: '{n} programme publié', plusieurs: '{n} programmes publiés' },
      ouvrir: 'Ouvrir le suivi',
      enAttente: 'En attente de l’accord de l’athlète : vous pourrez rédiger un programme après son accord.',
    },
    suivi: {
      metaTitre: 'Suivi athlète',
      titre: 'Suivi de {pseudo}',
      lead: 'Rédigez un programme, puis publiez-le quand il est prêt. L’athlète ne le voit qu’une fois publié, tant que le suivi est actif.',
      nouveau: 'Nouveau programme',
      programmes: 'Programmes',
      aucun: 'Aucun programme pour l’instant.',
      modifie: 'modifié le {date}',
      publie: 'dernière publication le {date}',
      modifier: 'Modifier ce programme',
      enDirect: 'Un programme publié se modifie en direct : l’athlète voit tout de suite la nouvelle version.',
    },
    formulaire: {
      titre: 'Titre du programme',
      contenu: 'Contenu',
      indice: 'Texte libre : séances, consignes, durées. Il ne remplace pas un avis médical.',
      enregistrer: 'Enregistrer les modifications',
      creer: 'Créer le brouillon',
    },
  },
  en: {
    espace: 'Coach area',
    athletes: {
      metaTitre: 'Coach area',
      titre: 'My athletes',
      lead: 'Here you see the usernames of the athletes assigned to you and the programs you write. No run, health data or location appears in this area.',
      aucun: 'No athletes assigned yet. The RUNAX team assigns athletes to each coach.',
      publies: { un: '{n} published program', plusieurs: '{n} published programs' },
      ouvrir: 'Open the coaching page',
      enAttente: 'Waiting for the athlete to accept: you can write a program after that.',
    },
    suivi: {
      metaTitre: 'Athlete coaching',
      titre: 'Coaching for {pseudo}',
      lead: 'Write a program, then publish it when it is ready. The athlete sees it only once it is published, while the coaching is active.',
      nouveau: 'New program',
      programmes: 'Programs',
      aucun: 'No programs yet.',
      modifie: 'edited on {date}',
      publie: 'last published on {date}',
      modifier: 'Edit this program',
      enDirect: 'A published program is edited live: the athlete sees the new version right away.',
    },
    formulaire: {
      titre: 'Program title',
      contenu: 'Content',
      indice: 'Free text: sessions, instructions, durations. It does not replace medical advice.',
      enregistrer: 'Save changes',
      creer: 'Create the draft',
    },
  },
};
