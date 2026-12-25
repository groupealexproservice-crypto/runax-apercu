/**
 * Textes des partenaires, par langue : page publique (/partenaires), parties d'un challenge (marques, codes, lots) et
 * espace partenaire (/mon-espace/partenaire). Même type dans les deux langues ; tests/unit/langues.test.ts vérifie la
 * même forme et les mêmes marques. Ce que dit une marque est écrit par l'équipe dans chaque langue ; l'accord du
 * formulaire est dans lib/domain/partenaires.ts, les règles d'un tirage dans lib/domain/concours.ts, les réponses des
 * actions dans messages/*.json (« partners »). Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { AccesAvantage, ChampDemande, StatutPartenariat } from '@/lib/domain/partenaires';
import { MARQUE } from '@/lib/ecosysteme/marque';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesPartenaires {
  page: {
    metaTitre: string;
    description: string;
    titre: string;
    lead: string;
    ecrire: string;
    engagements: { titre: string; liste: { titre: string; texte: string }[] };
    recoit: { titre: string; liste: string[] };
    challenges: { titre: string; vide: string };
    actuels: { titre: string; vide: string; soutient: string; site: string };
    demande: {
      titre: string;
      lead: string;
      champs: Record<Exclude<ChampDemande, 'accord'>, string>;
      indiceMessage: string;
      bouton: string;
      /** Balise « <lien> » : politique de confidentialité. */
      politique: string;
      /** Marques « {min} » et « {max} ». */
      erreurs: Record<ChampDemande, string>;
    };
  };
  challenge: {
    titre: string;
    mention: string;
    exemple: string;
    /** Marque « {nom} ». */
    site: string;
    codes: {
      titre: string;
      lead: string;
      de: string;
      valable: string;
      ouvre: string;
      fini: string;
      acces: Record<AccesAvantage, string>;
      bouton: string;
      votreCode: string;
      copier: string;
      copie: string;
      aCopier: string;
      rejoindre: string;
      sortie: string;
    };
    lots: {
      titre: string;
      lead: string;
      exemple: string;
      /** Marque « {n} ». */
      semaine: string;
      final: string;
      quantite: Formes;
      /** Marque « {valeur} ». */
      valeur: string;
      de: string;
      regles: string;
    };
    questionLots: { avecLots: string; exemple: string };
  };
  espace: {
    metaTitre: string;
    titre: string;
    lead: string;
    limites: string;
    vide: string;
    /** Balise « <lien> » : /partenaires. */
    videSuite: string;
    accord: string;
    exemple: string;
    aucunPartenariat: string;
    statuts: Record<StatutPartenariat, string>;
    voir: string;
    texte: string;
    aucunTexte: string;
    convenu: string;
    aucunConvenu: string;
    chiffres: {
      titre: string;
      inscrits: string;
      actifs: string;
      sorties: string;
      km: string;
      visites: string;
      nonMesurees: string;
      /** Marque « {n} ». */
      moins: string;
      /** Sorties et kilomètres, tant que trop peu de personnes ont couru. */
      masque: string;
      /** Marque « {n} ». */
      note: string;
    };
    semaines: { legende: string; semaine: string; personnes: string };
    lots: { titre: string; vide: string };
    codes: { titre: string; vide: string; lus: string; utilisations: string; note: string };
    confirmation: {
      attendue: string;
      parMarque: string;
      parEquipe: string;
      confirmer: string;
      retirer: string;
    };
    enregistrer: string;
    carte: { titre: string; texte: string; lien: string };
  };
}

export const textesPartenaires = textesParLangue<TextesPartenaires>({
  fr: {
    page: {
      metaTitre: 'Partenaires',
      description: `Soutenir un challenge collectif de ${MARQUE} : ce que nous demandons à une marque, ce qu’elle reçoit, et comment nous écrire.`,
      titre: 'Soutenir un challenge',
      lead: 'Un lot, un code, un lieu de départ : une marque peut aider un challenge collectif. Voici nos conditions, et ce qu’elle reçoit.',
      ecrire: 'Écrire à l’équipe',
      engagements: {
        titre: 'Ce qu’un partenaire ne change pas',
        liste: [
          {
            titre: 'Un accord écrit d’abord',
            texte: 'Le nom d’une marque ne s’affiche qu’après un accord signé, sur le challenge qu’elle soutient.',
          },
          {
            titre: 'Des nombres, jamais des personnes',
            texte:
              'Un partenaire lit des totaux, à partir de {n} personnes. Il ne reçoit aucun nom, aucune adresse, aucun parcours, aucune donnée de santé.',
          },
          {
            titre: 'Un challenge gratuit',
            texte: 'Participer reste gratuit, et courir plus ne donne jamais plus de chances.',
          },
          {
            titre: 'Des plans à part',
            texte: 'Aucun partenaire ne change un plan d’entraînement, un conseil ou une séance.',
          },
        ],
      },
      recoit: {
        titre: 'Ce qu’il reçoit',
        liste: [
          'Son nom, un lien et un texte approuvé sur la page du challenge.',
          'Un espace où confirmer ses lots et ses codes, et relire ce qui est convenu.',
          'Des totaux : inscriptions, personnes actives, sorties, kilomètres et codes lus.',
        ],
      },
      challenges: {
        titre: 'Challenges à soutenir',
        vide: 'Aucun challenge n’est ouvert pour l’instant. Écrivez-nous pour le prochain.',
      },
      actuels: {
        titre: 'Partenaires actuels',
        vide: 'Aucune marque ne soutient de challenge pour l’instant.',
        soutient: 'Soutient',
        site: 'Site de {nom}',
      },
      demande: {
        titre: 'Écrire à l’équipe',
        lead: 'Dites-nous ce que vous imaginez. Cette demande n’engage à rien : un partenariat commence avec un accord écrit.',
        champs: {
          entreprise: 'Entreprise ou marque',
          nom: 'Votre nom',
          courriel: 'Adresse courriel',
          message: 'Votre idée',
        },
        indiceMessage: 'La ville, la période, ce que vous pourriez offrir.',
        bouton: 'Envoyer la demande',
        politique: 'Lire la <lien>politique de confidentialité</lien>.',
        erreurs: {
          entreprise: 'Écrivez le nom de l’entreprise, de {min} à {max} caractères.',
          nom: 'Écrivez votre nom, de {min} à {max} caractères.',
          courriel: 'Écrivez une adresse courriel complète.',
          message: 'Écrivez de {min} à {max} caractères.',
          accord: 'Cochez cette case : sans votre accord, la demande ne peut pas être gardée.',
        },
      },
    },
    challenge: {
      titre: 'Avec leur soutien',
      mention:
        'Partenariat commercial : la marque soutient ce challenge dans le cadre d’un accord signé. Elle lit des totaux, jamais un nom.',
      exemple: 'Marque d’exemple : elle n’existe pas.',
      site: 'Site de {nom}',
      codes: {
        titre: 'Codes pour les participants',
        lead: 'La marque sait combien de codes ont été lus, jamais par qui.',
        de: 'Offert par {nom}',
        valable: 'Valable du {debut} au {fin}',
        ouvre: 'S’ouvre le {debut}',
        fini: 'Terminé depuis le {fin}',
        acces: {
          inscrits: 'Pour toute personne inscrite',
          'sortie-comptee': 'Dès votre première sortie comptée',
        },
        bouton: 'Lire mon code',
        votreCode: 'Votre code',
        copier: 'Copier le code',
        copie: 'Code copié.',
        aCopier: 'Le code est sélectionné : copiez-le.',
        rejoindre: 'Rejoignez le challenge pour lire ce code.',
        sortie: 'Ce code s’ouvre avec votre première sortie comptée, quelle que soit sa distance.',
      },
      lots: {
        titre: 'Lots',
        lead: 'Chaque lot se gagne par tirage au sort, une fois la semaine close.',
        exemple: 'Exemple : ces lots n’existent pas, et il n’y a rien à gagner.',
        semaine: 'Semaine {n}',
        final: 'Tirage final',
        quantite: { un: '{n} lot.', plusieurs: '{n} lots.' },
        valeur: 'Valeur de {valeur} chacun.',
        de: 'Offert par {nom}',
        regles: 'Règles du tirage',
      },
      questionLots: {
        avecLots: 'Oui, par tirage au sort. Les lots et leurs règles sont sur cette page.',
        exemple: 'Non. Les lots affichés sont des exemples : il n’y a rien à gagner.',
      },
    },
    espace: {
      metaTitre: 'Espace partenaire',
      titre: 'Espace partenaire',
      lead: 'Ce qui est convenu, ce qui s’affiche, et les totaux de vos challenges.',
      limites:
        'Cet espace ne montre aucun nom, aucune adresse, aucun parcours et aucune donnée de santé. Un nombre s’affiche à partir de {n} personnes.',
      vide: 'Aucune marque n’est ouverte à votre compte.',
      videSuite: 'L’équipe ouvre cet accès après un accord signé. <lien>Voir comment devenir partenaire</lien>',
      accord: 'Accord signé le {date}',
      exemple: 'Exemple',
      aucunPartenariat: 'Aucun challenge n’est encore relié à cette marque.',
      statuts: {
        propose: 'En préparation : rien ne s’affiche encore.',
        approuve: 'Approuvé : votre texte s’affiche sur la page du challenge.',
        retire: 'Retiré : rien ne s’affiche plus.',
      },
      voir: 'Voir la page du challenge',
      texte: 'Texte affiché',
      aucunTexte: 'Pas encore écrit.',
      convenu: 'Ce qui est convenu',
      aucunConvenu: 'Pas encore écrit.',
      chiffres: {
        titre: 'Totaux',
        inscrits: 'Personnes inscrites',
        actifs: 'Avec une sortie comptée',
        sorties: 'Sorties comptées',
        km: 'Kilomètres',
        visites: 'Visites de la page',
        nonMesurees: 'Non mesurées',
        moins: 'Moins de {n}',
        masque: 'Pas encore assez de personnes',
        note: 'Sorties et kilomètres s’affichent à partir de {n} personnes actives.',
      },
      semaines: {
        legende: 'Personnes qui ont validé chaque semaine close',
        semaine: 'Semaine',
        personnes: 'Personnes',
      },
      lots: { titre: 'Lots', vide: 'Aucun lot pour ce challenge.' },
      codes: {
        titre: 'Codes',
        vide: 'Aucun code pour ce challenge.',
        lus: 'Codes lus',
        utilisations: 'Utilisations, d’après vos ventes',
        note: 'Le site ne mesure pas les achats : seule votre marque connaît ce nombre.',
      },
      confirmation: {
        attendue: 'À confirmer',
        parMarque: 'Confirmé par votre marque le {date}',
        parEquipe: 'Confirmé par l’équipe le {date}, d’après votre écrit',
        confirmer: 'Confirmer qu’il est disponible',
        retirer: 'Retirer la confirmation',
      },
      enregistrer: 'Enregistrer',
      carte: {
        titre: 'Espace partenaire',
        texte: 'Vos lots, vos codes et les totaux de vos challenges.',
        lien: 'Ouvrir l’espace partenaire',
      },
    },
  },
  en: {
    page: {
      metaTitre: 'Partners',
      description: `Supporting a ${MARQUE} group challenge: what we ask of a brand, what it receives, and how to write to us.`,
      titre: 'Support a challenge',
      lead: 'A prize, a code, a starting point: a brand can help a group challenge. Here are our terms, and what it receives.',
      ecrire: 'Write to the team',
      engagements: {
        titre: 'What a partner does not change',
        liste: [
          {
            titre: 'A written agreement first',
            texte: 'A brand’s name only appears after a signed agreement, on the challenge it supports.',
          },
          {
            titre: 'Numbers, never people',
            texte:
              'A partner reads totals, from {n} people. It receives no name, no address, no route and no health data.',
          },
          {
            titre: 'A free challenge',
            texte: 'Taking part stays free, and running more never gives more chances.',
          },
          {
            titre: 'Training plans kept apart',
            texte: 'No partner changes a training plan, a piece of advice or a session.',
          },
        ],
      },
      recoit: {
        titre: 'What it receives',
        liste: [
          'Its name, a link and an approved text on the challenge page.',
          'A space to confirm its prizes and codes, and to read what was agreed.',
          'Totals: sign-ups, active people, runs, kilometres and codes read.',
        ],
      },
      challenges: {
        titre: 'Challenges to support',
        vide: 'No challenge is open at the moment. Write to us about the next one.',
      },
      actuels: {
        titre: 'Current partners',
        vide: 'No brand supports a challenge at the moment.',
        soutient: 'Supports',
        site: '{nom} website',
      },
      demande: {
        titre: 'Write to the team',
        lead: 'Tell us what you have in mind. This request commits you to nothing: a partnership starts with a written agreement.',
        champs: {
          entreprise: 'Company or brand',
          nom: 'Your name',
          courriel: 'Email address',
          message: 'Your idea',
        },
        indiceMessage: 'The city, the period, what you could offer.',
        bouton: 'Send the request',
        politique: 'Read the <lien>privacy policy</lien>.',
        erreurs: {
          entreprise: 'Enter the company name, from {min} to {max} characters.',
          nom: 'Enter your name, from {min} to {max} characters.',
          courriel: 'Enter a complete email address.',
          message: 'Write from {min} to {max} characters.',
          accord: 'Tick this box: without your agreement, the request cannot be kept.',
        },
      },
    },
    challenge: {
      titre: 'With support from',
      mention:
        'Commercial partnership: the brand supports this challenge under a signed agreement. It reads totals, never a name.',
      exemple: 'Sample brand: it does not exist.',
      site: '{nom} website',
      codes: {
        titre: 'Codes for participants',
        lead: 'The brand knows how many codes were read, never by whom.',
        de: 'Offered by {nom}',
        valable: 'Valid from {debut} to {fin}',
        ouvre: 'Opens on {debut}',
        fini: 'Over since {fin}',
        acces: {
          inscrits: 'For everyone who has joined',
          'sortie-comptee': 'From your first run that counts',
        },
        bouton: 'Read my code',
        votreCode: 'Your code',
        copier: 'Copy the code',
        copie: 'Code copied.',
        aCopier: 'The code is selected: copy it.',
        rejoindre: 'Join the challenge to read this code.',
        sortie: 'This code opens with your first run that counts, whatever its distance.',
      },
      lots: {
        titre: 'Prizes',
        lead: 'Each prize is won by draw, once the week has closed.',
        exemple: 'Sample: these prizes do not exist, and there is nothing to win.',
        semaine: 'Week {n}',
        final: 'Final draw',
        quantite: { un: '{n} prize.', plusieurs: '{n} prizes.' },
        valeur: 'Worth {valeur} each.',
        de: 'Offered by {nom}',
        regles: 'Rules of the draw',
      },
      questionLots: {
        avecLots: 'Yes, by draw. The prizes and their rules are on this page.',
        exemple: 'No. The prizes shown are samples: there is nothing to win.',
      },
    },
    espace: {
      metaTitre: 'Partner space',
      titre: 'Partner space',
      lead: 'What was agreed, what is shown, and the totals of your challenges.',
      limites: 'This space shows no name, no address, no route and no health data. A number appears from {n} people.',
      vide: 'No brand is open to your account.',
      videSuite: 'The team opens this access after a signed agreement. <lien>See how to become a partner</lien>',
      accord: 'Agreement signed on {date}',
      exemple: 'Sample',
      aucunPartenariat: 'No challenge is linked to this brand yet.',
      statuts: {
        propose: 'In preparation: nothing is shown yet.',
        approuve: 'Approved: your text is shown on the challenge page.',
        retire: 'Withdrawn: nothing is shown any more.',
      },
      voir: 'See the challenge page',
      texte: 'Text shown',
      aucunTexte: 'Not written yet.',
      convenu: 'What was agreed',
      aucunConvenu: 'Not written yet.',
      chiffres: {
        titre: 'Totals',
        inscrits: 'People who joined',
        actifs: 'With a run that counts',
        sorties: 'Runs that count',
        km: 'Kilometres',
        visites: 'Page visits',
        nonMesurees: 'Not measured',
        moins: 'Fewer than {n}',
        masque: 'Not enough people yet',
        note: 'Runs and kilometres appear from {n} active people.',
      },
      semaines: { legende: 'People who completed each closed week', semaine: 'Week', personnes: 'People' },
      lots: { titre: 'Prizes', vide: 'No prize for this challenge.' },
      codes: {
        titre: 'Codes',
        vide: 'No code for this challenge.',
        lus: 'Codes read',
        utilisations: 'Uses, from your sales',
        note: 'The site does not measure purchases: only your brand knows this number.',
      },
      confirmation: {
        attendue: 'To confirm',
        parMarque: 'Confirmed by your brand on {date}',
        parEquipe: 'Confirmed by the team on {date}, from your written word',
        confirmer: 'Confirm it is available',
        retirer: 'Withdraw the confirmation',
      },
      enregistrer: 'Save',
      carte: {
        titre: 'Partner space',
        texte: 'Your prizes, your codes and the totals of your challenges.',
        lien: 'Open the partner space',
      },
    },
  },
});
