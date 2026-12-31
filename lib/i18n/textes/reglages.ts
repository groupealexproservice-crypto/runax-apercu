/**
 * Textes de Mon espace, deuxième partie : profil, connexions et sécurité du compte, par langue. Même type dans les deux
 * langues : un texte oublié ne compile pas, et tests/unit/langues.test.ts vérifie qu'aucun n'est vide, que les marques
 * « {nom} » et les balises (« <fort> ») sont les mêmes. Les libellés communs aux pages des comptes (pseudo public,
 * nouveau mot de passe et sa confirmation) viennent de messages/*.json (« account.fields »), comme les réponses des
 * actions. Les noms de marque des fournisseurs (Strava, Garmin Connect…) ne se traduisent pas : ils restent dans
 * lib/connexions/fournisseurs.ts. Traduction à relire (docs/a-confirmer.md, point 7).
 */
import type { EtatConnexion, TexteFournisseur } from '@/lib/connexions/fournisseurs';
import type { Formes } from '@/lib/i18n/remplir';
import { textesParLangue } from '@/lib/i18n/typographie';

interface TextesReglages {
  profil: {
    metaTitre: string;
    titre: string;
    lead: string;
    lireDecision: string;
    pagePublique: string;
    voirPage: string;
    bloques: string;
    aucunBloque: string;
    debloquer: string;
  };
  formulaireProfil: {
    prenom: string;
    prenomIndice: string;
    pseudoIndice: string;
    presentation: string;
    presentationIndice: string;
    public: string;
    enCours: string;
    bouton: string;
  };
  connexions: {
    metaTitre: string;
    titre: string;
    lead: string;
    /** Nom de l'import de fichiers ; les autres fournisseurs gardent leur nom de marque. */
    fichier: string;
    etats: Record<EtatConnexion, string>;
    descriptions: Record<TexteFournisseur, string>;
    importer: string;
    note: string;
    /** Connecteur d'essai (docs/connecteurs.md) : montré seulement là où il est ouvert, ou s'il a déjà servi. */
    essai: {
      titre: string;
      description: string;
      etats: Record<'absente' | 'active' | 'retiree', string>;
      compte: string;
      depuis: string;
      dernier: string;
      jamais: string;
      sorties: string;
      enAttente: Formes;
      enEchec: Formes;
      retireePar: Record<'personne' | 'source', string>;
      restent: Formes;
      connecter: string;
      reconnecter: string;
      retirer: string;
      retirerTexte: string;
      avecSorties: Formes;
      supprimer: Formes;
      supprimerTexte: string;
    };
  };
  securite: {
    metaTitre: string;
    titre: string;
    lead: string;
    fil: string;
    adresse: string;
    confirmee: string;
    /** Balise « <fort> » : début en gras. */
    aConfirmer: string;
    /** Balises « <fort> » et « <adresse> » : l'adresse demandée s'affiche à la place de la seconde. */
    enAttente: string;
    changer: string;
    langue: string;
    motDePasse: string;
    secondFacteur: string;
  };
  renvoi: { bouton: string; enCours: string };
  annulation: { bouton: string; enCours: string };
  changementAdresse: {
    nouvelle: string;
    actuel: string;
    enCours: string;
    bouton: string;
    note: string;
  };
  langueCourriels: {
    label: string;
    francais: string;
    anglais: string;
    indice: string;
    /** Suite de l'indice tant que le site n'est servi qu'en français (RUNAX_LANGUES). */
    pagesEnFrancais: string;
    /** Suite de l'indice quand les pages sont aussi servies en anglais. */
    pagesTraduites: string;
    enCours: string;
    bouton: string;
  };
  motDePasse: {
    actuel: string;
    indice: string;
    enCours: string;
    bouton: string;
    note: string;
  };
}

const fr: TextesReglages = {
  profil: {
    metaTitre: 'Mon profil',
    titre: 'Mon profil',
    lead: 'Votre profil n’est visible que si vous l’ouvrez aux membres connectés. Il est fermé par défaut.',
    lireDecision: 'Lire la décision et la contester',
    pagePublique: 'Votre page publique :',
    voirPage: 'voir comment les autres membres la voient',
    bloques: 'Membres bloqués',
    aucunBloque: 'Aucun membre bloqué.',
    debloquer: 'Débloquer',
  },
  formulaireProfil: {
    prenom: 'Prénom',
    prenomIndice: 'Facultatif. S’il est vide, l’écran Aujourd’hui affiche seulement « Bonjour ».',
    pseudoIndice: 'De 3 à 24 caractères : lettres, chiffres, tirets ou tirets bas.',
    presentation: 'Présentation',
    presentationIndice: '{max} caractères au maximum. Visible seulement si votre profil est public.',
    public: 'Rendre mon profil visible aux membres connectés',
    enCours: 'Enregistrement…',
    bouton: 'Enregistrer le profil',
  },
  connexions: {
    metaTitre: 'Connexions',
    titre: 'Connexions',
    lead: 'Aucune montre ni aucune application n’est connectée automatiquement pour le moment. L’import de fichiers fonctionne.',
    fichier: 'Fichier FIT, GPX ou TCX',
    etats: { disponible: 'Disponible', non_connecte: 'Non connecté : accès partenaire requis', non_prevu: 'Non prévu' },
    descriptions: {
      fichier:
        'Importez le résumé d’une sortie exportée depuis votre montre ou votre téléphone. Le fichier est lu dans votre navigateur. Si vous enregistrez la sortie, seuls la date, l’heure de départ, les chiffres, le titre et, avec les positions, un dessin du tracé sans coordonnées sont gardés.',
      strava:
        'Aucune connexion n’est ouverte. Les données Strava ne seront jamais partagées avec d’autres membres ni utilisées par l’intelligence artificielle.',
      partenaire:
        'Aucune connexion n’est ouverte. L’accès dépend de l’approbation du fournisseur ; aucune donnée n’est lue d’ici là.',
      applicationNative:
        'Aucune connexion n’est ouverte. Ces données ne se lisent que depuis une application native, qui n’existe pas : un site web n’y a pas accès.',
    },
    importer: 'Importer un fichier',
    note: 'Un fournisseur n’est connecté qu’après son approbation. Aucune clé ni identifiant d’application n’est demandé ni enregistré tant que la connexion n’est pas ouverte. Le connecteur d’essai, lorsqu’il est ouvert, n’est pas une montre : il ne reçoit que des sorties fictives.',
    essai: {
      titre: 'Connecteur d’essai',
      description:
        'Il sert à vérifier la réception des sorties avant d’ouvrir un vrai service. Il n’envoie que des données fictives.',
      etats: { absente: 'Non connecté', active: 'Connecté', retiree: 'Accès retiré' },
      compte: 'Compte d’essai',
      depuis: 'Connecté le',
      dernier: 'Dernier message',
      jamais: 'Aucun',
      sorties: 'Sorties reçues',
      enAttente: {
        un: '1 message n’a pas encore pu être traité. Un nouvel essai aura lieu de lui-même.',
        plusieurs: '{n} messages n’ont pas encore pu être traités. Un nouvel essai aura lieu de lui-même.',
      },
      enEchec: {
        un: '1 message reste en échec après plusieurs essais. L’équipe peut le relancer.',
        plusieurs: '{n} messages restent en échec après plusieurs essais. L’équipe peut les relancer.',
      },
      retireePar: {
        personne: 'Vous avez retiré l’accès le {date}. Plus aucune sortie n’est reçue.',
        source: 'Le service a retiré l’accès le {date}. Plus aucune sortie n’est reçue.',
      },
      restent: {
        un: 'La sortie déjà reçue reste dans votre journal.',
        plusieurs: 'Les {n} sorties déjà reçues restent dans votre journal.',
      },
      connecter: 'Connecter',
      reconnecter: 'Connecter de nouveau',
      retirer: 'Retirer l’accès',
      retirerTexte: 'Le service ne pourra plus rien envoyer, et ce qui attend encore sera effacé.',
      avecSorties: {
        un: 'Supprimer aussi de mon journal la sortie reçue de ce service',
        plusieurs: 'Supprimer aussi de mon journal les {n} sorties reçues de ce service',
      },
      supprimer: { un: 'Supprimer la sortie reçue', plusieurs: 'Supprimer les {n} sorties reçues' },
      supprimerTexte:
        'Vos notes et les réactions partent avec. Si vous vous connectez de nouveau, le service pourra renvoyer ses sorties.',
    },
  },
  securite: {
    metaTitre: 'Sécurité du compte',
    titre: 'Sécurité du compte',
    lead: 'Adresse courriel, langue des courriels, mot de passe et second facteur.',
    fil: 'Sécurité',
    adresse: 'Adresse courriel',
    confirmee: 'Adresse confirmée le {date}.',
    aConfirmer:
      '<fort>Adresse à confirmer.</fort> Ouvrez le lien reçu à l’inscription. Sans adresse confirmée, vous ne pouvez ni partager vos sorties ni commenter dans la communauté.',
    enAttente:
      '<fort>Changement d’adresse en attente.</fort> Le {date}, vous avez demandé à utiliser <adresse>{adresse}</adresse>. Ouvrez le lien envoyé à cette adresse pour confirmer ; d’ici là, votre compte garde l’adresse ci-dessus.',
    changer: 'Changer d’adresse',
    langue: 'Langue des courriels',
    motDePasse: 'Mot de passe',
    secondFacteur: 'Second facteur',
  },
  renvoi: { bouton: 'Recevoir un nouveau lien', enCours: 'Demande…' },
  annulation: { bouton: 'Annuler cette demande', enCours: 'Annulation…' },
  changementAdresse: {
    nouvelle: 'Nouvelle adresse courriel',
    actuel: 'Mot de passe actuel',
    enCours: 'Envoi du lien…',
    bouton: 'Recevoir un lien à cette adresse',
    note: 'Votre adresse actuelle reste celle du compte jusqu’à ce que vous ouvriez le lien reçu à la nouvelle adresse. Un avis part ensuite vers l’ancienne, avec un lien valable {jours} jours qui permet de la rétablir si ce changement n’était pas le vôtre.',
  },
  langueCourriels: {
    label: 'Langue des courriels du compte',
    francais: 'Français',
    anglais: 'English (anglais)',
    indice: 'Confirmation d’adresse, lien de réinitialisation et avis de changement du mot de passe.',
    pagesEnFrancais: 'Les pages du site restent en français pour l’instant.',
    pagesTraduites: 'La langue des pages se choisit à part, en haut de la page.',
    enCours: 'Enregistrement…',
    bouton: 'Enregistrer la langue',
  },
  motDePasse: {
    actuel: 'Mot de passe actuel',
    indice: '{min} caractères minimum.',
    enCours: 'Modification…',
    bouton: 'Changer le mot de passe',
    note: 'Vos autres appareils seront déconnectés. Cet appareil reste connecté.',
  },
};

const en: TextesReglages = {
  profil: {
    metaTitre: 'My profile',
    titre: 'My profile',
    lead: 'Your profile is visible only if you open it to signed-in members. It is closed by default.',
    lireDecision: 'Read the decision and appeal it',
    pagePublique: 'Your public page:',
    voirPage: 'see how other members see it',
    bloques: 'Blocked members',
    aucunBloque: 'No blocked members.',
    debloquer: 'Unblock',
  },
  formulaireProfil: {
    prenom: 'First name',
    prenomIndice: 'Optional. If it is empty, the Today screen only shows “Hello”.',
    pseudoIndice: '3 to 24 characters: letters, digits, hyphens or underscores.',
    presentation: 'Bio',
    presentationIndice: 'Up to {max} characters. Visible only if your profile is public.',
    public: 'Make my profile visible to signed-in members',
    enCours: 'Saving…',
    bouton: 'Save the profile',
  },
  connexions: {
    metaTitre: 'Connections',
    titre: 'Connections',
    lead: 'No watch or app is connected automatically for now. File import works.',
    fichier: 'FIT, GPX or TCX file',
    etats: {
      disponible: 'Available',
      non_connecte: 'Not connected: partner access required',
      non_prevu: 'Not planned',
    },
    descriptions: {
      fichier:
        'Import the summary of a run exported from your watch or phone. The file is read in your browser. If you save the run, only the date, the start time, the numbers, the title and, with the positions, a drawing of the route without coordinates are kept.',
      strava:
        'No connection is open. Strava data will never be shared with other members or used by artificial intelligence.',
      partenaire: 'No connection is open. Access depends on approval by the provider; no data is read until then.',
      applicationNative:
        'No connection is open. This data can only be read from a native app, which does not exist: a website has no access to it.',
    },
    importer: 'Import a file',
    note: 'A provider is connected only after it has given its approval. No key or app identifier is requested or stored until the connection is open. The test connector, when it is open, is not a watch: it only receives made-up runs.',
    essai: {
      titre: 'Test connector',
      description: 'It checks that runs are received properly before a real service opens. It only sends made-up data.',
      etats: { absente: 'Not connected', active: 'Connected', retiree: 'Access removed' },
      compte: 'Test account',
      depuis: 'Connected on',
      dernier: 'Last message',
      jamais: 'None',
      sorties: 'Runs received',
      enAttente: {
        un: '1 message could not be processed yet. It will be tried again automatically.',
        plusieurs: '{n} messages could not be processed yet. They will be tried again automatically.',
      },
      enEchec: {
        un: '1 message still fails after several attempts. The team can try it again.',
        plusieurs: '{n} messages still fail after several attempts. The team can try them again.',
      },
      retireePar: {
        personne: 'You removed access on {date}. No more runs are received.',
        source: 'The service removed access on {date}. No more runs are received.',
      },
      restent: {
        un: 'The run already received stays in your journal.',
        plusieurs: 'The {n} runs already received stay in your journal.',
      },
      connecter: 'Connect',
      reconnecter: 'Connect again',
      retirer: 'Remove access',
      retirerTexte:
        'The service will not be able to send anything any more, and whatever is still waiting will be erased.',
      avecSorties: {
        un: 'Also delete from my journal the run received from this service',
        plusieurs: 'Also delete from my journal the {n} runs received from this service',
      },
      supprimer: { un: 'Delete the run received', plusieurs: 'Delete the {n} runs received' },
      supprimerTexte:
        'Your notes and the reactions go with them. If you connect again, the service will be able to send its runs again.',
    },
  },
  securite: {
    metaTitre: 'Account security',
    titre: 'Account security',
    lead: 'Email address, email language, password and two-factor authentication.',
    fil: 'Security',
    adresse: 'Email address',
    confirmee: 'Address confirmed on {date}.',
    aConfirmer:
      '<fort>Address not confirmed yet.</fort> Open the link you received when you signed up. Without a confirmed address, you cannot share your runs or comment in the community.',
    enAttente:
      '<fort>Address change pending.</fort> On {date}, you asked to use <adresse>{adresse}</adresse>. Open the link sent to that address to confirm; until then, your account keeps the address above.',
    changer: 'Change your address',
    langue: 'Email language',
    motDePasse: 'Password',
    secondFacteur: 'Two-factor authentication',
  },
  renvoi: { bouton: 'Get a new link', enCours: 'Requesting…' },
  annulation: { bouton: 'Cancel this request', enCours: 'Cancelling…' },
  changementAdresse: {
    nouvelle: 'New email address',
    actuel: 'Current password',
    enCours: 'Sending the link…',
    bouton: 'Get a link at this address',
    note: 'Your current address remains the account address until you open the link received at the new address. A notice is then sent to the previous one, with a link valid for {jours} days that lets you restore it if you did not make this change.',
  },
  langueCourriels: {
    label: 'Language of account emails',
    francais: 'Français (French)',
    anglais: 'English',
    indice: 'Address confirmation, password reset link and password change notice.',
    pagesEnFrancais: 'The pages of the site remain in French for now.',
    pagesTraduites: 'The language of the pages is chosen separately, at the top of the page.',
    enCours: 'Saving…',
    bouton: 'Save the language',
  },
  motDePasse: {
    actuel: 'Current password',
    indice: 'At least {min} characters.',
    enCours: 'Changing…',
    bouton: 'Change the password',
    note: 'Your other devices will be signed out. This device stays signed in.',
  },
};

export const textesReglages = textesParLangue<TextesReglages>({ fr, en });
