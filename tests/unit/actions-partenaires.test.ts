import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import type { Locale } from '@/lib/i18n/locales';

/**
 * Formulaires des partenaires : la demande publique, le code d'une personne inscrite, les gestes d'une marque, ceux de
 * l'équipe et ses tirages. Où ils mènent, ce qu'ils répondent, dans quelle langue, et sous quel champ un refus se lit. Le
 * compte, la limite et le serveur sont simulés ; ses règles sont dans tests/partages/partenaires-serveur.ts et
 * concours-serveur.ts.
 */
const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  usager: null as { id: string; estAdmin: boolean } | null,
  /** Limites atteintes : le début de leur clé. */
  bloquees: [] as string[],
  limites: [] as string[],
  erreur: null as Error | null,
  appels: [] as [string, ...unknown[]][],
  rafraichis: [] as string[],
  remplacant: null as number | null,
  verification: { etat: 'identique', candidats: 12 },
}));

class Redirection extends Error {}

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: (chemin: string) => void etat.rafraichis.push(chemin) }));
vi.mock('next/navigation', () => ({
  redirect: (adresse: string) => {
    throw new Redirection(adresse);
  },
}));
vi.mock('@/lib/i18n/serveur', async () => {
  const { cibleDuLien } = await import('@/lib/i18n/pages');
  return {
    langueDeLaRequete: async () => etat.langue,
    adresseDansLaLangue: async (href: string) => cibleDuLien(etat.langue, href).href,
  };
});
vi.mock('@/lib/serveur/vue', () => ({
  usagerCourant: async () => etat.usager,
  vueDe: (usager: { id: string; estAdmin: boolean }) => ({ usagerId: usager.id, estAdmin: usager.estAdmin }),
}));
vi.mock('@/lib/serveur/requete', () => ({ adresseClient: async () => '192.0.2.7' }));
vi.mock('@/lib/serveur/limitation', () => ({
  autoriser: async (cle: string) => {
    etat.limites.push(cle);
    return !etat.bloquees.some((debut) => cle.startsWith(debut));
  },
}));

const simuler = vi.hoisted(
  () =>
    (nom: string, valeur: () => unknown = () => undefined) =>
      Object.fromEntries([
        [
          nom,
          async (...parametres: unknown[]) => {
            etat.appels.push([nom, ...parametres]);
            if (etat.erreur) throw etat.erreur;
            return valeur();
          },
        ],
      ]),
);
vi.mock('@/lib/serveur/partenaires', () => ({
  ...simuler('creerMarque', () => 'm1'),
  ...simuler('modifierMarque'),
  ...simuler('signerAccord'),
  ...simuler('terminerAccord'),
  ...simuler('ouvrirAcces'),
  ...simuler('fermerAcces'),
  ...simuler('proposerPartenariat', () => 'p1'),
  ...simuler('modifierPartenariat'),
  ...simuler('approuverPartenariat'),
  ...simuler('retirerPartenariat'),
  ...simuler('enregistrerLot', () => 'l1'),
  ...simuler('supprimerLot'),
  ...simuler('enregistrerAvantage', () => 'a1'),
  ...simuler('supprimerAvantage'),
  ...simuler('confirmer'),
  ...simuler('noterUtilisations'),
  ...simuler('lireCode', () => 'ESSAI-10'),
  ...simuler('envoyerDemande', () => 'd1'),
  ...simuler('traiterDemande'),
  ...simuler('supprimerDemande'),
}));
vi.mock('@/lib/serveur/concours', () => ({
  codesDesTerritoires: () => ['CA-QC', 'CA', 'FR'],
  ...simuler('reglerConcours'),
  ...simuler('noterValidation'),
  ...simuler('retirerValidation'),
  ...simuler('ouvrirConcours'),
  ...simuler('simulerTirage', () => 't1'),
  ...simuler('tirerAuSort', () => 't1'),
  ...simuler('verifierTirage', () => etat.verification),
  ...simuler('suivreGagnant', () => ({ remplacant: etat.remplacant })),
}));

const publiques = await import('@/lib/actions/partenaires');
const equipe = await import('@/lib/actions/partenaires-equipe');
const concours = await import('@/lib/actions/concours-equipe');
const { ErreurMetier } = await import('@/lib/serveur/erreurs');

type Action = (etat: EtatForm, formData: FormData) => Promise<EtatForm>;

function formulaire(champs: Record<string, string>): FormData {
  const donnees = new FormData();
  for (const [nom, valeur] of Object.entries(champs)) donnees.set(nom, valeur);
  return donnees;
}

/** Réponse d'une action, ses espaces insécables remplacés par des espaces ordinaires pour la comparer. */
async function reponse(action: Action, champs: Record<string, string>): Promise<EtatForm> {
  const recue = await action({}, formulaire(champs));
  return JSON.parse(JSON.stringify(recue).replaceAll('\u00a0', ' ')) as EtatForm;
}

/** Adresse où l'action envoie la personne ; null si elle reste sur la page. */
async function destination(action: Action, champs: Record<string, string>): Promise<string | null> {
  try {
    await action({}, formulaire(champs));
    return null;
  } catch (erreur) {
    if (erreur instanceof Redirection) return erreur.message;
    throw erreur;
  }
}

const ANA = { id: 'ana', estAdmin: false };
const EQUIPE = { id: 'equipe', estAdmin: true };
const VUE_EQUIPE = { usagerId: 'equipe', estAdmin: true };

beforeEach(() => {
  etat.langue = 'fr';
  etat.usager = ANA;
  etat.bloquees = [];
  etat.limites = [];
  etat.erreur = null;
  etat.appels = [];
  etat.rafraichis = [];
  etat.remplacant = null;
  etat.verification = { etat: 'identique', candidats: 12 };
});

describe('demande de partenariat, par le formulaire public', () => {
  const DEMANDE = {
    entreprise: 'Entreprise d’essai',
    nom: 'Personne d’essai',
    courriel: 'contact@example.test',
    message: 'Nous aimerions soutenir un challenge.',
    accord: 'on',
  };

  it('sans compte, elle se garde avec l’accord coché et la langue lue ; le formulaire revient vide', async () => {
    etat.usager = null;
    etat.langue = 'en';
    expect(await reponse(publiques.demanderPartenariat, DEMANDE)).toEqual({
      reussi: true,
      message: 'Your request has been saved. The team will read it and reply to the address you gave.',
    });
    expect(etat.appels).toEqual([['envoyerDemande', { ...DEMANDE, accord: true }, 'en']]);
  });

  it('chaque champ refusé le dit dans la langue de la page, et ce qui est écrit reste', async () => {
    const vide = { entreprise: '', nom: 'A', courriel: 'contact', message: 'Court' };
    const fr = await reponse(publiques.demanderPartenariat, vide);
    expect(fr.erreurs).toEqual({
      entreprise: 'Écrivez le nom de l’entreprise, de 2 à 120 caractères.',
      nom: 'Écrivez votre nom, de 2 à 80 caractères.',
      courriel: 'Écrivez une adresse courriel complète.',
      message: 'Écrivez de 10 à 2 000 caractères.',
      accord: 'Cochez cette case : sans votre accord, la demande ne peut pas être gardée.',
    });
    expect(fr.valeurs).toEqual({ ...vide, accord: '' });
    etat.langue = 'en';
    const en = await reponse(publiques.demanderPartenariat, { ...DEMANDE, message: '' });
    expect(en).toMatchObject({
      message: 'Correct the fields shown.',
      erreurs: { message: 'Write from 10 to 2,000 characters.' },
      valeurs: { accord: 'on' },
    });
    expect(etat.appels).toEqual([]);
    // Une demande à corriger n'use pas la limite.
    expect(etat.limites).toEqual([]);
  });

  it('au-delà de la limite de la connexion ou du site, rien n’est gardé et le texte reste', async () => {
    for (const debut of ['partenariat-ip:192.0.2.7', 'partenariat-site']) {
      etat.bloquees = [debut];
      const refusee = await reponse(publiques.demanderPartenariat, DEMANDE);
      expect(refusee, debut).toMatchObject({
        message: 'Trop de demandes sont parties de cette connexion. Réessayez dans une heure.',
        valeurs: DEMANDE,
      });
    }
    expect(etat.appels).toEqual([]);
  });
});

describe('code d’une personne inscrite', () => {
  const lire = { avantageId: 'a1', slug: 'hiver' };

  it('le code se demande par un geste ; la page le montre ensuite', async () => {
    expect(await reponse(publiques.lireMonCode, lire)).toEqual({ reussi: true, message: 'Voici votre code.' });
    expect(etat.appels).toEqual([['lireCode', 'ana', 'a1']]);
    expect(etat.rafraichis).toContain('/challenges/hiver');
  });

  it('un refus se lit dans la langue de la page ; sans compte, la connexion ramène au challenge', async () => {
    etat.langue = 'en';
    etat.erreur = ErreurMetier.traduite('partners.codeNeedsRun');
    const refusee = await reponse(publiques.lireMonCode, lire);
    expect(refusee.reussi).toBeUndefined();
    expect(refusee.message).toContain('run');
    etat.erreur = null;
    etat.usager = null;
    expect(await destination(publiques.lireMonCode, lire)).toBe('/en/compte/connexion?suite=%2Fchallenges%2Fhiver');
    // Une adresse forgée ne mène nulle part.
    etat.langue = 'fr';
    expect(await destination(publiques.lireMonCode, { ...lire, slug: '//ailleurs.test' })).toBe(
      '/compte/connexion?suite=%2Fchallenges',
    );
  });

  it('trop de gestes en une heure : un refus, et aucun code donné', async () => {
    etat.bloquees = ['partenaire-geste:ana'];
    expect(await reponse(publiques.lireMonCode, lire)).toEqual({
      message: 'Trop de changements en peu de temps. Réessayez dans une heure.',
    });
    expect(etat.appels).toEqual([]);
  });
});

describe('gestes d’une marque dans son espace', () => {
  const vue = { usagerId: 'ana', estAdmin: false };

  it('elle confirme un lot ou un code, et peut revenir dessus', async () => {
    const lot = { type: 'lot', id: 'l1' };
    expect(await reponse(publiques.confirmerDisponibilite, { ...lot, geste: 'confirmer' })).toEqual({
      reussi: true,
      message: 'C’est confirmé : l’équipe le voit.',
    });
    expect(await reponse(publiques.confirmerDisponibilite, { type: 'avantage', id: 'a1', geste: 'retirer' })).toEqual({
      reussi: true,
      message: 'La confirmation est retirée.',
    });
    expect(etat.appels).toEqual([
      ['confirmer', vue, { type: 'lot', id: 'l1', confirme: true }],
      ['confirmer', vue, { type: 'avantage', id: 'a1', confirme: false }],
    ]);
    expect(etat.rafraichis).toContain('/mon-espace/partenaire');
  });

  it('un nombre d’utilisations illisible se lit sous son champ', async () => {
    expect(await reponse(publiques.enregistrerUtilisations, { avantageId: 'a1', utilisations: '12' })).toEqual({
      reussi: true,
      message: 'Nombre enregistré.',
      valeurs: { utilisations: '12' },
    });
    expect(etat.appels).toEqual([['noterUtilisations', vue, 'a1', '12']]);
    etat.erreur = ErreurMetier.traduite('partners.usesInvalid');
    expect(await reponse(publiques.enregistrerUtilisations, { avantageId: 'a1', utilisations: '-3' })).toEqual({
      message: 'Corrigez les champs indiqués.',
      erreurs: { utilisations: 'Écrivez un nombre entier, de 0 à 1 000 000.' },
      valeurs: { utilisations: '-3' },
    });
  });

  it('sans compte, la connexion ; trop de gestes, un refus', async () => {
    etat.bloquees = ['partenaire-geste:ana'];
    for (const action of [publiques.confirmerDisponibilite, publiques.enregistrerUtilisations]) {
      expect(await reponse(action, { type: 'lot', id: 'l1', geste: 'confirmer' })).toEqual({
        message: 'Trop de changements en peu de temps. Réessayez dans une heure.',
      });
    }
    etat.usager = null;
    for (const action of [publiques.confirmerDisponibilite, publiques.enregistrerUtilisations]) {
      expect(await destination(action, {})).toBe('/compte/connexion?suite=%2Fmon-espace%2Fpartenaire');
    }
    expect(etat.appels).toEqual([]);
  });
});

const MARQUE = {
  nom: 'Marque d’essai',
  site: 'https://marque.example.test/',
  presentationFr: 'Présentation.',
  presentationEn: 'Presentation.',
};
const LOT = {
  titreFr: 'Sac d’essai',
  titreEn: 'Trial bag',
  detailsFr: '',
  detailsEn: '',
  quantite: '2',
  valeur: '49,99',
  semaine: '1',
};
const CODE = {
  titreFr: 'Dix pour cent',
  titreEn: 'Ten per cent',
  conditionsFr: 'Une fois.',
  conditionsEn: 'Once.',
  code: 'ESSAI-10',
  debut: '2026-12-08',
  fin: '2026-12-31',
  acces: 'inscrits',
};

describe('équipe : une marque et ce qu’elle soutient', () => {
  beforeEach(() => {
    etat.usager = EQUIPE;
  });

  it('hors de l’équipe, aucun geste ne passe', async () => {
    etat.usager = ANA;
    const actions = [...Object.values(equipe), ...Object.values(concours)] as Action[];
    expect(actions).toHaveLength(11);
    for (const action of actions) {
      expect((await reponse(action, {})).message).toContain('réservée à l’équipe');
    }
    expect(etat.appels).toEqual([]);
  });

  it('une marque se crée, avec ou sans l’étiquette d’exemple, puis se corrige', async () => {
    expect(await destination(equipe.enregistrerMarque, MARQUE)).toBe('/administration/partenaires/m1?avis=creee');
    await destination(equipe.enregistrerMarque, { ...MARQUE, demonstration: 'on' });
    expect(await reponse(equipe.enregistrerMarque, { ...MARQUE, marqueId: 'm1' })).toEqual({
      reussi: true,
      message: 'Fiche enregistrée.',
      valeurs: { ...MARQUE, demonstration: '' },
    });
    expect(etat.appels).toEqual([
      ['creerMarque', VUE_EQUIPE, MARQUE, { demonstration: false }],
      ['creerMarque', VUE_EQUIPE, MARQUE, { demonstration: true }],
      ['modifierMarque', VUE_EQUIPE, 'm1', MARQUE],
    ]);
    const refusee = await reponse(equipe.enregistrerMarque, { ...MARQUE, nom: 'M', site: 'marque.example.test' });
    expect(Object.keys(refusee.erreurs ?? {})).toEqual(['nom', 'site']);
    expect(refusee.valeurs).toMatchObject({ nom: 'M', site: 'marque.example.test' });
  });

  it('un accord signé se note avec sa date et sa référence', async () => {
    const accord = { marqueId: 'm1', accordLe: '2026-12-01', accordReference: 'Dossier no 1' };
    expect(await destination(equipe.enregistrerAccord, accord)).toBe('/administration/partenaires/m1?avis=accord');
    expect(etat.appels).toEqual([
      ['signerAccord', VUE_EQUIPE, 'm1', { accordLe: '2026-12-01', accordReference: 'Dossier no 1' }],
    ]);
    const futur = await reponse(equipe.enregistrerAccord, { ...accord, accordLe: '2999-01-01' });
    expect(futur.erreurs).toEqual({ accordLe: 'Écrivez la date de signature.' });
    expect(futur.valeurs).toEqual({ accordLe: '2999-01-01', accordReference: 'Dossier no 1' });
  });

  it('un lot et un code s’ajoutent ou se corrigent ; ajoutés, leur formulaire revient vide', async () => {
    const cible = { marqueId: 'm1', partenariatId: 'p1' };
    expect(await reponse(equipe.enregistrerLotDeMarque, { ...cible, ...LOT })).toEqual({
      reussi: true,
      message: 'Lot ajouté.',
    });
    expect(await reponse(equipe.enregistrerLotDeMarque, { ...cible, ...LOT, lotId: 'l1' })).toEqual({
      reussi: true,
      message: 'Lot enregistré.',
      valeurs: LOT,
    });
    expect(await reponse(equipe.enregistrerCodeDeMarque, { ...cible, ...CODE })).toEqual({
      reussi: true,
      message: 'Code ajouté.',
    });
    expect(etat.appels).toEqual([
      ['enregistrerLot', VUE_EQUIPE, 'p1', null, LOT],
      ['enregistrerLot', VUE_EQUIPE, 'p1', 'l1', LOT],
      ['enregistrerAvantage', VUE_EQUIPE, 'p1', null, CODE],
    ]);
    const lot = await reponse(equipe.enregistrerLotDeMarque, { ...cible, ...LOT, quantite: '0', titreEn: '' });
    expect(Object.keys(lot.erreurs ?? {}).sort()).toEqual(['quantite', 'titreEn']);
    const code = await reponse(equipe.enregistrerCodeDeMarque, { ...cible, ...CODE, fin: '2026-12-01' });
    expect(code.erreurs).toEqual({ fin: 'Le dernier jour vient après le premier.' });
  });

  it('les textes d’un partenariat se gardent ; un refus du serveur se lit avec la saisie', async () => {
    const textes = { texteFr: 'Elle soutient.', texteEn: 'It supports.', brief: '' };
    const envoi = { marqueId: 'm1', partenariatId: 'p1', ...textes };
    expect(await reponse(equipe.enregistrerPartenariat, envoi)).toEqual({
      reussi: true,
      message: 'Textes enregistrés.',
      valeurs: textes,
    });
    etat.erreur = new ErreurMetier('Un partenariat approuvé garde ses textes.');
    expect(await reponse(equipe.enregistrerPartenariat, envoi)).toEqual({
      message: 'Un partenariat approuvé garde ses textes.',
      valeurs: textes,
    });
  });

  it('chaque geste appelle le sien, et la page dit ce qui a changé', async () => {
    const gestes: [Record<string, string>, unknown[], string][] = [
      [{ geste: 'ouvrir-acces', pseudo: 'bo' }, ['ouvrirAcces', VUE_EQUIPE, 'm1', 'bo'], 'Accès ouvert'],
      [{ geste: 'fermer-acces', id: 'bo' }, ['fermerAcces', VUE_EQUIPE, 'm1', 'bo'], 'Accès fermé'],
      [{ geste: 'relier', campagneId: 'c1' }, ['proposerPartenariat', VUE_EQUIPE, 'm1', 'c1'], 'relié'],
      [{ geste: 'approuver', id: 'p1' }, ['approuverPartenariat', VUE_EQUIPE, 'p1'], 'approuvé'],
      [{ geste: 'retirer', id: 'p1' }, ['retirerPartenariat', VUE_EQUIPE, 'p1'], 'retiré'],
      [{ geste: 'supprimer-lot', id: 'l1' }, ['supprimerLot', VUE_EQUIPE, 'l1'], 'Lot supprimé'],
      [{ geste: 'supprimer-code', id: 'a1' }, ['supprimerAvantage', VUE_EQUIPE, 'a1'], 'Code supprimé'],
      [
        { geste: 'confirmer', type: 'lot', id: 'l1' },
        ['confirmer', VUE_EQUIPE, { type: 'lot', id: 'l1', confirme: true }],
        'Confirmation notée',
      ],
      [
        { geste: 'deconfirmer', type: 'avantage', id: 'a1' },
        ['confirmer', VUE_EQUIPE, { type: 'avantage', id: 'a1', confirme: false }],
        'Confirmation retirée',
      ],
    ];
    for (const [champs, appel, message] of gestes) {
      etat.appels = [];
      const recue = await reponse(equipe.gererMarque, { marqueId: 'm1', ...champs });
      expect(recue.reussi, champs.geste).toBe(true);
      expect(recue.message, champs.geste).toContain(message);
      expect(etat.appels, champs.geste).toEqual([appel]);
    }
    expect(etat.rafraichis).toEqual(
      expect.arrayContaining(['/administration/partenaires', '/administration/partenaires/m1']),
    );
    expect(await destination(equipe.gererMarque, { marqueId: 'm1', geste: 'terminer' })).toBe(
      '/administration/partenaires/m1?avis=termine',
    );
    expect(await reponse(equipe.gererMarque, { marqueId: 'm1', geste: 'autre' })).toEqual({
      message: 'Geste inconnu.',
    });
    // Un pseudo refusé reste écrit.
    etat.erreur = new ErreurMetier('Aucun compte ne porte ce pseudo : écrivez-le en entier.');
    expect(await reponse(equipe.gererMarque, { marqueId: 'm1', geste: 'ouvrir-acces', pseudo: 'personne' })).toEqual({
      message: 'Aucun compte ne porte ce pseudo : écrivez-le en entier.',
      valeurs: { pseudo: 'personne' },
    });
  });

  it('une demande se marque traitée ou se supprime', async () => {
    expect(await reponse(equipe.gererDemande, { id: 'd1', geste: 'traiter' })).toMatchObject({ reussi: true });
    expect(await reponse(equipe.gererDemande, { id: 'd1', geste: 'supprimer' })).toEqual({
      reussi: true,
      message: 'Demande supprimée.',
    });
    expect(await reponse(equipe.gererDemande, { id: 'd1', geste: 'autre' })).toEqual({ message: 'Geste inconnu.' });
    expect(etat.appels).toEqual([
      ['traiterDemande', VUE_EQUIPE, 'd1'],
      ['supprimerDemande', VUE_EQUIPE, 'd1'],
    ]);
  });
});

describe('équipe : le concours d’un challenge', () => {
  beforeEach(() => {
    etat.usager = EQUIPE;
  });
  const REGLES = { campagneId: 'c1', exclusion: 'semaines', semainesFinal: '2', delaiReponseJours: '10' };

  it('les règles se gardent avec les territoires cochés', async () => {
    const envoi = { ...REGLES, 'territoire-CA-QC': 'on', 'territoire-FR': 'on' };
    const recue = await reponse(concours.enregistrerReglesConcours, envoi);
    expect(recue).toMatchObject({
      reussi: true,
      message: 'Règles enregistrées.',
      valeurs: { exclusion: 'semaines', 'territoire-CA-QC': 'on', 'territoire-CA': '', 'territoire-FR': 'on' },
    });
    const saisie = {
      exclusion: 'semaines',
      semainesFinal: '2',
      delaiReponseJours: '10',
      territoires: ['CA-QC', 'FR'],
    };
    expect(etat.appels).toEqual([['reglerConcours', VUE_EQUIPE, 'c1', saisie]]);
    const refusee = await reponse(concours.enregistrerReglesConcours, { ...envoi, delaiReponseJours: '0' });
    expect(refusee.erreurs).toEqual({ delaiReponseJours: 'Écrivez un nombre de jours, de 1 à 60.' });
    expect(refusee.valeurs).toMatchObject({ delaiReponseJours: '0', 'territoire-FR': 'on' });
  });

  it('une validation se note avec sa référence ; un refus se lit sous elle', async () => {
    const envoi = { campagneId: 'c1', type: 'juridique', reference: 'Avis no 4' };
    expect(await reponse(concours.enregistrerValidation, envoi)).toMatchObject({
      reussi: true,
      message: 'Validation notée.',
    });
    expect(etat.appels).toEqual([['noterValidation', VUE_EQUIPE, 'c1', 'juridique', 'Avis no 4']]);
    etat.erreur = new ErreurMetier('Écrivez la référence du document, de 3 à 200 caractères.');
    expect(await reponse(concours.enregistrerValidation, { ...envoi, reference: 'A' })).toEqual({
      message: 'Corrigez les champs indiqués.',
      erreurs: { reference: 'Écrivez la référence du document, de 3 à 200 caractères.' },
      valeurs: { reference: 'A' },
    });
    etat.erreur = null;
    etat.appels = [];
    expect(await reponse(concours.enregistrerValidation, { ...envoi, type: 'autre' })).toEqual({
      message: 'Choisissez une validation de la liste.',
    });
    expect(etat.appels).toEqual([]);
  });

  it('un essai et un tirage disent ce qu’ils font ; une semaine illisible ne tire rien', async () => {
    const essai = await reponse(concours.gererConcours, { campagneId: 'c1', geste: 'simuler', semaine: '0' });
    expect(essai).toEqual({
      reussi: true,
      message: 'Essai fait. Aucun lot n’est donné et personne n’est prévenu.',
    });
    const tirage = await reponse(concours.gererConcours, { campagneId: 'c1', geste: 'tirer', semaine: '2' });
    expect(tirage.message).toBe('Tirage fait. Vérifiez chaque personne avant de lui écrire.');
    expect(etat.appels).toEqual([
      ['simulerTirage', VUE_EQUIPE, 'c1', 0],
      ['tirerAuSort', VUE_EQUIPE, 'c1', 2],
    ]);
    etat.appels = [];
    for (const semaine of ['', '-1', '1.5', 'a']) {
      const recue = await reponse(concours.gererConcours, { campagneId: 'c1', geste: 'simuler', semaine });
      expect(recue.message, semaine).toBe('Ce tirage est introuvable : rouvrez la page.');
    }
    expect(etat.appels).toEqual([]);
  });

  it('refaire un tirage dit s’il donne les mêmes personnes', async () => {
    const verifier = () => reponse(concours.gererConcours, { campagneId: 'c1', geste: 'verifier', tirageId: 't1' });
    expect((await verifier()).message).toBe('Même liste et mêmes personnes : le tirage se refait à l’identique.');
    etat.verification = { etat: 'liste-changee', candidats: 1 };
    expect((await verifier()).message).toContain('La liste a changé depuis (1 personne aujourd’hui)');
    etat.verification = { etat: 'different', candidats: 12 };
    const different = await verifier();
    expect(different.message).toContain('à examiner');
    expect(different.reussi).toBeUndefined();
    expect(etat.appels).toEqual(Array.from({ length: 3 }, () => ['verifierTirage', VUE_EQUIPE, 't1']));
  });

  it('une étape s’enregistre avec sa raison, et dit à qui passe le lot', async () => {
    const envoi = { campagneId: 'c1', tirageId: 't1', rang: '3' };
    expect(await reponse(concours.suivrePersonne, { ...envoi, suite: 'verifie' })).toEqual({
      reussi: true,
      message: 'Étape enregistrée.',
    });
    const ecarter = { ...envoi, suite: 'ecarte:sans-reponse' };
    etat.remplacant = 5;
    expect((await reponse(concours.suivrePersonne, ecarter)).message).toBe(
      'Étape enregistrée. Le lot passe à la personne de rang 5.',
    );
    etat.remplacant = null;
    expect((await reponse(concours.suivrePersonne, ecarter)).message).toBe(
      'Étape enregistrée. La liste est épuisée : ce lot reste sans gagnant.',
    );
    expect(etat.appels).toEqual([
      ['suivreGagnant', VUE_EQUIPE, 't1', 3, { statut: 'verifie', raison: null }],
      ['suivreGagnant', VUE_EQUIPE, 't1', 3, { statut: 'ecarte', raison: 'sans-reponse' }],
      ['suivreGagnant', VUE_EQUIPE, 't1', 3, { statut: 'ecarte', raison: 'sans-reponse' }],
    ]);
    etat.appels = [];
    for (const suite of ['', 'tire', 'ecarte', 'ecarte:autre', 'verifie:refus']) {
      expect((await reponse(concours.suivrePersonne, { ...envoi, suite })).message, suite).toBe(
        'Choisissez une étape de la liste.',
      );
    }
    expect(etat.appels).toEqual([]);
  });

  it('ouvrir le concours ou retirer une validation rouvre la page à jour', async () => {
    expect(await destination(concours.gererConcours, { campagneId: 'c1', geste: 'ouvrir' })).toBe(
      '/administration/challenges/c1/concours?avis=ouvert',
    );
    expect(
      await reponse(concours.gererConcours, { campagneId: 'c1', geste: 'retirer-validation', type: 'lots' }),
    ).toEqual({ reussi: true, message: 'Validation retirée.' });
    expect(etat.appels).toEqual([
      ['ouvrirConcours', VUE_EQUIPE, 'c1'],
      ['retirerValidation', VUE_EQUIPE, 'c1', 'lots'],
    ]);
  });
});
