/**
 * Questions fréquentes. Les réponses non décidées disent « à confirmer » en toutes lettres.
 * Le texte des réponses est simple (pas de HTML) pour servir aussi aux données FAQPage.
 */
import { abonnement, detailQuebec } from '@/domain/offre';
import { formaterPrix } from '@/domain/format';
import type { RouteId } from '@/i18n/routes';

export interface Question {
  question: string;
  reponse: string;
  aConfirmer?: boolean;
  lien?: { routeId: RouteId; texte: string };
}

export interface Groupe {
  titre: string;
  questions: readonly Question[];
}

const prix = (c: number) => formaterPrix(c, 'fr');
const tps = detailQuebec.lignes.find((l) => l.code === 'TPS')?.montantCents ?? 0;
const tvq = detailQuebec.lignes.find((l) => l.code === 'TVQ')?.montantCents ?? 0;

export const faq: readonly Groupe[] = [
  {
    titre: "L'abonnement",
    questions: [
      {
        question: "Combien coûte l'abonnement ?",
        reponse: `${prix(abonnement.htCents)} CA par mois avant taxes, soit ${prix(detailQuebec.ttcCents)} taxes incluses au Québec (TPS ${prix(tps)} et TVQ ${prix(tvq)}). C'est la seule offre.`,
        lien: { routeId: 'abonnement', texte: "Voir l'abonnement" },
      },
      {
        question: "Quand pourrai-je m'abonner ?",
        reponse:
          "Le paiement n'est pas encore ouvert. Le bouton d'abonnement indique « Bientôt disponible » jusqu'à l'ouverture.",
      },
      {
        question: "Que comprend l'abonnement ?",
        reponse:
          'Une discipline au choix : piste, route ou trail. Le détail de ce qui est inclus est sur la page abonnement.',
        lien: { routeId: 'abonnement', texte: 'Ce qui est inclus' },
      },
      {
        question: 'Puis-je changer de discipline ?',
        reponse:
          'Oui, le changement de discipline est prévu dans votre espace membre. Sa fréquence et son délai sont à confirmer.',
        aConfirmer: true,
      },
      {
        question: 'Y a-t-il un essai gratuit ou une offre annuelle ?',
        reponse: 'Ces deux options sont à confirmer. Aucune n’est proposée pour le moment.',
        aConfirmer: true,
      },
      {
        question: 'Comment résilier ?',
        reponse:
          'Depuis votre espace membre, sans avoir à justifier votre choix. Les règles de remboursement sont à confirmer.',
        aConfirmer: true,
      },
    ],
  },
  {
    titre: 'Les disciplines',
    questions: [
      {
        question: 'Quelles disciplines propose BENEX ATHLETIC ?',
        reponse: 'Trois : la piste, la route et le trail.',
        lien: { routeId: 'programmes', texte: 'Voir les programmes' },
      },
      {
        question: 'Je débute. Est-ce pour moi ?',
        reponse:
          'Oui. Chaque discipline propose un niveau pour débuter. Avant de commencer, consultez un professionnel de la santé, surtout si vous reprenez le sport.',
        lien: { routeId: 'avertissementSante', texte: "Lire l'avertissement santé" },
      },
      {
        question: 'Qui écrit les programmes ?',
        reponse:
          "BENEX ATHLETIC travaille avec Alexandre Ben Amor, athlète et coach. L'auteur des plans publiés est à confirmer. Les plans affichés aujourd'hui sont des exemples à valider par un entraîneur.",
        aConfirmer: true,
        lien: { routeId: 'athleteCoach', texte: 'Athlète et coach' },
      },
    ],
  },
  {
    titre: 'La course gratuite',
    questions: [
      {
        question: "Qu'est-ce que la course gratuite ?",
        reponse:
          'Une course de groupe chaque semaine à Montréal, ouverte à tous les niveaux. Elle est gratuite, avec ou sans abonnement.',
        lien: { routeId: 'courseGratuite', texte: 'La course gratuite' },
      },
      {
        question: 'Où et quand a-t-elle lieu ?',
        reponse:
          'Le lieu, le jour et l’heure sont à confirmer. Ils seront publiés sur la page de la course.',
        aConfirmer: true,
      },
    ],
  },
  {
    titre: 'Santé et données',
    questions: [
      {
        question: 'Les plans remplacent-ils un entraîneur ou un médecin ?',
        reponse:
          'Non. Les plans sont des repères généraux, pas un avis médical. Arrêtez-vous en cas de douleur et consultez un professionnel de la santé.',
        lien: { routeId: 'avertissementSante', texte: "Lire l'avertissement santé" },
      },
      {
        question: 'Quelles données personnelles collectez-vous ?',
        reponse:
          "Seulement ce qui sert au service, selon la Loi 25 du Québec. Vous pouvez demander l'accès à vos données, leur correction, leur export ou leur suppression.",
        lien: { routeId: 'confidentialite', texte: 'Politique de confidentialité' },
      },
      {
        question: 'Mes fichiers de course quittent-ils mon appareil ?',
        reponse:
          'Non. Les fichiers GPX, TCX et FIT sont lus directement dans votre navigateur. Rien n’est envoyé sans votre accord.',
      },
      {
        question: 'Qui est Alex ?',
        reponse:
          "Alex est l'assistant automatique de BENEX ATHLETIC. Il ne remplace pas un coach ni un professionnel de la santé. Il n'est pas activé pour le moment.",
      },
    ],
  },
];

/** Toutes les questions, à plat, pour les données structurées. */
export const toutesLesQuestions = faq.flatMap((g) => g.questions);
