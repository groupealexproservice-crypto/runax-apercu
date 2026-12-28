/**
 * Textes de Mon espace, quatrième partie : « Mes plans » (liste, plan enregistré, calendrier, modification), par
 * langue. Même type dans les deux langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie
 * qu'aucun n'est vide et que les marques « {nom} » sont les mêmes. Le plan lui-même (titre, séances) est gardé en
 * français, tel qu'enregistré, et montré dans la langue de la page par planDansLaLangue
 * (lib/domain/plans-enregistres.ts) ; le badge, les semaines et le générateur viennent de lib/i18n/textes/plans.ts, les
 * séances à répétitions et les écarts d'allure de seances.ts ; les réponses des actions sont dans messages/*.json
 * (« plan »). Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesMesPlans {
  fil: { plans: string; plan: string; calendrier: string; modifier: string };
  liste: {
    metaTitre: string;
    titre: string;
    lead: string;
    aucun: string;
    /** Suite de la phrase précédente, sur une page sans plan. */
    aucunSuite: string;
    /** Marque « {date} » : date de l'enregistrement. */
    enregistre: string;
    /** Marques « {n} » (plans enregistrés) et « {max} » (limite par compte). */
    compte: Formes;
    creer: string;
    retour: string;
  };
  plan: {
    metaTitre: string;
    lead: string;
    calendrier: string;
    modifier: string;
    copieTexte: string;
    copier: string;
    /** Marque « {max} » : limite de plans par compte. */
    limite: string;
    supprimerTitre: string;
    supprimerTexte: string;
    supprimer: string;
    /** Affiché quand le plan est montré tel qu'enregistré, en français (le générateur a changé depuis). */
    telQuEnregistre: string;
    allures: {
      titre: string;
      /** Marque « {niveau} ». */
      niveau: string;
      sansNiveau: string;
      profil: string;
      /** Marques « {titre} », « {km} » et « {duree} ». */
      reference: string;
      estimation: string;
      /** Marques « {zone} » et « {allure} ». */
      zone: string;
      aucune: string;
    };
  };
  calendrier: {
    metaTitre: string;
    titre: string;
    debut: string;
    aide: string;
    afficher: string;
    dateInvalide: string;
    /** Marque « {date} » : lundi de la première semaine. */
    premiereSemaine: string;
    /** Marques « {debut} » et « {fin} ». */
    periode: string;
    /** Entre la date et le titre d'une séance : « lundi 4 janvier : Footing facile · 30 min ». */
    avantSeance: string;
    /** Sorties enregistrées le jour de la séance ; marques « {duree} » et « {km} ». */
    realise: string;
    retour: string;
  };
  /** Le plan dans le calendrier de la personne ; marques « {date} » : lundi de la première semaine. */
  place: {
    liste: string;
    titre: string;
    non: string;
    oui: string;
    placer: string;
    deplacer: string;
    retirer: string;
    voir: string;
  };
  modifier: { metaTitre: string; titre: string; lead: string };
}

export const textesMesPlans = textesParLangue<TextesMesPlans>({
  fr: {
    fil: { plans: 'Mes plans', plan: 'Plan enregistré', calendrier: 'Calendrier', modifier: 'Modifier' },
    liste: {
      metaTitre: 'Mes plans enregistrés',
      titre: 'Mes plans enregistrés',
      lead: "Des plans d'exemple que vous avez gardés. Aucun n'est validé par un entraîneur.",
      aucun: 'Aucun plan enregistré pour l’instant.',
      aucunSuite: 'Créez un plan d’exemple selon vos jours libres et enregistrez-le. Il s’ouvrira d’ici.',
      enregistre: 'Enregistré le {date} · exemple, non validé par un entraîneur',
      compte: { un: '{n} plan sur {max} possibles.', plusieurs: '{n} plans sur {max} possibles.' },
      creer: 'Créer un plan d’exemple',
      retour: 'Retour à Mon espace',
    },
    plan: {
      metaTitre: 'Plan enregistré',
      lead: "Plan d'exemple enregistré. Il doit être validé par un entraîneur avant usage.",
      calendrier: 'Placer dans un calendrier',
      modifier: 'Modifier les paramètres',
      copieTexte: "La copie garde le même contenu et s'ajoute à vos plans. Ce plan ne change pas.",
      copier: 'Dupliquer ce plan',
      limite: 'Vous avez {max} plans enregistrés. Supprimez-en un pour dupliquer celui-ci.',
      supprimerTitre: 'Supprimer ce plan',
      supprimerTexte: 'Ce plan est effacé de Mon espace. Cette action est définitive.',
      supprimer: 'Supprimer définitivement ce plan',
      telQuEnregistre: 'Ce plan est montré tel qu’il a été enregistré, en français : le générateur a changé depuis.',
      allures: {
        titre: 'Allures calculées',
        niveau: 'Niveau déclaré : {niveau}.',
        sansNiveau: 'Niveau non déclaré.',
        profil: 'Mettre à jour le profil de coureur',
        reference: 'Référence de votre journal : {titre}, {km} km en {duree}.',
        estimation:
          'Ces allures sont une estimation (formule de Riegel), à valider par un entraîneur. Elles ne remplacent pas un avis médical.',
        zone: '{zone} : {allure}',
        aucune:
          'Aucune sortie d’au moins 1 km dans votre journal. Les allures seront calculées à partir d’une sortie réelle.',
      },
    },
    calendrier: {
      metaTitre: 'Calendrier du plan',
      titre: 'Calendrier du plan',
      debut: 'Lundi de la première semaine',
      aide: 'Chaque séance est placée au jour prévu. Si la date choisie n’est pas un lundi, la semaine commence au lundi précédent. Le calendrier ne tient pas compte de vos autres engagements et n’envoie aucun rappel.',
      afficher: 'Afficher le calendrier',
      dateInvalide: 'Date invalide : indiquez une date complète.',
      premiereSemaine: 'La semaine 1 commence le {date}.',
      periode: 'Du {debut} au {fin}.',
      avantSeance: ' : ',
      realise: 'au journal : {duree}, {km} km',
      retour: 'Retour au plan',
    },
    place: {
      liste: 'Dans votre calendrier à partir du {date}',
      titre: 'Dans votre calendrier',
      non: 'Ce plan n’est pas dans votre calendrier. Affichez-le à partir d’un lundi, puis placez-le : vos autres dates ne changent pas.',
      oui: 'Les séances de ce plan sont dans votre calendrier à partir du {date}.',
      placer: 'Placer à partir du {date}',
      deplacer: 'Déplacer au {date}',
      retirer: 'Retirer de mon calendrier',
      voir: 'Voir mon calendrier',
    },
    modifier: {
      metaTitre: 'Modifier le plan',
      titre: 'Modifier le plan',
      lead: "Les paramètres changent et le plan est régénéré à partir d'eux. Le plan reste un exemple, à valider par un entraîneur.",
    },
  },
  en: {
    fil: { plans: 'My plans', plan: 'Saved plan', calendrier: 'Calendar', modifier: 'Edit' },
    liste: {
      metaTitre: 'My saved plans',
      titre: 'My saved plans',
      lead: 'Sample plans you have kept. None of them is approved by a coach.',
      aucun: 'No saved plan yet.',
      aucunSuite: 'Create a sample plan around your free days and save it. It will open from here.',
      enregistre: 'Saved on {date} · sample, not approved by a coach',
      compte: { un: 'Saved plans: {n} of {max}.', plusieurs: 'Saved plans: {n} of {max}.' },
      creer: 'Create a sample plan',
      retour: 'Back to My space',
    },
    plan: {
      metaTitre: 'Saved plan',
      lead: 'Saved sample plan. It must be approved by a coach before use.',
      calendrier: 'Place in a calendar',
      modifier: 'Edit the settings',
      copieTexte: 'The copy keeps the same content and is added to your plans. This plan does not change.',
      copier: 'Duplicate this plan',
      limite: 'You have {max} saved plans. Delete one to duplicate this one.',
      supprimerTitre: 'Delete this plan',
      supprimerTexte: 'This plan is erased from My space. This cannot be undone.',
      supprimer: 'Permanently delete this plan',
      telQuEnregistre: 'This plan is shown as it was saved, in French: the plan generator has changed since then.',
      allures: {
        titre: 'Calculated paces',
        niveau: 'Declared level: {niveau}.',
        sansNiveau: 'No level declared.',
        profil: 'Update the runner profile',
        reference: 'Reference from your log: {titre}, {km} km in {duree}.',
        estimation:
          'These paces are an estimate (Riegel formula), to be approved by a coach. They do not replace medical advice.',
        zone: '{zone}: {allure}',
        aucune: 'No run of at least 1 km in your log. Paces will be calculated from a real run.',
      },
    },
    calendrier: {
      metaTitre: 'Plan calendar',
      titre: 'Plan calendar',
      debut: 'Monday of the first week',
      aide: 'Each session is placed on its planned day. If the chosen date is not a Monday, the week starts on the Monday before. The calendar does not take your other commitments into account and sends no reminders.',
      afficher: 'Show the calendar',
      dateInvalide: 'Invalid date: enter a full date.',
      premiereSemaine: 'Week 1 starts on {date}.',
      periode: 'From {debut} to {fin}.',
      avantSeance: ': ',
      realise: 'in your log: {duree}, {km} km',
      retour: 'Back to the plan',
    },
    place: {
      liste: 'In your calendar from {date}',
      titre: 'In your calendar',
      non: 'This plan is not in your calendar. Show it from a Monday, then place it: your other dates do not change.',
      oui: 'The sessions of this plan are in your calendar from {date}.',
      placer: 'Place it from {date}',
      deplacer: 'Move it to {date}',
      retirer: 'Remove from my calendar',
      voir: 'See my calendar',
    },
    modifier: {
      metaTitre: 'Edit the plan',
      titre: 'Edit the plan',
      lead: 'The settings change and the plan is regenerated from them. The plan remains a sample, to be approved by a coach.',
    },
  },
});
