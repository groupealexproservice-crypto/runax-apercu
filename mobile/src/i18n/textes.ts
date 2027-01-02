import type { Langue } from './langue';

export interface TextesMobile {
  marque: string;
  langueNom: string;
  basculerLangue: string;
  connexion: {
    titre: string;
    lead: string;
    courriel: string;
    motDePasse: string;
    envoyer: string;
    enCours: string;
    secondFacteurTitre: string;
    secondFacteurLead: string;
    code: string;
    confirmer: string;
    deconnexion: string;
  };
  nav: {
    aujourdhui: string;
    journal: string;
    calendrier: string;
  };
  aujourdhui: {
    titre: string;
    salut: string;
    salutNom: string;
    seance: string;
    aucuneSeance: string;
    volume: string;
  };
  journal: {
    titre: string;
    vide: string;
    privee: string;
  };
  calendrier: {
    titre: string;
    vide: string;
  };
  etats: {
    chargement: string;
    horsLigne: string;
    contratManquant: string;
    sessionExpiree: string;
    identifiants: string;
    codeRefuse: string;
    tropDessais: string;
    serveur: string;
    apiExistante: string;
    apiMobileAbsente: string;
  };
}

export const textes: Record<Langue, TextesMobile> = {
  fr: {
    marque: 'RUNAX',
    langueNom: 'Français',
    basculerLangue: 'English',
    connexion: {
      titre: 'Se connecter',
      lead: 'Accédez à votre journal, à votre calendrier et à Aujourd’hui. Rien n’est inventé si le serveur ne répond pas.',
      courriel: 'Courriel',
      motDePasse: 'Mot de passe',
      envoyer: 'Se connecter',
      enCours: 'Connexion…',
      secondFacteurTitre: 'Second facteur',
      secondFacteurLead: 'Entrez le code à 6 chiffres de votre application d’authentification, ou un code de secours.',
      code: 'Code d’authentification',
      confirmer: 'Confirmer et se connecter',
      deconnexion: 'Se déconnecter',
    },
    nav: {
      aujourdhui: 'Aujourd’hui',
      journal: 'Journal',
      calendrier: 'Calendrier',
    },
    aujourdhui: {
      titre: 'Aujourd’hui',
      salut: 'Bonjour',
      salutNom: 'Bonjour, {name}',
      seance: 'Séance du jour',
      aucuneSeance: 'Aucune séance n’est datée aujourd’hui dans vos plans enregistrés.',
      volume: 'Volume des 7 derniers jours',
    },
    journal: {
      titre: 'Mon journal',
      vide: 'Aucune sortie pour l’instant. Ajoutez votre première sortie ou importez le résumé d’un fichier de montre.',
      privee: 'Privée',
    },
    calendrier: {
      titre: 'Votre calendrier',
      vide: 'Rien de prévu pour l’instant.',
    },
    etats: {
      chargement: 'Chargement…',
      horsLigne: 'Le serveur RUNAX est injoignable. Aucune donnée n’est affichée hors ligne.',
      contratManquant:
        'L’API mobile (jetons, TOTP, lectures Aujourd’hui / Journal / Calendrier) n’existe pas encore sur le serveur. Aucune donnée fictive n’est montrée.',
      sessionExpiree: 'La session a expiré. Reconnectez-vous.',
      identifiants: 'Courriel ou mot de passe incorrect.',
      codeRefuse: 'Code refusé. Réessayez, ou reconnectez-vous.',
      tropDessais: 'Trop d’essais. Réessayez plus tard.',
      serveur: 'Le serveur n’a pas pu répondre. Réessayez plus tard.',
      apiExistante: 'Le serveur de santé public répond.',
      apiMobileAbsente: 'Les lectures mobiles demandées à GROK-01 ne sont pas encore servies.',
    },
  },
  en: {
    marque: 'RUNAX',
    langueNom: 'English',
    basculerLangue: 'Français',
    connexion: {
      titre: 'Sign in',
      lead: 'Open your journal, calendar and Today. Nothing is invented if the server does not answer.',
      courriel: 'Email',
      motDePasse: 'Password',
      envoyer: 'Sign in',
      enCours: 'Signing in…',
      secondFacteurTitre: 'Second factor',
      secondFacteurLead: 'Enter the 6-digit code from your authenticator app, or a backup code.',
      code: 'Authentication code',
      confirmer: 'Confirm and sign in',
      deconnexion: 'Sign out',
    },
    nav: {
      aujourdhui: 'Today',
      journal: 'Journal',
      calendrier: 'Calendar',
    },
    aujourdhui: {
      titre: 'Today',
      salut: 'Hello',
      salutNom: 'Hello, {name}',
      seance: 'Today’s session',
      aucuneSeance: 'No session is dated today in your saved plans.',
      volume: 'Volume for the last 7 days',
    },
    journal: {
      titre: 'My journal',
      vide: 'No runs yet. Add your first run or import the summary of a watch file.',
      privee: 'Private',
    },
    calendrier: {
      titre: 'Your calendar',
      vide: 'Nothing planned yet.',
    },
    etats: {
      chargement: 'Loading…',
      horsLigne: 'The RUNAX server cannot be reached. No data is shown offline.',
      contratManquant:
        'The mobile API (tokens, TOTP, Today / Journal / Calendar reads) does not exist on the server yet. No made-up data is shown.',
      sessionExpiree: 'The session has expired. Sign in again.',
      identifiants: 'Incorrect email or password.',
      codeRefuse: 'Code refused. Try again, or sign in again.',
      tropDessais: 'Too many attempts. Try again later.',
      serveur: 'The server could not answer. Try again later.',
      apiExistante: 'The public health endpoint answers.',
      apiMobileAbsente: 'The mobile reads requested from GROK-01 are not served yet.',
    },
  },
};

export function remplir(modele: string, valeurs: Record<string, string>): string {
  return modele.replace(/\{([a-zA-Z]+)\}/g, (tout, cle: string) => valeurs[cle] ?? tout);
}

export function textesDe(langue: Langue): TextesMobile {
  return textes[langue];
}

export function clesManquantes(): string[] {
  const manquantes: string[] = [];
  const visiter = (prefixe: string, a: unknown, b: unknown) => {
    if (typeof a === 'string' && typeof b === 'string') {
      if (a.trim() === '' || b.trim() === '') manquantes.push(prefixe);
      return;
    }
    if (a && b && typeof a === 'object' && typeof b === 'object') {
      const cles = new Set([...Object.keys(a), ...Object.keys(b)]);
      for (const cle of cles) {
        visiter(
          prefixe ? `${prefixe}.${cle}` : cle,
          (a as Record<string, unknown>)[cle],
          (b as Record<string, unknown>)[cle],
        );
      }
    } else {
      manquantes.push(prefixe);
    }
  };
  visiter('', textes.fr, textes.en);
  return manquantes;
}
