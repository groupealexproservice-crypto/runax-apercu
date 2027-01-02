/**
 * Carte des lectures (SEC-P0-A, docs/securite/acces-autrui.md). Le code est relu à chaque passage : chaque fonction de
 * lib/serveur qu'une page, un composant, une action ou une route appelle a une classe, une seule. Une fonction neuve fait
 * échouer cette série tant que personne ne l'a classée ; une lecture, tant que la suite SEC-P0-A ne la joue pas.
 *
 * Classes : ce que la personne lit de soi ou d'autrui (LECTURES et AUTRUI, tests/partages/sec-p0a-lectures.ts), ce que
 * l'équipe lit (RESERVEES, tests/partages/sec-p0a-equipe.ts), les gestes et les outils (ci-dessous).
 */
import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { EQUIPE, PARTAGEES, RESERVEES } from '../partages/sec-p0a-equipe';
import { AUTRUI, LECTURES } from '../partages/sec-p0a-lectures';
import { Site } from './aide-carte';

vi.mock('server-only', () => ({}));

const nommees = (parFichier: Record<string, string>) =>
  Object.entries(parFichier).flatMap(([fichier, noms]) => noms.split(' ').map((nom) => `${fichier}.${nom}`));

/** Lectures qu'aucune suite commune ne joue, et pourquoi. */
const NON_JOUEES: Record<string, string> = {
  'rapport-charge-volume-prive.lireRapportChargeVolumePrive':
    'Lit la session elle-même, puis les seules sorties de ce compte ; fermé par défaut, comptes @example.test seulement. ' +
    'Joué par tests/partages/reports-mvp02-prive.ts.',
};

/** Gestes : ils écrivent pour la personne connectée. Ce qu'ils rendent est contrôlé plus bas. */
const GESTES = nommees({
  academie: 'effacerEssais envoyerEssai garderReponses',
  avis: 'enregistrerReglages marquerAvisLus',
  campagnes: 'quitterCampagne rejoindreCampagne',
  clubs:
    'accepterInvitation changerRole creerClub creerInvitation ecouterClub leverExclusion modifierClub publier quitterClub ' +
    'rejoindreClub retirerInvitation retirerMembreDuClub supprimerClubCree supprimerPublication',
  coaching:
    'changerStatutProgramme definirPartagesSuivi enregistrerProgramme modifierProgramme repondreAProposition ' +
    'terminerMonCoaching',
  'commentaires-suspendus': 'effacerMesCommentairesSuspendus remettreMesCommentaires',
  communaute: 'basculerBravo commenter signaler supprimerCommentaire',
  comptes: 'accepterPolitique bloquer debloquer modifierProfil supprimerCompte',
  connexions: 'connecterEssai retirerAcces',
  consentements: 'accorderConsentement retirerConsentement',
  equipement: 'ajouterChaussure attribuerChaussure rangerChaussure supprimerChaussure',
  intelligence: 'effacerMemoireCoach poserQuestionCoach',
  journal: 'creerSortie definirPartage definirSortieDistincte modifierSortie supprimerSortie supprimerTrace',
  'lab-comparer': 'garderComparaison noterConditions retirerComparaison',
  'lab-rapports': 'creerRapport partagerRapport retirerPartageRapport supprimerRapport',
  'mesures-lab': 'ajouterSeuilsLab corrigerSeuilsLab supprimerMesureLab',
  moderation: 'contesterDecision',
  objectifs: 'ajouterObjectif changerEtat modifierObjectif noterResultat supprimerObjectif',
  organisations:
    'accepterInvitationOrganisation changerRoleOrganisation inviterDansOrganisation quitterOrganisation ' +
    'refuserInvitationOrganisation renommerOrganisation retirerDeOrganisation retirerInvitationOrganisation',
  partenaires: 'confirmer lireCode noterUtilisations',
  'performance-lab':
    'definirSelectionLab enregistrerCourseLab enregistrerPrevuLab enregistrerTestLab proposerAvisLab publierAvisLab ' +
    'retirerPrevuLab retirerTestLab validerTestLab',
  pilotage: 'deciderAlerte definirPreferenceRappel marquerRappelLu',
  'plans-enregistres':
    'ajouterSeanceStructuree deciderAllure dupliquerPlanDe enregistrerPlanPour modifierPlanDe placerPlanDe proposerAllure ' +
    'revenirAllure supprimerPlanDe',
  recuperation: 'enregistrerBilanDuJour',
  'references-allure': 'adopterReference deciderReference effacerReferences',
  'repetitions-course': 'modifierRepetition noterRepetition supprimerRepetition',
  'strategies-course': 'garderStrategie noterRavitaillements renommerStrategie supprimerStrategie',
  'second-facteur': 'activerSecondFacteur preparerSecondFacteur retirerSecondFacteur',
  'securite-compte':
    'annulerChangementAdresse changerLangueCourriels changerMotDePasse demanderChangementAdresse renvoyerConfirmation',
  social:
    'creerChallenge creerEvenement modifierChallenge modifierEvenement quitterChallenge quitterEvenement rejoindreChallenge ' +
    'rejoindreEvenement supprimerChallengeCree supprimerEvenementCree',
  'sorties-club': 'annulerSortie modifierSortieClub proposerSortie repondreSortie supprimerSortieClub',
  stages: 'retirerInteret signalerInteret',
  suivi: 'enregistrerOnboarding enregistrerProgressionAcademie envoyerMessage',
  'tests-terrain': 'ajouterTestTerrain supprimerTestTerrain',
});

/** Gestes de l'équipe : chacun refuse lui-même toute autre personne. */
const GESTES_EQUIPE = nommees({
  'avis-incident': 'abandonnerAvis envoyerAvis preparerAvis',
  campagnes:
    'archiverCampagne cloreSemaine creerCampagne creerPilote definirRegles modifierCampagne publierCampagne ' +
    'reconcilierCampagne supprimerBrouillon',
  coaching: 'accorderRoleCoach proposerAffectation retirerRoleCoach terminerAffectationParEquipe',
  communaute: 'traiterSignalement',
  concours:
    'noterValidation ouvrirConcours reglerConcours retirerValidation simulerTirage suivreGagnant tirerAuSort verifierTirage',
  equipe: 'supprimerCompteParEquipe',
  moderation: 'repondreContestation',
  organisations: 'creerOrganisation designerAdministration fermerOrganisation',
  partenaires:
    'approuverPartenariat creerMarque enregistrerAvantage enregistrerLot fermerAcces modifierMarque modifierPartenariat ' +
    'ouvrirAcces proposerPartenariat retirerPartenariat signerAccord supprimerAvantage supprimerDemande supprimerLot ' +
    'terminerAccord traiterDemande',
  receptions: 'abandonnerReception relancerReception',
  stages:
    'archiverStage creerStage enregistrerProgramme fermerStage modifierStage noterContact publierStage relireStage ' +
    'rouvrirStage supprimerBrouillonStage',
  suivi: 'envoyerMessageEquipe',
});

/** Gestes faits sans session : la preuve est ailleurs. */
const SANS_SESSION: Record<string, string> = {
  'abonnement.appliquerEvenementPaiement': 'message signé par le service de paiement',
  'commerce.appliquerAvisCommerce': 'message signé par le service de paiement',
  'receptions.recevoirEvenement': 'message signé par le service connecté',
  'comptes.creerCompte': 'inscription',
  'comptes.fermerSession': 'jeton de la session à fermer',
  'second-facteur.commencerConnexion': 'mot de passe',
  'second-facteur.confirmerDefi': 'défi ouvert par le mot de passe, et code',
  'securite-compte.confirmerAdresse': 'lien reçu par courriel',
  'securite-compte.confirmerChangementAdresse': 'lien reçu par courriel',
  'securite-compte.demanderReinitialisation': 'même réponse, que le compte existe ou non',
  'securite-compte.reinitialiserMotDePasse': 'lien reçu par courriel',
  'securite-compte.retablirAncienneAdresse': 'lien reçu par courriel',
  'partenaires.envoyerDemande': 'formulaire ouvert à tous, qui ne rend que son numéro',
};

/** Ni lecture ni geste : réglages, formats, limites, signatures, témoins de session. */
const OUTILS = nommees({
  academie: 'nombreDeQuestions',
  ages: 'configurationAges paysProposes',
  'api-challenges': 'carteApi ficheApi phaseDemandee progressionApi refuser repondre repondreChallenge',
  'avis-incident': 'PSEUDOS_AFFICHES coordonneesResponsable',
  campagnes: 'nomsDesManques',
  concours: 'codesDesTerritoires nomDuManque',
  'cookie-session': 'NOM_COOKIE_DEFI effacerDefi effacerSession lireDefi poserDefi poserSession',
  'corps-requete': 'lireCorpsBorne',
  'courriel/gabarits': 'VALIDITE_LIEN_MINUTES composerCourriel',
  // Classes d'erreurs consultées par instanceof, sans lecture ; codeDe ne lit que le code filtré.
  erreurs: 'ErreurAcquisitionPostgres ErreurConnexionPostgres ErreurMetier codeDe natureDe',
  'image-partage': 'imagePng texteAffichable',
  limitation: 'autoriser avecDureeMinimale',
  'mesures-lab': 'bornes30 texteDuRefus',
  organisations: 'ErreurOrganisation organisationsOuvertes',
  partenaires: 'nomsDesManques',
  pilotage: 'lireDecision',
  'rapport-charge-volume-prive': 'compteRapportEssai rapportsEssaiActifs',
  // Décide seulement du mode de présentation : configuration et marqueur interne du portail, aucune donnée de compte.
  'recette-publique': 'apercuPublicRecette',
  requete: 'adresseClient',
  sante: 'etatDuStockage',
  sessions: 'NOM_COOKIE',
  'shopify-hmac': 'hmacShopifyValide',
  signature: 'signatureValide',
  stages: 'nomsDesManques',
  // Classe de l’erreur, utilisée avec instanceof ; elle ne charge pas le magasin.
  stockage: 'ErreurFichierDonneesIllisible',
  'stripe-http': 'urlCheckout urlPortail',
  vue: 'exigerUsager usagerConnecte usagerCourant vueDe',
});

/** Lectures sans lecteur : ce que l'équipe publie pour tous. */
const POUR_TOUS = ['campagnes.catalogueCampagnes', 'partenaires.pagePartenaires', 'stages.catalogueStages'];

/** Un geste rend un état, un nombre ou un identifiant. Ceux-ci rendent davantage : à qui est ce qu'ils rendent. */
const RENDENT: Record<string, 'état' | 'à la personne' | 'au suivi'> = {
  ...Object.fromEntries(
    nommees({
      'avis-incident': 'preparerAvis',
      campagnes: 'reconcilierCampagne',
      clubs: 'creerClub quitterClub',
      concours: 'suivreGagnant verifierTirage',
      pilotage: 'deciderAlerte',
      receptions: 'relancerReception',
      'securite-compte': 'changerLangueCourriels demanderChangementAdresse renvoyerConfirmation',
      social: 'quitterChallenge quitterEvenement',
    }).map((nom) => [nom, 'état' as const]),
  ),
  ...Object.fromEntries(
    nommees({
      academie: 'envoyerEssai',
      clubs: 'creerInvitation',
      intelligence: 'poserQuestionCoach',
      'performance-lab': 'enregistrerCourseLab enregistrerPrevuLab enregistrerTestLab proposerAvisLab publierAvisLab',
      'plans-enregistres':
        'ajouterSeanceStructuree deciderAllure dupliquerPlanDe enregistrerPlanPour modifierPlanDe placerPlanDe revenirAllure',
      'second-facteur': 'preparerSecondFacteur',
      'securite-compte': 'changerMotDePasse',
    }).map((nom) => [nom, 'à la personne' as const]),
  ),
  // Le coach relit le test qu'il vient de valider, sous la même condition que testsPourCoach.
  'performance-lab.validerTestLab': 'au suivi',
};
const SIMPLE = /^Promise<((void|string|boolean|number|null|'[^']*')( \| )?)+>$/;

/** Le paramètre qui dit qui demande, dans lib/serveur. */
const IDENTITE = /^(usagerId|lecteurId|coachId|athleteId|auteurId|moiId|vue|lecteur)$/;

describe('carte des lectures', () => {
  const site = new Site();
  const lectures = [...Object.keys(LECTURES), ...Object.keys(RESERVEES)];
  const gestes = [...GESTES, ...GESTES_EQUIPE];
  const classees = [...lectures, ...Object.keys(NON_JOUEES), ...gestes, ...Object.keys(SANS_SESSION), ...OUTILS];

  it('chaque fonction de lib/serveur appelée par le site a une classe, une seule', () => {
    expect(site.illisibles, 'un import que la carte ne sait pas suivre').toEqual([]);
    expect(site.surface.size).toBeGreaterThan(300);
    const neuves = [...site.surface].filter(([nom]) => !classees.includes(nom));
    expect(neuves, 'à classer ici, et à jouer si c’est une lecture').toEqual([]);
    expect(
      classees.filter((nom) => !site.surface.has(nom)),
      'classée, mais plus appelée',
    ).toEqual([]);
    expect(
      classees.filter((nom, i) => classees.indexOf(nom) !== i),
      'classée deux fois',
    ).toEqual([]);
  });

  it('l’identité donnée à chaque lecture et à chaque geste vient de la session', () => {
    const { appels, perdus } = site.appels(new Set([...lectures, ...gestes]));
    expect(perdus, 'une fonction confiée à une autre, sans appel visible').toEqual([]);
    const sansIdentite = new Set<string>();
    const ailleurs = appels.filter(({ fonction, noeud }) => {
      const parametres = site.declaration(fonction)?.parameters ?? [];
      const rang = parametres.findIndex((p) => IDENTITE.test(p.name.getText()));
      if (rang < 0) sansIdentite.add(fonction);
      return rang >= 0 && !site.deLaSession(noeud.arguments[rang]);
    });
    expect(ailleurs.map(({ fonction, ou }) => `${fonction} (${ou})`)).toEqual([]);
    expect([...sansIdentite].sort()).toEqual(POUR_TOUS);
  });

  it('une identité prise dans l’adresse, un formulaire ou une propriété libre est refusée', () => {
    const lire = "import { journalDe } from '@/lib/serveur/journal';\n";
    const session = "import { usagerCourant } from '@/lib/serveur/vue';\n";
    const essais: Record<string, [code: string, attendu: boolean]> = {
      'app/essai/session.tsx': [`${lire}${session}export default async function Page() { const u = await usagerCourant(); return journalDe(u.id); }`, true], // prettier-ignore
      'app/essai/adresse.tsx': [`${lire}export default async function Page({ params }) { return journalDe((await params).id); }`, false], // prettier-ignore
      'app/essai/formulaire.ts': [`${lire}export async function lire(formData) { const id = texteDe(formData, 'usagerId'); return journalDe(id); }`, false], // prettier-ignore
      'app/essai/choix.ts': [`${lire}${session}export async function lire(q) { const u = await usagerCourant(); return journalDe(q.id ?? u.id); }`, false], // prettier-ignore
      'app/essai/Carte.tsx': [
        `${lire}export async function Carte({ usagerId }) { return journalDe(usagerId); }`,
        false,
      ],
      'app/essai/page.tsx': ["import { Carte } from './Carte';\nexport default function Page({ searchParams }) { return <Carte usagerId={searchParams.u} />; }", true], // prettier-ignore
    };
    const imagine = new Site(Object.fromEntries(Object.entries(essais).map(([nom, [code]]) => [nom, code])));
    const { appels } = imagine.appels(new Set(['journal.journalDe']));
    const lus = appels.filter(({ ou }) => ou.startsWith('app/essai/'));
    expect(lus).toHaveLength(5);
    for (const { ou, noeud } of lus) {
      expect(imagine.deLaSession(noeud.arguments[0]), ou).toBe(essais[ou.split(':')[0]!]![1]);
    }
  });

  it('le droit de l’équipe vient du compte connecté, jamais d’une valeur écrite', () => {
    const donnes = site.droitsDonnes();
    expect(donnes.length).toBeGreaterThan(0);
    expect(donnes.filter(({ juste }) => !juste).map(({ ou }) => ou)).toEqual([]);
  });

  it('chaque page de l’équipe refuse les autres avant de lire quoi que ce soit', () => {
    const pages = [...site.fichiers.keys()].filter((nom) => /^app\/administration\/(.*\/)?page\.tsx$/.test(nom));
    expect(pages.length).toBeGreaterThan(20);
    expect(Object.fromEntries(pages.map((page) => [page, site.avantLaGarde(page)]))).toEqual(
      Object.fromEntries(pages.map((page) => [page, []])),
    );
  });

  it('une réponse gardée pour tous ne connaît pas la personne connectée', () => {
    const PARTAGE = /unstable_cache|'use cache'|'Cache-Control': '(?!private|no-store)/;
    const gardees = [...site.fichiers].filter(([, source]) => PARTAGE.test(source.text)).map(([nom]) => nom);
    // L'image à partager d'un challenge, lue comme par un visiteur, et celle du site, qui ne lit rien : logo et signature.
    expect(gardees).toEqual(['app/challenges/[slug]/partage.png/route.tsx', 'app/partage.png/route.tsx']);
    expect(gardees.filter((nom) => /serveur\/vue|next\/headers/.test(site.fichiers.get(nom)!.text))).toEqual([]);
  });

  it('docs/securite/acces-autrui.md cite chaque lecture qui montre quelqu’un d’autre, et seulement celles-là', () => {
    const page = readFileSync(new URL('../../docs/securite/acces-autrui.md', import.meta.url), 'utf8');
    const partie = (debut: string, fin: string) => page.slice(page.indexOf(debut), page.indexOf(fin));
    const citees = (texte: string) =>
      [...new Set([...texte.matchAll(/^\|[^|]+\|/gm)].flatMap(([ligne]) => ligne.match(/[\w-]+\.\w+/g) ?? []))].sort();
    const equipe = "## Ce que l'équipe lit des membres";
    expect(citees(partie('## Entre membres', equipe))).toEqual(Object.keys(AUTRUI).sort());
    expect(citees(partie(equipe, '## Ce que ces tests ne prouvent pas'))).toEqual(Object.keys(EQUIPE).sort());
    expect(Object.keys(EQUIPE).filter((nom) => !(nom in RESERVEES) && !(nom in PARTAGEES))).toEqual([]);
  });

  it('un geste ne rend qu’un état, ou ce qui est à la personne', () => {
    const bavards = gestes.filter((nom) => {
      const type = site.declaration(nom)?.type?.getText().replace(/\s+/g, ' ') ?? 'sans type écrit';
      return !SIMPLE.test(type);
    });
    expect(bavards.sort()).toEqual(Object.keys(RENDENT).sort());
  });
});
