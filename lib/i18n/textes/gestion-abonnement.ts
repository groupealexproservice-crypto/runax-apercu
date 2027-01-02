/**
 * Textes de la gestion d'abonnement et du comparateur. Traduction à relire avant de publier l'anglais.
 */
import { MARQUE } from '@/lib/ecosysteme/marque';
import { textesParLangue } from '@/lib/i18n/typographie';

const fr = {
  metaTitre: 'Mon abonnement',
  titre: 'Mon abonnement',
  lead: `Les quatre offres ${MARQUE}, votre forfait actuel et vos factures. Les prix sont en dollars canadiens, avant taxes.`,
  comparateur: 'Comparer les offres',
  offre: 'Offre',
  prix: 'Prix mensuel avant taxes',
  taxes: 'Taxes du Québec',
  droits: 'Droits compris',
  actuel: 'Forfait actuel',
  gratuit: 'Gratuit',
  factures: 'Factures',
  aucuneFacture: 'Aucune facture enregistrée.',
  paiementFerme:
    'Le paiement n’est pas encore ouvert. Aucun achat ni abonnement ne peut être déclenché ici, et aucune facture n’est émise.',
  choisir: 'Choisir cette offre',
  gerer: 'Gérer ou annuler l’abonnement',
  retour:
    'Stripe vous a renvoyé ici. Le statut s’affiche lorsque l’avis de paiement est reçu : cette page seule ne confirme aucun débit.',
  annule: 'La page de paiement a été fermée. Rien n’a été débité.',
  droitsLibelles: {
    journal: 'Journal',
    'plans-base': 'Plans de base',
    communaute: 'Communauté',
    academie: 'Académie',
    'analyse-avancee': 'Analyse avancée',
    'nutrition-suivi': 'Suivi nutritionnel',
    'performance-lab': 'Performance Lab',
    'plans-adaptatifs': 'Plans adaptatifs',
    'prediction-course': 'Prédiction de course',
    'coaching-humain': 'Coaching humain',
  },
};

export type TextesGestionAbonnement = typeof fr;

const en: TextesGestionAbonnement = {
  metaTitre: 'My subscription',
  titre: 'My subscription',
  lead: `The four ${MARQUE} plans, your current plan and your invoices. Prices are in Canadian dollars, before tax.`,
  comparateur: 'Compare plans',
  offre: 'Plan',
  prix: 'Monthly price before tax',
  taxes: 'Québec taxes',
  droits: 'Included rights',
  actuel: 'Current plan',
  gratuit: 'Free',
  factures: 'Invoices',
  aucuneFacture: 'No invoice recorded.',
  paiementFerme: 'Payment is not open yet. No purchase or subscription can be started here, and no invoice is issued.',
  choisir: 'Choose this plan',
  gerer: 'Manage or cancel the subscription',
  retour:
    'Stripe sent you back here. The status appears once the payment notice is received: this page alone does not confirm any charge.',
  annule: 'The payment page was closed. Nothing was charged.',
  droitsLibelles: {
    journal: 'Log',
    'plans-base': 'Basic plans',
    communaute: 'Community',
    academie: 'Academy',
    'analyse-avancee': 'Advanced analysis',
    'nutrition-suivi': 'Nutrition tracking',
    'performance-lab': 'Performance Lab',
    'plans-adaptatifs': 'Adaptive plans',
    'prediction-course': 'Race prediction',
    'coaching-humain': 'Human coaching',
  },
};

export const textesGestionAbonnement = textesParLangue<TextesGestionAbonnement>({ fr, en });
