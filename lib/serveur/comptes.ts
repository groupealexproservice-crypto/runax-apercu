/**
 * Comptes membres : création, connexion, sessions, profil, blocages, export et suppression.
 * Chaque opération opère sur le compte désigné par l'appelant, déjà identifié côté serveur.
 */

import { randomUUID } from 'node:crypto';
import { commentaireVisible, sortieVisible } from '@/lib/domain/communaute';
import { normaliserPseudo, POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { texteAccepte } from '@/lib/domain/consentements-remplaces';
import { libelleRegle } from '@/lib/domain/moderation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { pseudoRetire } from './moderation';
import { mettreEnFile, reservationsDe } from './securite-compte';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from './sessions';
import { noterEvenement } from './audit';
import { ligneSuppression } from './journal-suppressions';
import { referencesPourExport } from './references-allure';
import { repetitionsPourExport } from './repetitions-course';
import { strategiesPourExport } from './strategies-course';
import { ecartsProposesPourExport, plansPourExport, retirerPlansDe } from './plans-enregistres';
import { fermerPartagesRapports } from './acces-coach';
import { coachingPourExport, retirerCoachingDe } from './coaching';
import { connexionsPourExport } from './connexions';
import { annulerAbonnementStripe } from './stripe-http';
import { ErreurConflit, maintenantDe, pseudosDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import { calculFictif, hacherMotDePasse, verifierMotDePasse } from './mots-de-passe';
import type { AvisIncidentStocke, LangueCourriel, SessionStockee, SortieStockee, UsagerStocke } from './modele';
import { quitterClubsAvantSuppression, retirerSocialDe } from './social';
import { campagnesPourExport } from './campagnes';
import { coachIaPourExport } from './intelligence';
import { equipementPourExport } from './equipement';
import { objectifsPourExport } from './objectifs';
import { stagesPourExport } from './stages';
import { organisationsPourExport } from './organisations';
import { quizPourExport } from './academie';
import { performanceLabPourExport } from './performance-lab';
import { partenairesPourExport } from './partenaires';
import { recompter, verrouillerChallengesDe } from './contributions';
import { filtreMessagesDuCoach } from './recuperation';
import { noterRevocation } from './revocations/noter';

export interface ProfilComplet {
  id: string;
  pseudo: string;
  prenom: string;
  courriel: string;
  profilPublic: boolean;
  biographie: string;
  creeLe: string;
  courrielVerifieLe: string | null;
  langue: LangueCourriel;
  /** Nouvelle adresse demandée, en attente de confirmation, et instant de la demande. */
  courrielEnAttente: string | null;
  courrielEnAttenteLe: string | null;
}

function nouvelleSession(usagerId: string, jeton: string, maintenant: Date): SessionStockee {
  return {
    empreinte: empreinteJeton(jeton),
    usagerId,
    creeLe: maintenant.toISOString(),
    expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
  };
}

/** Même message pour un courriel déjà utilisé : on ne révèle pas quels comptes existent. */
function refusCreation(): ErreurMetier {
  return ErreurMetier.traduite('account.errors.creationRefused');
}

/**
 * Création du compte, avec une session ouverte. Un courriel de confirmation de l'adresse est mis en file dans la même
 * transaction (A1, 2e partie).
 */
export async function creerCompte(
  entree: {
    pseudo: string;
    courriel: string;
    motDePasse: string;
    /** Pays déclaré et âge minimal vérifié à l'inscription (lib/domain/age.ts). */
    pays: string;
    ageMinimum: number;
    langue?: LangueCourriel;
  },
  options?: OptionsStockage,
): Promise<{ usagerId: string; jeton: string }> {
  const motDePasseHache = await hacherMotDePasse(entree.motDePasse);
  const jeton = nouveauJeton();
  const maintenant = maintenantDe(options);
  const usagerId = randomUUID();
  const pseudoNormalise = normaliserPseudo(entree.pseudo);

  await stockageDe(options).transaction(async (d) => {
    // Une adresse qu'un compte vient de quitter lui reste réservée tant qu'il peut la rétablir (« Ce n'était pas moi »),
    // et un pseudo retiré par une décision de modération en vigueur ne se reprend pas : même refus que pour une adresse
    // ou un pseudo pris, sans dire laquelle des raisons s'applique.
    if (
      (await d.usagers.parCourriel(entree.courriel)) ||
      (await d.usagers.parPseudoNormalise(pseudoNormalise)) ||
      (await pseudoRetire(d, pseudoNormalise)) ||
      (await reservationsDe(d, entree.courriel, maintenant)).length > 0
    ) {
      throw refusCreation();
    }
    const usager: UsagerStocke = {
      id: usagerId,
      pseudo: entree.pseudo,
      pseudoNormalise,
      prenom: '',
      courriel: entree.courriel,
      motDePasse: motDePasseHache,
      profilPublic: false,
      biographie: '',
      creeLe: maintenant.toISOString(),
      politiqueVersion: POLITIQUE_VERSION,
      consentementLe: maintenant.toISOString(),
      courrielVerifieLe: null,
      langue: entree.langue ?? 'fr',
      pays: entree.pays,
      ageMinimum: entree.ageMinimum,
      courrielEnAttente: null,
      courrielEnAttenteLe: null,
      secondFacteurSecret: null,
      secondFacteurCodes: null,
      secondFacteurActiveLe: null,
      secondFacteurDernierPas: null,
    };
    try {
      await d.usagers.inserer(usager);
    } catch (erreur) {
      // Deux inscriptions simultanées avec le même courriel ou pseudo : la base refuse la seconde.
      if (erreur instanceof ErreurConflit) throw refusCreation();
      throw erreur;
    }
    await d.sessions.supprimerExpirees(maintenant);
    await d.sessions.inserer(nouvelleSession(usagerId, jeton, maintenant));
    await mettreEnFile(d, usagerId, 'verification', maintenant);
  });

  return { usagerId, jeton };
}

/**
 * Mot de passe exact : le compte, sans ouvrir de session. Null si le courriel ou le mot de passe ne convient pas.
 * Un compte absent coûte le même calcul qu'un mot de passe faux.
 */
export async function authentifier(
  entree: { courriel: string; motDePasse: string },
  options?: OptionsStockage,
): Promise<UsagerStocke | null> {
  const usager = await stockageDe(options).lire((d) => d.usagers.parCourriel(entree.courriel));
  if (!usager) {
    await calculFictif(entree.motDePasse);
    return null;
  }
  const exact = await verifierMotDePasse(entree.motDePasse, usager.motDePasse);
  return exact ? usager : null;
}

/**
 * Ouvre une session pour un compte déjà authentifié. Faux si le compte a disparu entre-temps, ou si le second
 * facteur est devenu actif : l'activation ferme les sessions, et cette écriture ne doit pas en rouvrir une au seul
 * mot de passe après coup.
 */
export async function ouvrirSession(
  usagerId: string,
  options?: OptionsStockage,
): Promise<{ usagerId: string; jeton: string } | null> {
  const jeton = nouveauJeton();
  const maintenant = maintenantDe(options);
  const ouverte = await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager || usager.secondFacteurActiveLe !== null) return false;
    await d.sessions.supprimerExpirees(maintenant);
    await d.sessions.inserer(nouvelleSession(usagerId, jeton, maintenant));
    return true;
  });
  return ouverte ? { usagerId, jeton } : null;
}

export async function connecter(
  entree: { courriel: string; motDePasse: string },
  options?: OptionsStockage,
): Promise<{ usagerId: string; jeton: string } | null> {
  const usager = await authentifier(entree, options);
  // Le second facteur actif refuse une session sur le seul mot de passe : la connexion passe par le défi.
  if (!usager || usager.secondFacteurActiveLe !== null) return null;
  return ouvrirSession(usager.id, options);
}

export async function fermerSession(jeton: string, options?: OptionsStockage): Promise<void> {
  const empreinte = empreinteJeton(jeton);
  await stockageDe(options).transaction((d) => d.sessions.supprimerParEmpreinte(empreinte));
}

/**
 * Nouvel accord du compte à la version en vigueur de la politique de confidentialité. Cette version et la date de
 * l'accord remplacent celles du compte ; le texte de chaque version reste dans l'historique du dépôt de code.
 */
export async function accepterPolitique(usagerId: string, options?: OptionsStockage): Promise<void> {
  const instant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction((d) => d.usagers.accepterPolitique(usagerId, POLITIQUE_VERSION, instant));
}

/** Version acceptée par ce compte : la page du nouvel accord ne montre que ce qui a changé depuis (`changementsDepuis`). */
export async function politiqueAcceptee(usagerId: string, options?: OptionsStockage): Promise<string> {
  return (await stockageDe(options).lire((d) => d.usagers.parId(usagerId)))?.politiqueVersion ?? '';
}

export async function profilDe(usagerId: string, options?: OptionsStockage): Promise<ProfilComplet | null> {
  const u = await stockageDe(options).lire((d) => d.usagers.parId(usagerId));
  if (!u) return null;
  return {
    id: u.id,
    pseudo: u.pseudo,
    prenom: u.prenom ?? '',
    courriel: u.courriel,
    profilPublic: u.profilPublic,
    biographie: u.biographie,
    creeLe: u.creeLe,
    courrielVerifieLe: u.courrielVerifieLe,
    langue: u.langue,
    courrielEnAttente: u.courrielEnAttente,
    courrielEnAttenteLe: u.courrielEnAttenteLe,
  };
}

export async function modifierProfil(
  usagerId: string,
  entree: { pseudo: string; prenom?: string; biographie: string; profilPublic: boolean },
  options?: OptionsStockage,
): Promise<void> {
  const pseudoNormalise = normaliserPseudo(entree.pseudo);
  const pseudoPris = () => ErreurMetier.traduite('account.errors.usernameTaken');
  await stockageDe(options).transaction(async (d) => {
    const usager = await d.usagers.parId(usagerId, { verrouiller: true });
    if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
    if (pseudoNormalise !== usager.pseudoNormalise && (await d.usagers.parPseudoNormalise(pseudoNormalise))) {
      throw pseudoPris();
    }
    // Un pseudo retiré par une décision de modération en vigueur ne se reprend pas, ni par la personne visée ni par
    // une autre (lib/serveur/moderation.ts). Le message ne dit pas pourquoi : il ne révèle aucune décision.
    if (pseudoNormalise !== usager.pseudoNormalise && (await pseudoRetire(d, pseudoNormalise))) {
      throw ErreurMetier.traduite('account.errors.usernameUnavailable');
    }
    try {
      await d.usagers.modifierProfil(usagerId, {
        pseudo: entree.pseudo,
        pseudoNormalise,
        ...(entree.prenom !== undefined ? { prenom: entree.prenom } : {}),
        biographie: entree.biographie,
        profilPublic: entree.profilPublic,
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw pseudoPris();
      throw erreur;
    }
  });
}

export async function blocagesDe(
  usagerId: string,
  options?: OptionsStockage,
): Promise<{ id: string; pseudo: string }[]> {
  return stockageDe(options).lire(async (d) => {
    const blocages = await d.blocages.deAuteur(usagerId);
    const cibles = new Map((await d.usagers.parIds(blocages.map((b) => b.cibleId))).map((u) => [u.id, u]));
    return blocages.flatMap((b) => {
      const cible = cibles.get(b.cibleId);
      return cible ? [{ id: cible.id, pseudo: cible.pseudo }] : [];
    });
  });
}

export async function bloquer(auteurId: string, cibleId: string, options?: OptionsStockage): Promise<void> {
  if (auteurId === cibleId) throw new ErreurMetier('Vous ne pouvez pas vous bloquer vous-même.');
  const creeLe = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.parId(cibleId))) throw new ErreurMetier('Ce membre est introuvable.');
    if (await d.blocages.existe(auteurId, cibleId)) return;
    await d.blocages.inserer({ auteurId, cibleId, creeLe });
    // Entre une personne et son coach, le blocage reprend les rapports partagés. Débloquer ne les rouvre pas. Le verrou
    // du suivi range ce geste avant ou après un partage lancé en même temps, jamais au milieu.
    for (const { id, coachId, athleteId, statut } of await d.affectations.impliquant(auteurId)) {
      if (statut !== 'active' || (coachId !== cibleId && athleteId !== cibleId)) continue;
      await d.affectations.parId(id, { verrouiller: true });
      await fermerPartagesRapports(d, { affectationId: id }, creeLe);
    }
  });
}

export async function debloquer(auteurId: string, cibleId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction((d) => d.blocages.supprimer(auteurId, cibleId));
}

/**
 * Export des données du compte (droit d'accès de la Loi 25). Ne contient jamais le mot de passe,
 * les jetons de session ni les données d'autres membres, sauf leur pseudo et leurs réactions à vos sorties.
 */
export async function exporterDonnees(usagerId: string, options?: OptionsStockage): Promise<Record<string, unknown>> {
  const exporteLe = maintenantDe(options).toISOString();
  return stockageDe(options).lire(async (d) => {
    const usager = await d.usagers.parId(usagerId);
    if (!usager) throw ErreurMetier.traduite('account.errors.accountNotFound');
    const mesSorties = await d.sorties.deAuteur(usagerId);
    const commentees = await d.sorties.commenteesPar(usagerId);
    const saluees = await d.sorties.salueesPar(usagerId);
    const blocages = await d.blocages.deAuteur(usagerId);
    const signalements = await d.signalements.envoyesPar(usagerId);
    const coaching = await coachingPourExport(d, usagerId);
    const courriels = await d.courriels.de(usagerId);
    const jetons = await d.jetons.de(usagerId);
    const consentements = await d.consentements.de(usagerId);
    const decisions = await d.decisions.deAuteur(usagerId);
    // Avis d'incident reçus : leur texte, dans la langue des courriels du compte, tant que l'avis est conservé.
    const avisRecus = new Map<string, AvisIncidentStocke>();
    for (const avisId of new Set(courriels.flatMap((c) => (c.avisId === null ? [] : [c.avisId])))) {
      const avis = await d.avisIncidents.parId(avisId);
      if (avis) avisRecus.set(avisId, avis);
    }
    const pseudoDe = await pseudosDe(
      d,
      [
        ...mesSorties.flatMap((s) => s.commentaires.map((c) => c.auteurId)),
        ...commentees.map((s) => s.auteurId),
        ...saluees.map((s) => s.auteurId),
        ...blocages.map((b) => b.cibleId),
      ],
      'compte supprimé',
    );
    // D'autrui, l'export ne dit rien de plus que les pages.
    const vue = { usagerId, estAdmin: false };
    const enBlocage = await d.blocages.impliquant(usagerId);
    const auteurVu = (s: SortieStockee) => (sortieVisible(s, vue, enBlocage) ? pseudoDe(s.auteurId) : null);

    return {
      exporteLe,
      portee: `Données de votre compte ${MARQUE}. Le mot de passe, le secret du second facteur, les codes de secours, les jetons de session et les liens envoyés par courriel ne sont jamais inclus. N’y figurent pas non plus : un commentaire reçu que l’équipe a masqué, que la reprise d’une sauvegarde a suspendu, ou d’une personne qu’un blocage sépare de vous, et le nom de l’auteur d’une sortie que vous ne pouvez plus ouvrir.`,
      compte: {
        pseudo: usager.pseudo,
        prenom: usager.prenom ?? '',
        courriel: usager.courriel,
        biographie: usager.biographie,
        profilPublic: usager.profilPublic,
        creeLe: usager.creeLe,
        politiqueVersion: usager.politiqueVersion,
        consentementLe: usager.consentementLe,
        courrielVerifieLe: usager.courrielVerifieLe,
        langueDesCourriels: usager.langue,
        // Pays déclaré et âge minimal vérifié à l'inscription. La date de naissance n'est jamais conservée.
        paysDeResidence: usager.pays,
        ageMinimumApplique: usager.ageMinimum,
        // Changement d'adresse demandé, pas encore confirmé ; null sans demande en cours.
        changementAdresseEnCours:
          usager.courrielEnAttente === null
            ? null
            : { nouvelleAdresse: usager.courrielEnAttente, demandeLe: usager.courrielEnAttenteLe },
        // Actif ou non. Le secret et les codes de secours restent sur le serveur.
        secondFacteurActif: usager.secondFacteurActiveLe !== null,
        // Anciennes adresses que le lien « Ce n'était pas moi », envoyé après un changement, rétablit ; le lien lui-même
        // n'est jamais inclus. Retirées avec leur lien, une fois expiré.
        adressesARetablir: jetons.flatMap((j) =>
          j.courrielARetablir === null
            ? []
            : [
                {
                  adresse: j.courrielARetablir,
                  lienEnvoyeLe: j.creeLe,
                  valableJusquAu: j.expireLe,
                  utiliseLe: j.utiliseLe,
                },
              ],
        ),
      },
      // Accords particuliers, actifs ou retirés, avec la version et la langue du texte lu ; titre et texte dans cette
      // langue, tels qu'ils ont été lus, même sous l'ancien nom. Une version dont le texte n'est pas gardé donne null.
      consentements: consentements.map((c) => {
        const lu = texteAccepte(c.type, c.version, c.langue);
        return {
          type: c.type,
          titre: (lu ?? TEXTES_CONSENTEMENT[c.type].textes[c.langue]).titre,
          version: c.version,
          langue: c.langue,
          accordeLe: c.accordeLe,
          retireLe: c.retireLe,
          // Une fermeture ancienne sans cause documentée reste inconnue, jamais présumée être un retrait.
          causeFin: c.causeFin ?? null,
          texteLu: lu?.texte ?? null,
        };
      }),
      // Courriels de service envoyés ou prévus : nature, dates et état ; ni texte ni lien, sauf le texte d'un avis
      // d'incident de confidentialité, le même pour toutes les personnes avisées.
      courrielsDeService: courriels.map((c) => {
        const avis = c.avisId === null ? undefined : avisRecus.get(c.avisId);
        return {
          modele: c.modele,
          creeLe: c.creeLe,
          statut: c.statut,
          traiteLe: c.traiteLe,
          // Avis encore à envoyer à l'ancienne adresse après un changement, ou à l'adresse remplacée par un
          // rétablissement : les seules adresses que la file garde.
          ...(c.destinataire !== null ? { destinataire: c.destinataire } : {}),
          ...(avis ? { avisIncident: avis.contenu[usager.langue] } : {}),
        };
      }),
      sorties: mesSorties.map((s) => ({
        date: s.date,
        // Heure de départ et fuseau : seulement si la source les a donnés.
        debutLe: s.debutLe,
        fuseau: s.fuseau,
        type: s.type,
        sport: s.sport,
        terrain: s.terrain,
        titre: s.titre,
        distanceM: s.distanceM,
        dureeS: s.dureeS,
        deniveleM: s.deniveleM,
        notes: s.notes,
        ressenti: s.ressenti,
        rpe: s.rpe,
        // Fréquence cardiaque (battements par minute) : présente seulement avec l'accord « sante ».
        fcMoyenne: s.fcMoyenne,
        fcMax: s.fcMax,
        origine: s.origine,
        // Connecteur qui a envoyé la sortie, et son identifiant chez lui ; null pour toute autre sortie.
        sourceExterne: s.sourceExterne,
        identifiantExterne: s.identifiantExterne,
        versionSource: s.versionSource,
        chiffresCorriges: s.chiffresCorriges,
        distincte: s.distincte,
        cadenceMoyenne: s.cadenceMoyenne,
        tours: s.tours,
        passages: s.passages ?? null,
        empreinteFichier: s.empreinteFichier,
        // Dessin normalisé, sans latitude ni longitude. Null si aucun tracé n’est gardé.
        traceGps: s.traceGps,
        traceMasquee: s.traceMasquee,
        partage: s.partage,
        partageLe: s.partageLe,
        creeLe: s.creeLe,
        modifieLe: s.modifieLe,
        bravosRecus: s.bravos.length,
        commentairesRecus: s.commentaires
          .filter((c) => commentaireVisible(c, vue, enBlocage))
          .map((c) => ({
            auteur: pseudoDe(c.auteurId),
            texte: c.texte,
            creeLe: c.creeLe,
            masque: c.masque,
            suspenduLe: c.suspenduLe,
          })),
      })),
      // `suspenduLe` : date où la reprise d'une sauvegarde l'a suspendu ; vous seul le lisez, jusqu'à ce que vous le remettiez.
      commentairesEcrits: commentees.flatMap((s) =>
        s.auteurId === usagerId
          ? []
          : s.commentaires
              .filter((c) => c.auteurId === usagerId)
              .map((c) => ({
                sortieAuteur: auteurVu(s),
                texte: c.texte,
                creeLe: c.creeLe,
                suspenduLe: c.suspenduLe,
              })),
      ),
      bravosDonnes: saluees.map((s) => ({ sortieAuteur: auteurVu(s) })),
      blocages: blocages.map((b) => ({ pseudo: pseudoDe(b.cibleId), creeLe: b.creeLe })),
      signalementsEnvoyes: signalements.map((g) => ({
        type: g.cibleType,
        motif: g.motif,
        precision: g.precision,
        creeLe: g.creeLe,
        statut: g.statut,
        fermeLe: g.fermeLe,
      })),
      // Décisions de modération sur vos contenus ou votre profil : exposé des motifs, contestation et réponse ; pour un
      // profil, les mesures et ce qui a été retiré, tant que c'est gardé. Ni la personne qui a signalé, ni la personne
      // de l'équipe qui a décidé n'y figurent.
      decisionsDeModeration: decisions.map((x) => ({
        contenu: x.cibleType,
        regle: libelleRegle(x.regle, 'fr'),
        explication: x.explication,
        decideLe: x.decideLe,
        etat: x.etat,
        leveeLe: x.leveeLe,
        contestation: x.contestation,
        contestationTexte: x.contestationTexte,
        contesteLe: x.contesteLe,
        reponse: x.reponse,
        reponduLe: x.reponduLe,
        ...(x.cibleType === 'membre'
          ? {
              pseudoRemplace: x.pseudoRemplace,
              ancienPseudo: x.ancienPseudo,
              pseudoAttribue: x.pseudoAttribue,
              presentationRetiree: x.presentationRetiree,
              anciennePresentation: x.anciennePresentation,
            }
          : {}),
      })),
      // Chaque plan, avec les écarts d'allure qu'un coach y a proposés : raison, réponse, allures avant et après.
      plansEnregistres: await plansPourExport(d, usagerId),
      // La performance dont se tirent vos allures : chaque version, et ce qu'elle est devenue.
      referencesAllure: await referencesPourExport(d, usagerId),
      strategiesCourse: await strategiesPourExport(d, usagerId),
      repetitionsCourse: await repetitionsPourExport(d, usagerId),
      facturesAbonnement: (await d.facturesAbonnement.liste({ usagerId })).map((f) => ({
        forfait: f.forfait,
        statut: f.statut,
        htCents: f.htCents,
        tpsCents: f.tpsCents,
        tvqCents: f.tvqCents,
        ttcCents: f.ttcCents,
        devise: f.devise,
        creeLe: f.creeLe,
      })),
      remboursementsAbonnement: (await d.remboursementsAbonnement.liste({ usagerId })).map((r) => ({
        montantCents: r.montantCents,
        motif: r.motif,
        creeLe: r.creeLe,
      })),
      relancesPaiement: (await d.relancesPaiement.liste({ usagerId })).map((r) => ({
        rang: r.rang,
        statut: r.statut,
        creeLe: r.creeLe,
      })),
      // Comme coach, ce que vous avez proposé et la réponse ; les allures de l'athlète sont à lui.
      coaching: { ...coaching, ecartsProposes: await ecartsProposesPourExport(d, usagerId) },
      profilCoureur: await profilCoureurExporte(d, usagerId),
      abonnement: await abonnementExporte(d, usagerId),
      messagesCoach: await messagesExporte(d, usagerId),
      // Ce que vous avez montré à un coach d'avant votre suivi, avec les dates du choix et de son retrait.
      partagesAuCoach: (await d.partagesSuivi.liste({ usagerId })).map(({ categorie, accordeLe, retireLe }) => ({
        categorie,
        accordeLe,
        retireLe,
      })),
      // Bilans de récupération (accord « recuperation ») : tels que saisis, note comprise.
      bilansRecuperation: (await d.bilansRecuperation.deAthlete(usagerId)).map((b) => ({
        dateBilan: b.dateBilan,
        fatigue: b.fatigue,
        sommeilMin: b.sommeilMin,
        qualiteSommeil: b.qualiteSommeil,
        note: b.note,
        saisiLe: b.saisiLe,
      })),
      communaute: await socialExporte(d, usagerId),
      vieDesClubs: await vieDesClubsExportee(d, usagerId),
      notifications: await notificationsExportees(d, usagerId),
      challengesCollectifs: await campagnesPourExport(d, usagerId),
      partenaires: await partenairesPourExport(d, usagerId),
      connexions: await connexionsPourExport(d, usagerId),
      equipement: await equipementPourExport(d, usagerId),
      performanceLab: await performanceLabPourExport(d, usagerId),
      coachIa: await coachIaPourExport(d, usagerId),
      // Objectifs : ce que vous avez écrit, le temps noté et l'identifiant de la sortie reliée.
      objectifs: await objectifsPourExport(d, usagerId),
      // Stages pour lesquels vous avez signalé votre intérêt.
      stages: await stagesPourExport(d, usagerId),
      // Quiz de l'Académie : chaque essai, en cours ou corrigé. Les modules lus sont avec le profil de coureur.
      academieQuiz: await quizPourExport(d, usagerId),
      // Organisations : vos rôles, vos invitations et ce qui s'y est passé pour vous.
      organisations: await organisationsPourExport(d, usagerId),
      pilotage: {
        syntheses: (await d.synthesesHebdo.deUsager(usagerId)).map((s) => ({
          fin: s.fin,
          seancesRpe: s.seancesRpe,
          charge: s.suffisant ? s.charge : null,
          suffisant: s.suffisant,
        })),
        alertes: (await d.alertesSuivi.deAthlete(usagerId)).map((a) => ({
          code: a.code,
          statut: a.statut,
          fenetreFin: a.fenetreFin,
          detail: a.detail,
          detecteeLe: a.detecteeLe,
          decideeLe: a.decideeLe,
        })),
        preference: await d.preferencesRappels.de(usagerId),
        rappels: (await d.rappelsEnvoyes.deUsager(usagerId)).map((r) => ({
          creeLe: r.creeLe,
          luLe: r.luLe,
          motif: r.motif,
        })),
      },
    };
  });
}

async function profilCoureurExporte(d: Depots, usagerId: string): Promise<Record<string, unknown> | null> {
  const profil = await d.profils.de(usagerId);
  if (!profil) return null;
  return {
    discipline: profil.discipline,
    objectif: profil.objectif,
    niveau: profil.niveau,
    volumeHebdoMin: profil.volumeHebdoMin,
    disponibilites: profil.disponibilites,
    historique: profil.historique,
    misAJourLe: profil.misAJourLe,
    modulesTermines: profil.modulesTermines ?? '',
  };
}

/**
 * Clubs, challenges et événements : ceux que la personne a créés (avec leur texte) et ceux auxquels elle participe.
 * Les autres membres ou participants n'y figurent pas.
 */
async function socialExporte(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const adhesions = await d.social.clubsDuMembre(usagerId);
  const clubs = await d.social.clubs();
  const nomClub = new Map(clubs.map((c) => [c.id, c.nom]));
  const inscriptions = new Map((await d.social.participationsChallengesDe(usagerId)).map((p) => [p.challengeId, p]));
  const presences = new Map((await d.social.participationsEvenementsDe(usagerId)).map((p) => [p.evenementId, p]));
  const challenges: Record<string, unknown>[] = [];
  for (const challenge of await d.social.challenges()) {
    const participation = inscriptions.get(challenge.id);
    if (challenge.createurId !== usagerId && !participation) continue;
    challenges.push({
      titre: challenge.titre,
      club: challenge.clubId === null ? null : (nomClub.get(challenge.clubId) ?? null),
      debut: challenge.debut,
      fin: challenge.fin,
      createur: challenge.createurId === usagerId,
      ...(challenge.createurId === usagerId ? { description: challenge.description, creeLe: challenge.creeLe } : {}),
      masque: challenge.masque,
      rejointLe: participation?.rejointLe ?? null,
    });
  }
  const evenements: Record<string, unknown>[] = [];
  for (const evenement of await d.social.evenements()) {
    const participation = presences.get(evenement.id);
    if (evenement.createurId !== usagerId && !participation) continue;
    evenements.push({
      titre: evenement.titre,
      lieu: evenement.lieu,
      debutLe: evenement.debutLe,
      heure: evenement.heure,
      fuseau: evenement.fuseau,
      club: evenement.clubId === null ? null : (nomClub.get(evenement.clubId) ?? null),
      annuleLe: evenement.annuleLe,
      createur: evenement.createurId === usagerId,
      ...(evenement.createurId === usagerId ? { description: evenement.description, creeLe: evenement.creeLe } : {}),
      masque: evenement.masque,
      inscritLe: participation?.rejointLe ?? null,
      reponse: participation?.reponse ?? null,
    });
  }
  return {
    clubs: adhesions.map((a) => {
      const club = clubs.find((c) => c.id === a.clubId);
      const createur = club?.createurId === usagerId;
      return {
        nom: club?.nom ?? null,
        role: a.role,
        rejointLe: a.rejointLe,
        avis: a.avis,
        createur,
        ...(createur && club ? { description: club.description, creeLe: club.creeLe, masque: club.masque } : {}),
      };
    }),
    challenges,
    evenements,
  };
}

/** Ce que la personne écrit et propose dans les clubs, et ceux dont elle a été retirée. */
async function vieDesClubsExportee(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const noms = new Map((await d.social.clubs()).map((club) => [club.id, club.nom]));
  const duClub = (clubId: string) => noms.get(clubId) ?? null;
  return {
    publications: (await d.clubPublications.liste({ auteurId: usagerId })).map((p) => ({
      club: duClub(p.clubId),
      texte: p.texte,
      creeLe: p.creeLe,
      masque: p.masque,
    })),
    invitations: (await d.clubInvitations.liste({ creeParId: usagerId })).map((i) => ({
      club: duClub(i.clubId),
      creeLe: i.creeLe,
      expireLe: i.expireLe,
      places: i.places,
      utilisees: i.utilisees,
    })),
    retraits: (await d.clubExclusions.liste({ usagerId })).map((x) => ({
      club: duClub(x.clubId),
      excluLe: x.excluLe,
    })),
  };
}

/** Notifications reçues, avec ce dont elles parlent, et choix de la personne. Un avis ne garde aucun texte. */
async function notificationsExportees(d: Depots, usagerId: string): Promise<Record<string, unknown>> {
  const recues = await d.avis.liste({ usagerId });
  const clubs = new Map((await d.social.clubs()).map((club) => [club.id, club.nom]));
  const cites = await d.campagnes.liste({ id: recues.flatMap((x) => x.campagneId ?? []) });
  const challenges = new Map(cites.map((challenge) => [challenge.id, challenge.titreFr]));
  const citees = await d.campagnePeriodes.liste({ id: recues.flatMap((x) => x.periodeId ?? []) });
  const semaines = new Map(citees.map(({ id, debut, fin }) => [id, { debut, fin }]));
  const reglages = await d.preferencesAvis.trouver({ usagerId });
  return {
    recues: recues.map((x) => ({
      type: x.type,
      club: clubs.get(x.clubId ?? '') ?? null,
      challenge: challenges.get(x.campagneId ?? '') ?? null,
      semaine: semaines.get(x.periodeId ?? '') ?? null,
      creeLe: x.creeLe,
      luLe: x.luLe,
    })),
    reglages: reglages && {
      nouvellesSorties: reglages.nouvellesSorties,
      changements: reglages.changements,
      rappels: reglages.rappels,
      publications: reglages.publications,
      challenges: reglages.challenges,
      rappelsChallenge: reglages.rappelsChallenge,
      courriel: reglages.courriel,
      modifieLe: reglages.modifieLe,
    },
  };
}

async function abonnementExporte(d: Depots, usagerId: string): Promise<Record<string, unknown> | null> {
  const abonnement = await d.abonnements.de(usagerId);
  if (!abonnement) return null;
  // Le statut et la date suffisent. Les identifiants Stripe restent sur le serveur.
  return { statut: abonnement.statut, misAJourLe: abonnement.misAJourLe };
}

async function messagesExporte(d: Depots, usagerId: string): Promise<Record<string, unknown>[]> {
  const affectations = [...(await d.affectations.deAthlete(usagerId)), ...(await d.affectations.deCoach(usagerId))];
  const vus = new Set<string>();
  const fils: Record<string, unknown>[] = [];
  const pousser = async (athleteId: string, coachId: string, role: 'athlete' | 'coach' | 'equipe') => {
    const cle = `${athleteId}:${coachId}`;
    if (vus.has(cle)) return;
    vus.add(cle);
    // L'équipe n'est pas partie du fil : son export ne contient que ses propres messages, pas ceux du couple.
    // L'historique propre du sujet reste exportable. Les autres acteurs ne réobtiendront pas de message
    // automatique santé d'une période terminée par une voie alternative (export au lieu de lecture du fil).
    const lisible = role === 'athlete' ? () => true : await filtreMessagesDuCoach(d, coachId, athleteId);
    const messages = (await d.messagesCoach.duFil(athleteId, coachId)).filter(
      (m) => (role !== 'equipe' || m.auteurId === usagerId) && lisible(m),
    );
    fils.push({
      role,
      messages: messages.map((m) => ({
        texte: m.texte,
        creeLe: m.creeLe,
        ecritParMoi: m.auteurId === usagerId,
        automatique: m.alerteCode !== null,
      })),
    });
  };
  for (const affectation of affectations) {
    await pousser(affectation.athleteId, affectation.coachId, affectation.athleteId === usagerId ? 'athlete' : 'coach');
  }
  // Un message écrit par l'équipe dans un fil dont elle n'est pas partie : il figure dans son export.
  for (const message of await d.messagesCoach.deAuteur(usagerId)) {
    await pousser(message.athleteId, message.coachId, 'equipe');
  }
  return fils;
}

/** Coupe la facturation Stripe avant de retirer le compte, pour qu'aucun prélèvement ne continue. */
export async function couperAbonnementStripe(usagerId: string, options?: OptionsStockage): Promise<void> {
  const abonnement = await stockageDe(options).lire((d) => d.abonnements.de(usagerId));
  if (!abonnement?.abonnementStripe) return;
  await annulerAbonnementStripe(abonnement.abonnementStripe);
}

/**
 * Retire le compte et ce qui en découle : sorties, commentaires, bravos, blocages, sessions, liens envoyés par
 * courriel, messages en file, historique des consentements et décisions de modération visant ses contenus.
 * Les signalements envoyés par la personne sont retirés ; ceux qui visaient ses contenus sont marqués comme sans objet.
 * Dans un challenge collectif, ses kilomètres des semaines ouvertes quittent le total ; ceux des semaines closes y
 * restent, dans une somme qui ne désigne personne.
 * N'écrit pas le journal de l'équipe : supprimerCompte l'écrit, la réapplication après restauration aussi
 * (lib/serveur/sauvegarde/suppressions.ts).
 */
export async function retirerCompte(d: Depots, usagerId: string, maintenant: Date): Promise<void> {
  // Avant le verrou du compte : ses clubs passent à un autre responsable, ou partent avec lui (social.ts, partirDuClub).
  const clubs = await quitterClubsAvantSuppression(d, usagerId);
  const challengesCollectifs = await verrouillerChallengesDe(d, usagerId);
  await d.usagers.verrouiller(usagerId);
  const sortiesRetirees = (await d.sorties.deAuteur(usagerId)).map((s) => s.id);
  const commentairesRetires = (await d.sorties.commenteesPar(usagerId)).flatMap((s) =>
    s.commentaires.filter((c) => c.auteurId === usagerId).map((c) => c.id),
  );

  await d.signalements.supprimerEnvoyesPar(usagerId);
  const sociaux = await retirerSocialDe(d, usagerId);
  await d.signalements.marquerCiblesSupprimees({
    membres: [usagerId],
    sorties: sortiesRetirees,
    commentaires: commentairesRetires,
    clubs: clubs.clubs,
    challenges: [...clubs.challenges, ...sociaux.challenges],
    evenements: [...clubs.evenements, ...sociaux.evenements],
    publications: clubs.publications,
  });
  await d.sorties.supprimerDeAuteur(usagerId);
  await d.sorties.retirerReactionsDe(usagerId);
  await d.blocages.supprimerImpliquant(usagerId);
  await d.sessions.supprimerDe(usagerId);
  await d.jetons.supprimerDe(usagerId);
  await d.courriels.supprimerDe(usagerId);
  await d.consentements.supprimerDe(usagerId);
  await d.decisions.supprimerDeAuteur(usagerId);
  await retirerPlansDe(d, usagerId);
  await retirerCoachingDe(d, usagerId, maintenant);
  await d.profils.supprimerDe(usagerId);
  await d.abonnements.supprimerDe(usagerId);
  await d.messagesCoach.supprimerDe(usagerId);
  await d.synthesesHebdo.supprimerDe(usagerId);
  await d.alertesSuivi.supprimerDe(usagerId);
  await d.preferencesRappels.supprimerDe(usagerId);
  await d.rappelsEnvoyes.supprimerDe(usagerId);
  await d.bilansRecuperation.supprimerDe(usagerId);
  await d.usagers.supprimer(usagerId);
  noterRevocation(d, { type: 'compte', compteId: usagerId, objetId: usagerId });
  for (const campagneId of challengesCollectifs) await recompter(d, campagneId, maintenant);
}

export interface OptionsSuppressionCompte extends OptionsStockage {
  /** Journal du serveur ; par défaut la console (sortie standard). */
  journal?: Pick<Console, 'info'>;
}

/**
 * Suppression du compte par la personne elle-même (Mon espace › Confidentialité). Après la validation, une ligne qui ne
 * contient que des identifiants internes et la date (ni pseudo ni courriel) est écrite dans le journal du serveur : elle
 * permet de réappliquer la suppression si une sauvegarde plus ancienne est restaurée (lib/serveur/journal-suppressions.ts).
 */
export async function supprimerCompte(usagerId: string, options?: OptionsSuppressionCompte): Promise<void> {
  await couperAbonnementStripe(usagerId, options);
  const maintenant = maintenantDe(options);
  const evenement = await stockageDe(options).transaction(async (d) => {
    await retirerCompte(d, usagerId, maintenant);
    return noterEvenement(
      d,
      {
        action: 'compte.supprimer',
        acteurId: usagerId,
        acteurRole: 'membre',
        cibleType: 'compte',
        cibleId: usagerId,
      },
      maintenant,
    );
  });
  (options?.journal ?? console).info(ligneSuppression(evenement));
}
