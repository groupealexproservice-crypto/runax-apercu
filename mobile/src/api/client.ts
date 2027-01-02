import {
  ROUTES_MOBILE,
  estJetonsSession,
  estReponseConnexion,
  type EntreeCalendrierMobile,
  type JetonsSession,
  type ReponseConnexion,
  type SortieJournalMobile,
  type TableauAujourdhuiMobile,
} from './contrat';
import { jetonExpire, type CoffreJetons } from '../auth/coffre';

export type CauseEchec =
  'hors-ligne' | 'contrat-manquant' | 'session' | 'identifiants' | 'code' | 'limite' | 'serveur' | 'reponse';

export class ErreurApi extends Error {
  readonly causeEchec: CauseEchec;
  readonly statut: number | null;

  constructor(causeEchec: CauseEchec, statut: number | null, message: string) {
    super(message);
    this.causeEchec = causeEchec;
    this.statut = statut;
  }
}

export interface OptionsClient {
  baseUrl: string;
  coffre: CoffreJetons;
  fetchFn?: typeof fetch;
  maintenant?: () => Date;
}

async function lireJson(reponse: Response): Promise<unknown> {
  const texte = await reponse.text();
  if (texte.trim() === '') return null;
  try {
    return JSON.parse(texte) as unknown;
  } catch {
    throw new ErreurApi('reponse', reponse.status, 'reponse-illisible');
  }
}

function classerStatut(statut: number, mobile: boolean): CauseEchec {
  if (statut === 404 && mobile) return 'contrat-manquant';
  if (statut === 401) return 'session';
  if (statut === 403) return 'identifiants';
  if (statut === 429) return 'limite';
  if (statut >= 500) return 'serveur';
  return 'reponse';
}

export function creerClient(options: OptionsClient) {
  const fetchFn = options.fetchFn ?? fetch;
  const maintenant = options.maintenant ?? (() => new Date());

  async function appel(chemin: string, init: RequestInit, mobile: boolean): Promise<unknown> {
    let reponse: Response;
    try {
      reponse = await fetchFn(`${options.baseUrl}${chemin}`, {
        ...init,
        headers: {
          Accept: 'application/json',
          ...(init.body ? { 'Content-Type': 'application/json' } : {}),
          ...(init.headers ?? {}),
        },
      });
    } catch {
      throw new ErreurApi('hors-ligne', null, 'hors-ligne');
    }
    if (reponse.status === 404 && mobile) {
      throw new ErreurApi('contrat-manquant', 404, 'contrat-manquant');
    }
    const corps = await lireJson(reponse);
    if (!reponse.ok) {
      throw new ErreurApi(classerStatut(reponse.status, mobile), reponse.status, 'echec');
    }
    return corps;
  }

  async function jetonValide(): Promise<string> {
    const actuels = await options.coffre.lire();
    if (!actuels) throw new ErreurApi('session', 401, 'session');
    if (!jetonExpire(actuels, maintenant())) return actuels.jetonAcces;
    const rafraichi = await appel(
      ROUTES_MOBILE.rafraichir,
      { method: 'POST', body: JSON.stringify({ jetonRafraichissement: actuels.jetonRafraichissement }) },
      true,
    );
    if (!estJetonsSession(rafraichi)) throw new ErreurApi('reponse', 200, 'jetons');
    await options.coffre.ecrire(rafraichi);
    return rafraichi.jetonAcces;
  }

  async function lectureAuth<T>(chemin: string, garde: (valeur: unknown) => valeur is T): Promise<T> {
    const jeton = await jetonValide();
    const corps = await appel(chemin, { method: 'GET', headers: { Authorization: `Bearer ${jeton}` } }, true);
    if (!garde(corps)) throw new ErreurApi('reponse', 200, 'forme');
    return corps;
  }

  return {
    async sonderSante(): Promise<{ etat: string }> {
      const corps = await appel(ROUTES_MOBILE.santePublique, { method: 'GET' }, false);
      if (!corps || typeof corps !== 'object' || typeof (corps as { etat?: unknown }).etat !== 'string') {
        throw new ErreurApi('reponse', 200, 'sante');
      }
      return { etat: (corps as { etat: string }).etat };
    },

    async sonderContratMobile(): Promise<'present' | 'absent'> {
      try {
        await appel(ROUTES_MOBILE.aujourdhui, { method: 'GET' }, true);
        return 'present';
      } catch (erreur) {
        if (erreur instanceof ErreurApi && erreur.causeEchec === 'contrat-manquant') return 'absent';
        if (erreur instanceof ErreurApi && erreur.causeEchec === 'session') return 'present';
        throw erreur;
      }
    },

    async connecter(courriel: string, motDePasse: string): Promise<ReponseConnexion> {
      const corps = await appel(
        ROUTES_MOBILE.connexion,
        { method: 'POST', body: JSON.stringify({ courriel, motDePasse }) },
        true,
      );
      if (!estReponseConnexion(corps)) throw new ErreurApi('reponse', 200, 'connexion');
      if (corps.etape === 'session') await options.coffre.ecrire(corps);
      return corps;
    },

    async confirmerSecondFacteur(defi: string, code: string): Promise<JetonsSession> {
      const corps = await appel(
        ROUTES_MOBILE.secondFacteur,
        { method: 'POST', body: JSON.stringify({ defi, code }) },
        true,
      );
      if (!estJetonsSession(corps)) throw new ErreurApi('code', 200, 'code');
      await options.coffre.ecrire(corps);
      return corps;
    },

    async deconnecter(): Promise<void> {
      const actuels = await options.coffre.lire();
      try {
        if (actuels) {
          await appel(
            ROUTES_MOBILE.deconnexion,
            {
              method: 'POST',
              headers: { Authorization: `Bearer ${actuels.jetonAcces}` },
              body: JSON.stringify({ jetonRafraichissement: actuels.jetonRafraichissement }),
            },
            true,
          );
        }
      } catch (erreur) {
        if (!(
          erreur instanceof ErreurApi &&
          (erreur.causeEchec === 'contrat-manquant' || erreur.causeEchec === 'session')
        )) {
          await options.coffre.effacer();
          throw erreur;
        }
      }
      await options.coffre.effacer();
    },

    lireAujourdhui(): Promise<TableauAujourdhuiMobile> {
      return lectureAuth(ROUTES_MOBILE.aujourdhui, estTableauAujourdhui);
    },

    lireJournal(): Promise<{ sorties: SortieJournalMobile[] }> {
      return lectureAuth(ROUTES_MOBILE.journal, estJournal);
    },

    lireCalendrier(): Promise<{ entrees: EntreeCalendrierMobile[] }> {
      return lectureAuth(ROUTES_MOBILE.calendrier, estCalendrier);
    },
  };
}

export type ClientMobile = ReturnType<typeof creerClient>;

function estTableauAujourdhui(valeur: unknown): valeur is TableauAujourdhuiMobile {
  if (!valeur || typeof valeur !== 'object') return false;
  const o = valeur as Record<string, unknown>;
  return (o.prenom === null || typeof o.prenom === 'string') && typeof o.date === 'string';
}

function estJournal(valeur: unknown): valeur is { sorties: SortieJournalMobile[] } {
  if (!valeur || typeof valeur !== 'object') return false;
  return Array.isArray((valeur as { sorties?: unknown }).sorties);
}

function estCalendrier(valeur: unknown): valeur is { entrees: EntreeCalendrierMobile[] } {
  if (!valeur || typeof valeur !== 'object') return false;
  return Array.isArray((valeur as { entrees?: unknown }).entrees);
}
