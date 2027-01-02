/**
 * Adaptateur JSON des dépôts : le fichier historique de RUNAX_DATA_DIR (lib/serveur/stockage.ts).
 *
 * Il reste disponible pour les tests rapides et pour revenir en arrière tant que la bascule vers PostgreSQL
 * n'est pas confirmée (porte G5 du lot A). Les transactions passent une à une : aucun verrou n'est nécessaire.
 * Il applique les mêmes refus d'unicité que les contraintes de la base, pour que les deux adaptateurs
 * se comportent de la même façon.
 */

import { randomUUID } from 'node:crypto';
import { trierEvenements, type EvenementAudit } from '@/lib/domain/audit';
import type { JourActif } from '@/lib/domain/indicateurs';
import { completerDonnees, STATUTS_COURRIEL, type CourrielStocke, type Donnees, type StatutCourriel } from '../modele';
import type { Magasin } from '../stockage';
import { depotsDecritsJson, retirerLignesLiees } from './decrites-json';
import { ErreurConflit, type DepotLimitation, type Depots, type Stockage } from './types';

/** Au-delà de ce nombre de clés, la mémoire est vidée plutôt que de grossir sans fin (rafale de clés différentes). */
const LIMITE_CLES = 10000;

/**
 * Tentatives comptées par la limitation (lib/serveur/limitation.ts), en mémoire : le fichier JSON ne sert qu'un seul
 * processus, et ces lignes ne vivent qu'une heure. Elles ne sont jamais écrites dans le fichier. Elles sont rangées par
 * fichier de données sur l'objet global, comme la file des écritures (lib/serveur/stockage.ts) : Next.js compile ce
 * module en plusieurs exemplaires, et la purge planifiée doit voir les mêmes tentatives que les actions.
 */
const CLE_TENTATIVES = Symbol.for('runax.limitation.tentatives');

/** Un identifiant absent s'écrit null, comme en base : une ligne nouvelle n'est jamais rattachée après coup par sa date. */
const suiviDe = (ligne: { affectationId?: string | null }) => ({ affectationId: ligne.affectationId ?? null });
const suiviEtAccordDe = (ligne: { affectationId?: string | null; consentementId?: string | null }) => ({
  ...suiviDe(ligne),
  consentementId: ligne.consentementId ?? null,
});

function tentativesDuFichier(chemin: string): Map<string, number[]> {
  const porteur = globalThis as unknown as Record<symbol, Map<string, Map<string, number[]>> | undefined>;
  porteur[CLE_TENTATIVES] ??= new Map();
  const parFichier = porteur[CLE_TENTATIVES];
  let tentatives = parFichier.get(chemin);
  if (tentatives === undefined) {
    tentatives = new Map();
    parFichier.set(chemin, tentatives);
  }
  return tentatives;
}

/** Limitation des tentatives sur une table en mémoire (empreinte de la clé → heures des tentatives permises). */
export function limitationEnMemoire(tentatives: Map<string, number[]>): DepotLimitation {
  return {
    async compter(cle, maximum, depuis, instant) {
      if (tentatives.size > LIMITE_CLES) tentatives.clear();
      const recentes = (tentatives.get(cle) ?? []).filter((t) => t > depuis.getTime());
      const permise = recentes.length < maximum;
      if (permise) recentes.push(instant.getTime());
      tentatives.set(cle, recentes);
      return permise;
    },
    async purgerAvant(avant) {
      let retirees = 0;
      for (const [cle, horodatages] of tentatives) {
        const gardees = horodatages.filter((t) => t >= avant.getTime());
        retirees += horodatages.length - gardees.length;
        if (gardees.length === 0) tentatives.delete(cle);
        else tentatives.set(cle, gardees);
      }
      return retirees;
    },
  };
}

function copie<T>(valeur: T): T {
  return structuredClone(valeur);
}

function copieOuNull<T>(valeur: T | undefined): T | null {
  return valeur === undefined ? null : copie(valeur);
}

const OUVERTES = new Set(['proposee', 'active']);

/**
 * Dépôts qui lisent et modifient l'objet de données chargé par le magasin. La limitation des tentatives n'est pas dans le
 * fichier : le stockage lui passe la table en mémoire de son fichier ; sans elle, une table vide propre à cet appel.
 */
export function depotsSurDonnees(d: Donnees, limitation: DepotLimitation = limitationEnMemoire(new Map())): Depots {
  completerDonnees(d);
  d.audit ??= [];
  d.plans ??= [];
  d.coachs ??= [];
  d.affectations ??= [];
  d.programmes ??= [];
  d.jetons ??= [];
  d.courriels ??= [];
  d.consentements ??= [];
  d.decisions ??= [];
  d.avisIncidents ??= [];
  d.profils ??= [];
  d.abonnements ??= [];
  d.evenementsPaiement ??= [];
  d.messagesCoach ??= [];
  const audit = d.audit;
  const plans = d.plans;
  const coachs = d.coachs;
  const affectations = d.affectations;
  const programmes = d.programmes;
  const jetons = d.jetons;
  const courriels = d.courriels;
  const consentements = d.consentements;
  const decisions = d.decisions;
  const avisIncidents = d.avisIncidents;
  const remplacer = <T>(liste: T[], gardes: T[]): number => {
    const retires = liste.length - gardes.length;
    liste.length = 0;
    liste.push(...gardes);
    return retires;
  };

  const sortie = (id: string) => d.sorties.find((s) => s.id === id);
  const commentairesOu = (suspendus: boolean, auteurId?: string) =>
    d.sorties
      .flatMap((s) => s.commentaires)
      .filter((c) => (c.suspenduLe !== null) === suspendus && (auteurId === undefined || c.auteurId === auteurId));
  const sortieExterne = (auteurId: string, source: string, identifiant: string) =>
    d.sorties.find(
      (s) => s.auteurId === auteurId && s.sourceExterne === source && s.identifiantExterne === identifiant,
    );
  const compterParStatut = (liste: readonly CourrielStocke[]): Record<StatutCourriel, number> => {
    const compte = Object.fromEntries(STATUTS_COURRIEL.map((statut) => [statut, 0])) as Record<StatutCourriel, number>;
    for (const c of liste) compte[c.statut]++;
    return compte;
  };

  return {
    usagers: {
      async parId(id) {
        return copieOuNull(d.usagers.find((u) => u.id === id));
      },
      async parIds(ids) {
        const voulus = new Set(ids);
        return d.usagers.filter((u) => voulus.has(u.id)).map(copie);
      },
      async parCourriel(courriel) {
        return copieOuNull(d.usagers.find((u) => u.courriel === courriel));
      },
      async parPseudoNormalise(pseudoNormalise) {
        return copieOuNull(d.usagers.find((u) => u.pseudoNormalise === pseudoNormalise));
      },
      async verrouiller(id) {
        return d.usagers.some((u) => u.id === id);
      },
      async inserer(usager) {
        if (d.usagers.some((u) => u.courriel === usager.courriel)) throw new ErreurConflit('usagers_courriel_key');
        if (d.usagers.some((u) => u.pseudoNormalise === usager.pseudoNormalise)) {
          throw new ErreurConflit('usagers_pseudo_normalise_key');
        }
        d.usagers.push(copie(usager));
      },
      async modifierProfil(id, champs) {
        const usager = d.usagers.find((u) => u.id === id);
        if (!usager) return;
        if (d.usagers.some((u) => u.id !== id && u.pseudoNormalise === champs.pseudoNormalise)) {
          throw new ErreurConflit('usagers_pseudo_normalise_key');
        }
        Object.assign(usager, champs);
      },
      async modifierMotDePasse(id, motDePasse) {
        const usager = d.usagers.find((u) => u.id === id);
        if (usager) usager.motDePasse = motDePasse;
      },
      async marquerCourrielVerifie(id, instant) {
        const usager = d.usagers.find((u) => u.id === id);
        if (usager) usager.courrielVerifieLe = instant;
      },
      async definirCourrielEnAttente(id, courriel, instant) {
        const usager = d.usagers.find((u) => u.id === id);
        if (usager) {
          usager.courrielEnAttente = courriel;
          usager.courrielEnAttenteLe = instant;
        }
      },
      async remplacerCourriel(id, courriel, verifieLe) {
        const usager = d.usagers.find((u) => u.id === id);
        if (!usager) return;
        if (d.usagers.some((u) => u.id !== id && u.courriel === courriel))
          throw new ErreurConflit('usagers_courriel_key');
        usager.courriel = courriel;
        usager.courrielVerifieLe = verifieLe;
        usager.courrielEnAttente = null;
        usager.courrielEnAttenteLe = null;
      },
      async purgerCourrielsEnAttente(avant) {
        let retires = 0;
        for (const usager of d.usagers) {
          if (usager.courrielEnAttenteLe !== null && Date.parse(usager.courrielEnAttenteLe) < avant.getTime()) {
            usager.courrielEnAttente = null;
            usager.courrielEnAttenteLe = null;
            retires++;
          }
        }
        return retires;
      },
      async modifierLangue(id, langue) {
        const usager = d.usagers.find((u) => u.id === id);
        if (usager) usager.langue = langue;
      },
      async compter() {
        return d.usagers.length;
      },
      async identifiants() {
        return d.usagers.map((usager) => usager.id);
      },
      async inscritsDepuis(depuis) {
        return d.usagers
          .filter((usager) => new Date(usager.creeLe) >= depuis)
          .map(({ id, creeLe, courrielVerifieLe }) => ({ id, creeLe, confirme: courrielVerifieLe !== null }));
      },
      async accepterPolitique(id, version, instant) {
        const usager = d.usagers.find((u) => u.id === id);
        if (usager) {
          usager.politiqueVersion = version;
          usager.consentementLe = instant;
        }
      },
      async definirSecondFacteur(id, secret, codes, activeLe, dernierPas) {
        const usager = d.usagers.find((u) => u.id === id);
        if (!usager) return;
        usager.secondFacteurSecret = secret;
        usager.secondFacteurCodes = codes;
        usager.secondFacteurActiveLe = activeLe;
        usager.secondFacteurDernierPas = dernierPas;
      },
      async supprimer(id) {
        d.usagers = d.usagers.filter((u) => u.id !== id);
        retirerLignesLiees(d, 'usagers', new Set([id]));
      },
    },

    sessions: {
      async parEmpreinte(empreinte) {
        return copieOuNull(d.sessions.find((s) => s.empreinte === empreinte));
      },
      async inserer(session) {
        d.sessions.push(copie(session));
      },
      async supprimerParEmpreinte(empreinte) {
        d.sessions = d.sessions.filter((s) => s.empreinte !== empreinte);
      },
      async supprimerExpirees(maintenant) {
        d.sessions = d.sessions.filter((s) => Date.parse(s.expireLe) > maintenant.getTime());
      },
      async supprimerDe(usagerId) {
        d.sessions = d.sessions.filter((s) => s.usagerId !== usagerId);
      },
      async supprimerToutes() {
        const nombre = d.sessions.length;
        d.sessions = [];
        return nombre;
      },
    },

    sorties: {
      async parId(id) {
        return copieOuNull(sortie(id));
      },
      async parIds(ids) {
        const voulus = new Set(ids);
        return d.sorties.filter((s) => voulus.has(s.id)).map(copie);
      },
      async deAuteur(auteurId) {
        return d.sorties.filter((s) => s.auteurId === auteurId).map(copie);
      },
      async deAuteurDepuis(auteurId, jour) {
        return d.sorties.filter((s) => s.auteurId === auteurId && s.date >= jour).map(copie);
      },
      async pourRapportChargeVolumeDe(auteurId) {
        return d.sorties
          .filter((s) => s.auteurId === auteurId && s.origine !== 'strava')
          .map((s) => ({
            id: s.id,
            date: s.date,
            debutLe: s.debutLe,
            distanceM: s.distanceM,
            dureeS: s.dureeS,
            rpe: s.rpe,
            sport: s.sport,
            origine: s.origine,
            distincte: s.distincte,
            empreinteFichier: s.empreinteFichier ?? null,
            creeLe: s.creeLe,
          }));
      },
      async partagees() {
        return d.sorties.filter((s) => s.partage === 'membres' && !s.masquee).map(copie);
      },
      async distancesPartagees(auteurIds, debut, fin) {
        return d.sorties
          .filter((s) => s.partage === 'membres' && !s.masquee && s.origine !== 'strava')
          .filter((s) => auteurIds.includes(s.auteurId) && s.date >= debut && s.date <= fin)
          .map((s) => ({
            id: s.id,
            auteurId: s.auteurId,
            date: s.date,
            debutLe: s.debutLe,
            distanceM: s.distanceM,
            dureeS: s.dureeS,
            sport: s.sport,
            origine: s.origine,
            distincte: s.distincte,
            empreinteFichier: s.empreinteFichier ?? null,
            creeLe: s.creeLe,
            partage: s.partage,
            masquee: s.masquee,
          }));
      },
      async legeresDe(auteurId, debut, fin) {
        return d.sorties
          .filter((s) => s.auteurId === auteurId && s.date >= debut && s.date <= fin)
          .map((s) => ({
            id: s.id,
            date: s.date,
            debutLe: s.debutLe,
            distanceM: s.distanceM,
            dureeS: s.dureeS,
            sport: s.sport,
            terrain: s.terrain,
            origine: s.origine,
            masquee: s.masquee,
            distincte: s.distincte,
            empreinteFichier: s.empreinteFichier ?? null,
            creeLe: s.creeLe,
          }));
      },
      async joursActifs(debut, fin) {
        const jours = new Map<string, JourActif>();
        for (const { auteurId, date, sport, distanceM, origine } of d.sorties) {
          if (origine === 'strava' || date < debut || date > fin) continue;
          const cle = `${date} ${auteurId}`;
          const jour = jours.get(cle) ?? { auteurId, date, courseM: 0 };
          if (sport === 'course') jour.courseM = Math.max(jour.courseM, distanceM);
          jours.set(cle, jour);
        }
        return [...jours.values()];
      },
      async commenteesPar(usagerId) {
        return d.sorties.filter((s) => s.commentaires.some((c) => c.auteurId === usagerId)).map(copie);
      },
      async salueesPar(usagerId) {
        return d.sorties.filter((s) => s.bravos.includes(usagerId)).map(copie);
      },
      async inserer(nouvelle) {
        if (
          nouvelle.empreinteFichier &&
          d.sorties.some(
            (sortie) => sortie.auteurId === nouvelle.auteurId && sortie.empreinteFichier === nouvelle.empreinteFichier,
          )
        ) {
          throw new ErreurConflit('sorties_empreinte_auteur_idx');
        }
        if (nouvelle.sourceExterne !== null && nouvelle.identifiantExterne !== null) {
          const { auteurId, sourceExterne, identifiantExterne } = nouvelle;
          if (sortieExterne(auteurId, sourceExterne, identifiantExterne)) {
            throw new ErreurConflit('sorties_source_externe_idx');
          }
        }
        d.sorties.push({ ...copie(nouvelle), ...suiviDe(nouvelle), accordsNotes: nouvelle.accordsNotes ?? null });
      },
      async modifier(id, champs) {
        const s = sortie(id);
        if (s) Object.assign(s, champs);
      },
      async definirPartage(id, partage, partageLe) {
        const s = sortie(id);
        if (s) Object.assign(s, { partage, partageLe });
      },
      async definirMasquee(id, masquee) {
        const s = sortie(id);
        if (s) s.masquee = masquee;
      },
      async definirTrace(id, trace) {
        const s = sortie(id);
        if (s) {
          s.traceGps = trace;
          s.traceMasquee = false;
        }
      },
      async definirPassages(id, passages) {
        const s = sortie(id);
        if (s) s.passages = passages ?? null;
      },
      async definirDistincte(id, distincte) {
        const s = sortie(id);
        if (s) s.distincte = distincte;
      },
      async parIdentifiantExterne(auteurId, source, identifiant) {
        return copieOuNull(sortieExterne(auteurId, source, identifiant));
      },
      async supprimer(id) {
        d.sorties = d.sorties.filter((s) => s.id !== id);
        retirerLignesLiees(d, 'sorties', new Set([id]));
      },
      async supprimerDeAuteur(auteurId) {
        const ids = new Set(d.sorties.filter((s) => s.auteurId === auteurId).map((s) => s.id));
        d.sorties = d.sorties.filter((s) => s.auteurId !== auteurId);
        retirerLignesLiees(d, 'sorties', ids);
      },
      async ajouterBravo(sortieId, usagerId) {
        const s = sortie(sortieId);
        if (s && !s.bravos.includes(usagerId)) s.bravos.push(usagerId);
      },
      async retirerBravo(sortieId, usagerId) {
        const s = sortie(sortieId);
        if (s) s.bravos = s.bravos.filter((id) => id !== usagerId);
      },
      async ajouterCommentaire(sortieId, commentaire) {
        sortie(sortieId)?.commentaires.push(copie(commentaire));
      },
      async supprimerCommentaire(sortieId, commentaireId) {
        const s = sortie(sortieId);
        if (s) s.commentaires = s.commentaires.filter((c) => c.id !== commentaireId);
      },
      async definirCommentaireMasque(sortieId, commentaireId, masque) {
        const c = sortie(sortieId)?.commentaires.find((x) => x.id === commentaireId);
        if (c) c.masque = masque;
      },
      async compterCommentaires({ suspendus, auteurId }) {
        return commentairesOu(suspendus, auteurId).length;
      },
      async suspendreCommentaires(suspenduLe) {
        const trouves = commentairesOu(false);
        for (const c of trouves) c.suspenduLe = suspenduLe;
        return trouves.length;
      },
      async remettreCommentairesDe(usagerId) {
        const trouves = commentairesOu(true, usagerId);
        for (const c of trouves) c.suspenduLe = null;
        return trouves.length;
      },
      async supprimerCommentairesSuspendusDe(usagerId) {
        const effaces = new Set(commentairesOu(true, usagerId));
        for (const s of d.sorties) s.commentaires = s.commentaires.filter((c) => !effaces.has(c));
        return [...effaces].map((c) => c.id);
      },
      async retirerReactionsDe(usagerId) {
        for (const s of d.sorties) {
          s.bravos = s.bravos.filter((id) => id !== usagerId);
          s.commentaires = s.commentaires.filter((c) => c.auteurId !== usagerId);
        }
      },
      async effacerDonneesSante(auteurId) {
        for (const s of d.sorties) {
          if (s.auteurId !== auteurId) continue;
          s.fcMoyenne = null;
          s.fcMax = null;
          if (s.tours) {
            s.tours = { v: 1, items: s.tours.items.map((tour) => ({ ...tour, fcMoyenne: null })) };
          }
        }
      },
    },

    blocages: {
      async deAuteur(auteurId) {
        return d.blocages.filter((b) => b.auteurId === auteurId).map(copie);
      },
      async impliquant(usagerId) {
        return d.blocages.filter((b) => b.auteurId === usagerId || b.cibleId === usagerId).map(copie);
      },
      async existe(auteurId, cibleId) {
        return d.blocages.some((b) => b.auteurId === auteurId && b.cibleId === cibleId);
      },
      async inserer(blocage) {
        if (d.blocages.some((b) => b.auteurId === blocage.auteurId && b.cibleId === blocage.cibleId)) return;
        d.blocages.push(copie(blocage));
      },
      async supprimer(auteurId, cibleId) {
        d.blocages = d.blocages.filter((b) => !(b.auteurId === auteurId && b.cibleId === cibleId));
      },
      async supprimerImpliquant(usagerId) {
        d.blocages = d.blocages.filter((b) => b.auteurId !== usagerId && b.cibleId !== usagerId);
      },
    },

    signalements: {
      async tous() {
        return d.signalements.map(copie);
      },
      async parId(id) {
        return copieOuNull(d.signalements.find((g) => g.id === id));
      },
      async envoyesPar(usagerId) {
        return d.signalements.filter((g) => g.signaleParId === usagerId).map(copie);
      },
      async sortiesSignalees(sortieIds) {
        const voulues = new Set(sortieIds);
        const signalees = new Set<string>();
        for (const g of d.signalements) {
          if (g.statut !== 'ouvert') continue;
          const visee = g.cibleType === 'sortie' ? g.cibleId : g.cibleType === 'commentaire' ? g.sortieId : null;
          if (visee !== null && voulues.has(visee)) signalees.add(visee);
        }
        return signalees;
      },
      async commentairesSignales(commentaireIds) {
        const voulus = new Set(commentaireIds);
        const vises = d.signalements.filter((g) => g.statut === 'ouvert' && g.cibleType === 'commentaire');
        return new Set(vises.map((g) => g.cibleId).filter((id) => voulus.has(id)));
      },
      async insererSiNouveau(signalement) {
        const existant = d.signalements.some(
          (g) =>
            g.signaleParId !== null &&
            g.signaleParId === signalement.signaleParId &&
            g.cibleType === signalement.cibleType &&
            g.cibleId === signalement.cibleId &&
            g.statut === 'ouvert',
        );
        if (existant) return false;
        d.signalements.push(copie(signalement));
        return true;
      },
      async fermer(id, statut, fermeLe) {
        const g = d.signalements.find((x) => x.id === id);
        if (!g || g.statut !== 'ouvert') return;
        g.statut = statut;
        g.fermeLe = fermeLe;
      },
      async fermerOuvertsSur(cibleType, cibleId, statut, fermeLe) {
        let nombre = 0;
        for (const g of d.signalements) {
          if (g.statut !== 'ouvert' || g.cibleType !== cibleType || g.cibleId !== cibleId) continue;
          g.statut = statut;
          g.fermeLe = fermeLe;
          nombre++;
        }
        return nombre;
      },
      async marquerCiblesSupprimees(cibles) {
        const membres = new Set(cibles.membres ?? []);
        const sorties = new Set(cibles.sorties ?? []);
        const commentaires = new Set(cibles.commentaires ?? []);
        const clubs = new Set(cibles.clubs ?? []);
        const challenges = new Set(cibles.challenges ?? []);
        const evenements = new Set(cibles.evenements ?? []);
        const publications = new Set(cibles.publications ?? []);
        for (const g of d.signalements) {
          const disparu =
            (g.cibleType === 'membre' && membres.has(g.cibleId)) ||
            (g.cibleType === 'sortie' && sorties.has(g.cibleId)) ||
            (g.cibleType === 'commentaire' && commentaires.has(g.cibleId)) ||
            (g.cibleType === 'club' && clubs.has(g.cibleId)) ||
            (g.cibleType === 'challenge' && challenges.has(g.cibleId)) ||
            (g.cibleType === 'evenement' && evenements.has(g.cibleId)) ||
            (g.cibleType === 'publication' && publications.has(g.cibleId));
          if (disparu) g.cibleSupprimee = true;
        }
      },
      async supprimerEnvoyesPar(usagerId) {
        d.signalements = d.signalements.filter((g) => g.signaleParId !== usagerId);
      },
      async purgerFermesAvant(avant) {
        const avantPurge = d.signalements.length;
        d.signalements = d.signalements.filter(
          (g) => g.statut === 'ouvert' || g.fermeLe === null || Date.parse(g.fermeLe) >= avant.getTime(),
        );
        return avantPurge - d.signalements.length;
      },
    },

    audit: {
      async inserer(evenement: EvenementAudit) {
        audit.push(copie(evenement));
      },
      async recents(limite) {
        return trierEvenements(audit).slice(0, limite).map(copie);
      },
      async suppressionsDeComptes() {
        return trierEvenements(audit.filter((e) => e.action === 'compte.supprimer'))
          .reverse()
          .map(copie);
      },
      async purgerAvant(avant) {
        return remplacer(
          audit,
          audit.filter((e) => Date.parse(e.creeLe) >= avant.getTime()),
        );
      },
    },

    plans: {
      async de(usagerId) {
        return plans.filter((p) => p.usagerId === usagerId).map(copie);
      },
      async parIdDe(usagerId, planId) {
        return copieOuNull(plans.find((p) => p.id === planId && p.usagerId === usagerId));
      },
      async compterDe(usagerId) {
        return plans.filter((p) => p.usagerId === usagerId).length;
      },
      async inserer(plan) {
        plans.push({ ...copie(plan), ...suiviDe(plan) });
      },
      async modifier(id, champs) {
        const plan = plans.find((p) => p.id === id);
        if (plan) Object.assign(plan, copie(champs));
      },
      async supprimer(id) {
        const index = plans.findIndex((p) => p.id === id);
        if (index >= 0) plans.splice(index, 1);
        retirerLignesLiees(d, 'plans', new Set([id]));
      },
      async supprimerDe(usagerId) {
        const gardes = plans.filter((p) => p.usagerId !== usagerId);
        const retires = new Set(plans.filter((p) => p.usagerId === usagerId).map((p) => p.id));
        plans.length = 0;
        plans.push(...gardes);
        retirerLignesLiees(d, 'plans', retires);
      },
    },

    coachs: {
      async parUsager(usagerId) {
        return copieOuNull(coachs.find((c) => c.usagerId === usagerId));
      },
      async tous() {
        return coachs.map(copie);
      },
      async inserer(coach) {
        if (coachs.some((c) => c.usagerId === coach.usagerId)) return false;
        coachs.push(copie(coach));
        return true;
      },
      async supprimer(usagerId) {
        const index = coachs.findIndex((c) => c.usagerId === usagerId);
        if (index >= 0) coachs.splice(index, 1);
      },
    },

    affectations: {
      async parId(id) {
        return copieOuNull(affectations.find((a) => a.id === id));
      },
      async toutes() {
        return affectations.map(copie);
      },
      async deAthlete(athleteId) {
        return affectations.filter((a) => a.athleteId === athleteId).map(copie);
      },
      async deCoach(coachId) {
        return affectations.filter((a) => a.coachId === coachId).map(copie);
      },
      async impliquant(usagerId) {
        return affectations.filter((a) => a.coachId === usagerId || a.athleteId === usagerId).map(copie);
      },
      async inserer(affectation) {
        const dejaOuverte = affectations.some((a) => a.athleteId === affectation.athleteId && OUVERTES.has(a.statut));
        if (OUVERTES.has(affectation.statut) && dejaOuverte) {
          throw new ErreurConflit('affectations_une_ouverte_par_athlete');
        }
        affectations.push(copie(affectation));
      },
      async modifier(id, champs) {
        const affectation = affectations.find((a) => a.id === id);
        if (!affectation) return;
        if (champs.statut !== undefined && OUVERTES.has(champs.statut)) {
          const autre = affectations.some(
            (a) => a.id !== id && a.athleteId === affectation.athleteId && OUVERTES.has(a.statut),
          );
          if (autre) throw new ErreurConflit('affectations_une_ouverte_par_athlete');
        }
        Object.assign(affectation, champs);
      },
      async supprimerImpliquant(usagerId) {
        const gardees = affectations.filter((a) => a.coachId !== usagerId && a.athleteId !== usagerId);
        affectations.length = 0;
        affectations.push(...gardees);
      },
    },

    programmes: {
      async parId(id) {
        return copieOuNull(programmes.find((p) => p.id === id));
      },
      async dePaire(coachId, athleteId) {
        return programmes.filter((p) => p.coachId === coachId && p.athleteId === athleteId).map(copie);
      },
      async pourAthlete(athleteId) {
        return programmes.filter((p) => p.athleteId === athleteId).map(copie);
      },
      async deCoach(coachId) {
        return programmes.filter((p) => p.coachId === coachId).map(copie);
      },
      async impliquant(usagerId) {
        return programmes.filter((p) => p.coachId === usagerId || p.athleteId === usagerId).map(copie);
      },
      async inserer(programme) {
        programmes.push({ ...copie(programme), ...suiviDe(programme) });
      },
      async modifier(id, champs) {
        const programme = programmes.find((p) => p.id === id);
        if (programme) Object.assign(programme, champs);
      },
      async archiverPubliesDePaire(coachId, athleteId, instant) {
        for (const p of programmes) {
          if (p.coachId === coachId && p.athleteId === athleteId && p.statut === 'publie') {
            p.statut = 'archive';
            p.modifieLe = instant;
          }
        }
      },
      async supprimerImpliquant(usagerId) {
        const gardes = programmes.filter((p) => p.coachId !== usagerId && p.athleteId !== usagerId);
        programmes.length = 0;
        programmes.push(...gardes);
      },
    },

    jetons: {
      async parEmpreinte(empreinte) {
        return copieOuNull(jetons.find((j) => j.empreinte === empreinte));
      },
      async inserer(jeton) {
        if (jetons.some((j) => j.empreinte === jeton.empreinte)) throw new ErreurConflit('jetons_pkey');
        jetons.push(copie(jeton));
      },
      async marquerUtilise(empreinte, instant) {
        const jeton = jetons.find((j) => j.empreinte === empreinte);
        if (jeton) jeton.utiliseLe = instant;
      },
      async supprimer(empreinte) {
        remplacer(
          jetons,
          jetons.filter((j) => j.empreinte !== empreinte),
        );
      },
      async supprimerNonUtilises(usagerId, type, creesApres) {
        const limite = creesApres === undefined ? null : Date.parse(creesApres);
        remplacer(
          jetons,
          jetons.filter(
            (j) =>
              j.usagerId !== usagerId ||
              j.type !== type ||
              j.utiliseLe !== null ||
              (limite !== null && Date.parse(j.creeLe) <= limite),
          ),
        );
      },
      async reservations(courriel, maintenant) {
        const ids = jetons
          .filter(
            (j) =>
              j.courrielARetablir === courriel && j.utiliseLe === null && Date.parse(j.expireLe) > maintenant.getTime(),
          )
          .map((j) => j.usagerId);
        return [...new Set(ids)];
      },
      async de(usagerId) {
        return jetons
          .filter((j) => j.usagerId === usagerId)
          .sort(
            (a, b) =>
              Date.parse(a.creeLe) - Date.parse(b.creeLe) ||
              (a.empreinte < b.empreinte ? -1 : a.empreinte > b.empreinte ? 1 : 0),
          )
          .map(copie);
      },
      async supprimerDe(usagerId) {
        remplacer(
          jetons,
          jetons.filter((j) => j.usagerId !== usagerId),
        );
      },
      async purgerExpires(avant) {
        return remplacer(
          jetons,
          jetons.filter((j) => Date.parse(j.expireLe) >= avant.getTime()),
        );
      },
    },

    courriels: {
      async parId(id) {
        return copieOuNull(courriels.find((c) => c.id === id));
      },
      async inserer(courriel) {
        if (courriels.some((c) => c.id === courriel.id)) throw new ErreurConflit('courriels_pkey');
        courriels.push(copie(courriel));
      },
      async modifier(id, champs) {
        const courriel = courriels.find((c) => c.id === id);
        if (!courriel) return;
        for (const [cle, valeur] of Object.entries(champs)) {
          if (valeur !== undefined) Object.assign(courriel, { [cle]: valeur });
        }
      },
      async prochain(maintenant, repriseAvant) {
        const dus = courriels.filter(
          (c) =>
            (c.statut === 'en-attente' && Date.parse(c.aEnvoyerLe) <= maintenant.getTime()) ||
            (c.statut === 'en-cours' &&
              c.verrouilleLe !== null &&
              Date.parse(c.verrouilleLe) <= repriseAvant.getTime()),
        );
        // Le plus ancien dû d'abord ; à échéance égale, l'ordre d'insertion (tri stable).
        dus.sort((a, b) => Date.parse(a.aEnvoyerLe) - Date.parse(b.aEnvoyerLe));
        return copieOuNull(dus[0]);
      },
      async compterDepuis(usagerId, modele, depuis) {
        return courriels.filter(
          (c) => c.usagerId === usagerId && c.modele === modele && Date.parse(c.creeLe) >= depuis.getTime(),
        ).length;
      },
      async de(usagerId) {
        return courriels.filter((c) => c.usagerId === usagerId).map(copie);
      },
      async avisDeChangementVers(courriel) {
        return [
          ...new Set(
            courriels
              .filter((c) => c.modele === 'adresse-modifiee' && c.destinataire === courriel)
              .map((c) => c.usagerId),
          ),
        ];
      },
      async compterParStatut() {
        return compterParStatut(courriels);
      },
      async mettreEnFileAvis({ avisId, usagerIds, creeLe, perimeLe }) {
        // Même règle que la clé étrangère de la base : le message renvoie à un avis qui existe.
        if (!avisIncidents.some((a) => a.id === avisId)) {
          throw new Error('Avis d’incident absent : clé étrangère courriels_avis_id_fkey.');
        }
        const voulus = usagerIds === null ? null : new Set(usagerIds);
        let nombre = 0;
        for (const usager of d.usagers) {
          if (voulus !== null && !voulus.has(usager.id)) continue;
          courriels.push({
            id: randomUUID(),
            modele: 'avis-incident',
            usagerId: usager.id,
            creeLe,
            aEnvoyerLe: creeLe,
            perimeLe,
            statut: 'en-attente',
            tentatives: 0,
            verrouilleLe: null,
            traiteLe: null,
            erreur: null,
            destinataire: null,
            avisId,
          });
          nombre++;
        }
        return nombre;
      },
      async bilanAvis(avisId) {
        return compterParStatut(courriels.filter((c) => c.avisId === avisId));
      },
      async supprimerDe(usagerId) {
        remplacer(
          courriels,
          courriels.filter((c) => c.usagerId !== usagerId),
        );
      },
      async purgerTraites(avant) {
        return remplacer(
          courriels,
          courriels.filter(
            (c) =>
              c.statut === 'en-attente' ||
              c.statut === 'en-cours' ||
              Date.parse(c.traiteLe ?? c.creeLe) >= avant.getTime(),
          ),
        );
      },
    },

    consentements: {
      async de(usagerId) {
        return consentements.filter((c) => c.usagerId === usagerId).map(copie);
      },
      async inserer(consentement) {
        if (consentements.some((c) => c.id === consentement.id)) throw new ErreurConflit('consentements_pkey');
        // Même règle que l'index unique partiel de la base : un seul accord actif par personne et par type.
        if (
          consentement.retireLe === null &&
          consentements.some(
            (c) => c.usagerId === consentement.usagerId && c.type === consentement.type && c.retireLe === null,
          )
        ) {
          throw new ErreurConflit('consentements_actif_unique');
        }
        consentements.push(copie(consentement));
      },
      async retirer(usagerId, type, retireLe, causeFin = null) {
        let nombre = 0;
        for (const c of consentements) {
          if (c.usagerId !== usagerId || c.type !== type || c.retireLe !== null) continue;
          c.retireLe = retireLe;
          c.causeFin = causeFin;
          nombre++;
        }
        return nombre;
      },
      async supprimerDe(usagerId) {
        remplacer(
          consentements,
          consentements.filter((c) => c.usagerId !== usagerId),
        );
      },
    },

    decisions: {
      async parId(id) {
        return copieOuNull(decisions.find((x) => x.id === id));
      },
      async deAuteur(auteurId) {
        return decisions.filter((x) => x.auteurId === auteurId).map(copie);
      },
      async enVigueurSur(cibleType, cibleId) {
        return copieOuNull(
          decisions.find((x) => x.cibleType === cibleType && x.cibleId === cibleId && x.etat === 'en-vigueur'),
        );
      },
      async contestationsOuvertes() {
        return decisions
          .map((decision, rang) => ({ decision, rang }))
          .filter(({ decision }) => decision.contestation === 'ouverte')
          .sort((a, b) => (a.decision.contesteLe ?? '').localeCompare(b.decision.contesteLe ?? '') || a.rang - b.rang)
          .map(({ decision }) => copie(decision));
      },
      async pseudosRetires() {
        return decisions.filter((x) => x.pseudoRemplace && x.etat === 'en-vigueur').map((x) => x.ancienPseudo);
      },
      async inserer(decision) {
        if (decisions.some((x) => x.id === decision.id)) throw new ErreurConflit('decisions_moderation_pkey');
        // Même règle que l'index unique partiel de la base : une seule décision en vigueur par contenu. Un profil peut
        // en porter plusieurs (migration 0007).
        if (
          decision.etat === 'en-vigueur' &&
          decision.cibleType !== 'membre' &&
          decisions.some(
            (x) => x.cibleType === decision.cibleType && x.cibleId === decision.cibleId && x.etat === 'en-vigueur',
          )
        ) {
          throw new ErreurConflit('decisions_une_en_vigueur_par_cible');
        }
        decisions.push(copie(decision));
      },
      async modifier(id, champs) {
        const decision = decisions.find((x) => x.id === id);
        if (!decision) return;
        for (const [cle, valeur] of Object.entries(champs)) {
          if (valeur !== undefined) Object.assign(decision, { [cle]: valeur });
        }
      },
      async supprimerDeAuteur(auteurId) {
        remplacer(
          decisions,
          decisions.filter((x) => x.auteurId !== auteurId),
        );
      },
      async purgerLeveesAvant(avant) {
        return remplacer(
          decisions,
          decisions.filter(
            (x) =>
              x.etat !== 'levee' ||
              x.contestation === 'ouverte' ||
              x.leveeLe === null ||
              Date.parse(x.leveeLe) >= avant.getTime(),
          ),
        );
      },
      async effacerPresentationsNonContesteesAvant(avant) {
        let nombre = 0;
        for (const x of decisions) {
          if (
            x.presentationRetiree &&
            x.contestation === 'aucune' &&
            x.anciennePresentation !== '' &&
            Date.parse(x.decideLe) < avant.getTime()
          ) {
            x.anciennePresentation = '';
            nombre++;
          }
        }
        return nombre;
      },
    },

    avisIncidents: {
      async parId(id) {
        return copieOuNull(avisIncidents.find((a) => a.id === id));
      },
      async inserer(avis) {
        if (avisIncidents.some((a) => a.id === avis.id)) throw new ErreurConflit('avis_incidents_pkey');
        avisIncidents.push(copie(avis));
      },
      async marquerEnvoye(id, envoyeLe, nombre) {
        const avis = avisIncidents.find((a) => a.id === id);
        if (!avis) return;
        avis.statut = 'envoye';
        avis.envoyeLe = envoyeLe;
        avis.nombre = nombre;
        avis.destinataires = [];
      },
      async supprimer(id) {
        remplacer(
          avisIncidents,
          avisIncidents.filter((a) => a.id !== id),
        );
        // Comme la clé étrangère de la base (ON DELETE CASCADE) : les messages de l'avis partent avec lui.
        remplacer(
          courriels,
          courriels.filter((c) => c.avisId !== id),
        );
      },
      async recents(limite) {
        return avisIncidents
          .map((avis, rang) => ({ avis, rang }))
          .sort((a, b) => b.avis.creeLe.localeCompare(a.avis.creeLe) || b.rang - a.rang)
          .slice(0, limite)
          .map(({ avis }) => copie(avis));
      },
      async purger(brouillonsAvant, envoyesAvant) {
        const retires = new Set(
          avisIncidents
            .filter((a) =>
              a.statut === 'brouillon'
                ? Date.parse(a.creeLe) < brouillonsAvant.getTime()
                : a.envoyeLe !== null && Date.parse(a.envoyeLe) < envoyesAvant.getTime(),
            )
            .map((a) => a.id),
        );
        if (retires.size === 0) return 0;
        remplacer(
          courriels,
          courriels.filter((c) => c.avisId === null || !retires.has(c.avisId)),
        );
        return remplacer(
          avisIncidents,
          avisIncidents.filter((a) => !retires.has(a.id)),
        );
      },
    },

    profils: {
      async de(usagerId) {
        const profil = copieOuNull(d.profils?.find((p) => p.usagerId === usagerId));
        if (profil) profil.modulesTermines ??= '';
        return profil;
      },
      async dePlusieurs(ids) {
        const voulus = new Set(ids);
        return (d.profils ?? [])
          .filter((p) => voulus.has(p.usagerId))
          .map(copie)
          .map((profil) => {
            profil.modulesTermines ??= '';
            return profil;
          });
      },
      async enregistrer(profil) {
        const liste = d.profils ?? [];
        const rang = liste.findIndex((p) => p.usagerId === profil.usagerId);
        if (rang === -1) liste.push(copie(profil));
        else liste[rang] = copie(profil);
        d.profils = liste;
      },
      async supprimerDe(usagerId) {
        d.profils = (d.profils ?? []).filter((p) => p.usagerId !== usagerId);
      },
    },

    abonnements: {
      async de(usagerId) {
        return copieOuNull(d.abonnements?.find((a) => a.usagerId === usagerId));
      },
      async parClient(clientStripe) {
        return copieOuNull(d.abonnements?.find((a) => a.clientStripe === clientStripe));
      },
      async enregistrer(abonnement) {
        const liste = d.abonnements ?? [];
        if (
          abonnement.clientStripe !== null &&
          liste.some((a) => a.usagerId !== abonnement.usagerId && a.clientStripe === abonnement.clientStripe)
        ) {
          throw new ErreurConflit('abonnements_client_stripe_key');
        }
        const rang = liste.findIndex((a) => a.usagerId === abonnement.usagerId);
        const ligne = {
          ...abonnement,
          forfait: abonnement.forfait ?? (abonnement.statut === 'aucun' ? 'free' : 'human-coach'),
        };
        if (rang === -1) liste.push(copie(ligne));
        else liste[rang] = copie(ligne);
        d.abonnements = liste;
      },
      async lister() {
        return (d.abonnements ?? []).map(copie);
      },
      async supprimerDe(usagerId) {
        d.abonnements = (d.abonnements ?? []).filter((a) => a.usagerId !== usagerId);
      },
    },

    evenementsPaiement: {
      async noter(evenement) {
        const liste = d.evenementsPaiement ?? [];
        if (liste.some((e) => e.id === evenement.id)) return false;
        liste.push(copie(evenement));
        d.evenementsPaiement = liste;
        return true;
      },
      async purgerAvant(avant) {
        const liste = d.evenementsPaiement ?? [];
        d.evenementsPaiement = liste.filter((e) => Date.parse(e.recuLe) >= avant.getTime());
        return liste.length - d.evenementsPaiement.length;
      },
    },

    messagesCoach: {
      async duFil(athleteId, coachId) {
        return (d.messagesCoach ?? []).filter((m) => m.athleteId === athleteId && m.coachId === coachId).map(copie);
      },
      async deAuteur(auteurId) {
        return (d.messagesCoach ?? []).filter((m) => m.auteurId === auteurId).map(copie);
      },
      async recents(limite) {
        return (d.messagesCoach ?? [])
          .map((message, rang) => ({ message, rang }))
          .sort((a, b) => b.message.creeLe.localeCompare(a.message.creeLe) || b.rang - a.rang)
          .slice(0, limite)
          .map(({ message }) => copie(message));
      },
      async inserer(message) {
        const liste = d.messagesCoach ?? [];
        if (liste.some((m) => m.id === message.id)) throw new ErreurConflit('messages_coach_pkey');
        liste.push({ ...copie(message), ...suiviEtAccordDe(message) });
        d.messagesCoach = liste;
      },
      async supprimerAutomatiques(athleteId, codes) {
        d.messagesCoach = (d.messagesCoach ?? []).filter(
          (m) => !(m.athleteId === athleteId && m.alerteCode !== null && codes.includes(m.alerteCode)),
        );
      },
      async supprimerDe(usagerId) {
        d.messagesCoach = (d.messagesCoach ?? []).filter(
          (m) => m.athleteId !== usagerId && m.coachId !== usagerId && m.auteurId !== usagerId,
        );
      },
    },

    synthesesHebdo: {
      async de(usagerId, fin) {
        return copieOuNull((d.synthesesHebdo ?? []).find((s) => s.usagerId === usagerId && s.fin === fin));
      },
      async deUsager(usagerId) {
        return (d.synthesesHebdo ?? []).filter((s) => s.usagerId === usagerId).map(copie);
      },
      async enregistrer(synthese) {
        const liste = d.synthesesHebdo ?? [];
        const index = liste.findIndex((s) => s.usagerId === synthese.usagerId && s.fin === synthese.fin);
        if (index >= 0) liste[index] = copie(synthese);
        else liste.push(copie(synthese));
        d.synthesesHebdo = liste;
      },
      async aActualiser(depuis, limite) {
        const suivis = new Set([
          ...(d.affectations ?? []).filter((a) => a.statut === 'active').map((a) => a.athleteId),
          ...(d.preferencesRappels ?? []).filter((p) => p.actif).map((p) => p.usagerId),
        ]);
        const derniers = new Map<string, number>();
        for (const { usagerId, calculeLe } of d.synthesesHebdo ?? []) {
          derniers.set(usagerId, Math.max(derniers.get(usagerId) ?? 0, Date.parse(calculeLe)));
        }
        const dernier = (id: string) => derniers.get(id) ?? 0;
        // Le tri garde l'ordre des comptes à date égale, comme la base.
        return d.usagers
          .map((u) => u.id)
          .filter((id) => suivis.has(id) && dernier(id) <= depuis.getTime())
          .sort((a, b) => dernier(a) - dernier(b))
          .slice(0, limite);
      },
      async purgerAvant(avant) {
        const liste = d.synthesesHebdo ?? [];
        d.synthesesHebdo = liste.filter((s) => Date.parse(s.calculeLe) >= avant.getTime());
        return liste.length - d.synthesesHebdo.length;
      },
      async supprimerDe(usagerId) {
        d.synthesesHebdo = (d.synthesesHebdo ?? []).filter((s) => s.usagerId !== usagerId);
      },
    },

    alertesSuivi: {
      async de(id) {
        return copieOuNull((d.alertesSuivi ?? []).find((a) => a.id === id));
      },
      async deAthlete(athleteId) {
        return (d.alertesSuivi ?? []).filter((a) => a.athleteId === athleteId).map(copie);
      },
      async ouvertes() {
        return (d.alertesSuivi ?? [])
          .filter((a) => a.statut === 'detectee' || a.statut === 'a_valider_coach')
          .map(copie);
      },
      async inserer(alerte) {
        const liste = d.alertesSuivi ?? [];
        const ouverte = liste.some(
          (a) =>
            a.athleteId === alerte.athleteId &&
            a.code === alerte.code &&
            a.fenetreFin === alerte.fenetreFin &&
            (a.affectationId ?? null) === (alerte.affectationId ?? null) &&
            (a.consentementId ?? null) === (alerte.consentementId ?? null) &&
            (a.statut === 'detectee' || a.statut === 'a_valider_coach'),
        );
        if (liste.some((a) => a.id === alerte.id) || ouverte) throw new ErreurConflit('alertes_suivi_ouverte_key');
        liste.push({ ...copie(alerte), ...suiviEtAccordDe(alerte) });
        d.alertesSuivi = liste;
      },
      async decider(id, statut, decideeLe, motifDecision = null) {
        const alerte = (d.alertesSuivi ?? []).find((a) => a.id === id);
        if (!alerte || (alerte.statut !== 'detectee' && alerte.statut !== 'a_valider_coach')) return false;
        alerte.statut = statut;
        alerte.decideeLe = decideeLe;
        alerte.motifDecision = motifDecision;
        return true;
      },
      async promouvoir(id) {
        const alerte = (d.alertesSuivi ?? []).find((a) => a.id === id);
        if (alerte?.statut === 'detectee') alerte.statut = 'a_valider_coach';
      },
      async rendreDetectees(athleteId) {
        for (const alerte of d.alertesSuivi ?? []) {
          if (alerte.athleteId === athleteId && alerte.statut === 'a_valider_coach') alerte.statut = 'detectee';
        }
      },
      async supprimerCodes(athleteId, codes) {
        d.alertesSuivi = (d.alertesSuivi ?? []).filter((a) => !(a.athleteId === athleteId && codes.includes(a.code)));
      },
      async purgerAvant(avant) {
        const liste = d.alertesSuivi ?? [];
        d.alertesSuivi = liste.filter((a) => Date.parse(a.detecteeLe) >= avant.getTime());
        return liste.length - d.alertesSuivi.length;
      },
      async supprimerDe(usagerId) {
        d.alertesSuivi = (d.alertesSuivi ?? []).filter((a) => a.athleteId !== usagerId);
      },
    },

    preferencesRappels: {
      async de(usagerId) {
        return copieOuNull((d.preferencesRappels ?? []).find((p) => p.usagerId === usagerId));
      },
      async enregistrer(preference) {
        const liste = d.preferencesRappels ?? [];
        const index = liste.findIndex((p) => p.usagerId === preference.usagerId);
        if (index >= 0) liste[index] = copie(preference);
        else liste.push(copie(preference));
        d.preferencesRappels = liste;
      },
      async supprimerDe(usagerId) {
        d.preferencesRappels = (d.preferencesRappels ?? []).filter((p) => p.usagerId !== usagerId);
      },
    },

    rappelsEnvoyes: {
      async deUsager(usagerId) {
        return (d.rappelsEnvoyes ?? []).filter((r) => r.usagerId === usagerId).map(copie);
      },
      async dernier(usagerId) {
        const siens = (d.rappelsEnvoyes ?? []).filter((r) => r.usagerId === usagerId);
        return copieOuNull(siens.at(-1));
      },
      async inserer(rappel) {
        const liste = d.rappelsEnvoyes ?? [];
        if (liste.some((r) => r.id === rappel.id)) throw new ErreurConflit('rappels_envoyes_pkey');
        liste.push(copie(rappel));
        d.rappelsEnvoyes = liste;
      },
      async marquerLu(id, luLe) {
        const rappel = (d.rappelsEnvoyes ?? []).find((r) => r.id === id);
        if (rappel && rappel.luLe === null) rappel.luLe = luLe;
      },
      async purgerAvant(avant) {
        const liste = d.rappelsEnvoyes ?? [];
        d.rappelsEnvoyes = liste.filter((r) => Date.parse(r.creeLe) >= avant.getTime());
        return liste.length - d.rappelsEnvoyes.length;
      },
      async supprimerDe(usagerId) {
        d.rappelsEnvoyes = (d.rappelsEnvoyes ?? []).filter((r) => r.usagerId !== usagerId);
      },
    },

    bilansRecuperation: {
      async de(athleteId, dateBilan) {
        return copieOuNull(
          (d.bilansRecuperation ?? []).find((b) => b.athleteId === athleteId && b.dateBilan === dateBilan),
        );
      },
      async deAthlete(athleteId) {
        return (d.bilansRecuperation ?? []).filter((b) => b.athleteId === athleteId).map(copie);
      },
      async enregistrer(bilan) {
        const liste = d.bilansRecuperation ?? [];
        const index = liste.findIndex((b) => b.athleteId === bilan.athleteId && b.dateBilan === bilan.dateBilan);
        if (index >= 0) liste[index] = { ...copie(bilan), ...suiviEtAccordDe(bilan) };
        else liste.push({ ...copie(bilan), ...suiviEtAccordDe(bilan) });
        d.bilansRecuperation = liste;
      },
      async supprimerDe(athleteId) {
        d.bilansRecuperation = (d.bilansRecuperation ?? []).filter((b) => b.athleteId !== athleteId);
      },
    },

    social: depotSocialJson(d),

    ...depotsDecritsJson(d),

    limitation,
  };
}

function depotSocialJson(d: Donnees): Depots['social'] {
  const conflit = (contrainte: string) => {
    throw new ErreurConflit(contrainte);
  };
  const evenementsDuClub = (clubId: string) =>
    new Set((d.evenementsSportifs ?? []).filter((item) => item.clubId === clubId).map((item) => item.id));
  /** Retire ces événements, leurs réponses et ce qui les désigne. */
  const retirerEvenements = (ids: ReadonlySet<string>) => {
    d.evenementsSportifs = (d.evenementsSportifs ?? []).filter((item) => !ids.has(item.id));
    d.evenementParticipants = (d.evenementParticipants ?? []).filter((item) => !ids.has(item.evenementId));
    retirerLignesLiees(d, 'evenementsSportifs', ids);
  };
  return {
    async clubs() {
      return (d.clubs ?? []).map(copie);
    },
    async club(id) {
      return copieOuNull((d.clubs ?? []).find((club) => club.id === id));
    },
    async clubParSlug(slug) {
      return copieOuNull((d.clubs ?? []).find((club) => club.slug === slug));
    },
    async effectifs() {
      const nombres = new Map<string, number>();
      for (const { clubId } of d.clubMembres ?? []) nombres.set(clubId, (nombres.get(clubId) ?? 0) + 1);
      return nombres;
    },
    async insererClub(club) {
      const liste = d.clubs ?? [];
      if (liste.some((item) => item.id === club.id)) conflit('clubs_pkey');
      if (liste.some((item) => item.slug === club.slug)) conflit('clubs_slug_key');
      liste.push(copie(club));
      d.clubs = liste;
    },
    async masquerClub(id, masque) {
      const club = (d.clubs ?? []).find((item) => item.id === id);
      if (club) club.masque = masque;
    },
    async membres(clubId) {
      return (d.clubMembres ?? []).filter((membre) => membre.clubId === clubId).map(copie);
    },
    async membre(clubId, usagerId) {
      return copieOuNull(
        (d.clubMembres ?? []).find((membre) => membre.clubId === clubId && membre.usagerId === usagerId),
      );
    },
    async ajouterMembre(membre) {
      const liste = d.clubMembres ?? [];
      if (liste.some((item) => item.clubId === membre.clubId && item.usagerId === membre.usagerId)) {
        conflit('club_membres_pkey');
      }
      liste.push(copie(membre));
      d.clubMembres = liste;
    },
    async retirerMembre(clubId, usagerId) {
      d.clubMembres = (d.clubMembres ?? []).filter(
        (membre) => !(membre.clubId === clubId && membre.usagerId === usagerId),
      );
    },
    async retirerParticipationsDuClub(clubId, usagerId) {
      const duClub = new Set((d.challenges ?? []).filter((item) => item.clubId === clubId).map((item) => item.id));
      d.challengeParticipants = (d.challengeParticipants ?? []).filter(
        (item) => !(item.usagerId === usagerId && duClub.has(item.challengeId)),
      );
      const sorties = evenementsDuClub(clubId);
      d.evenementParticipants = (d.evenementParticipants ?? []).filter(
        (item) => !(item.usagerId === usagerId && sorties.has(item.evenementId)),
      );
    },
    async clubsDuMembre(usagerId) {
      return (d.clubMembres ?? []).filter((membre) => membre.usagerId === usagerId).map(copie);
    },
    async confierClub(clubId, usagerId) {
      const club = (d.clubs ?? []).find((item) => item.id === clubId);
      const membre = (d.clubMembres ?? []).find((item) => item.clubId === clubId && item.usagerId === usagerId);
      if (club) club.createurId = usagerId;
      if (membre) membre.role = 'admin';
    },
    async supprimerClub(clubId) {
      const challenges = new Set(
        (d.challenges ?? []).filter((challenge) => challenge.clubId === clubId).map((challenge) => challenge.id),
      );
      d.clubs = (d.clubs ?? []).filter((club) => club.id !== clubId);
      d.clubMembres = (d.clubMembres ?? []).filter((membre) => membre.clubId !== clubId);
      d.challenges = (d.challenges ?? []).filter((challenge) => !challenges.has(challenge.id));
      d.challengeParticipants = (d.challengeParticipants ?? []).filter((item) => !challenges.has(item.challengeId));
      retirerEvenements(evenementsDuClub(clubId));
      retirerLignesLiees(d, 'clubs', new Set([clubId]));
    },
    async modifierClub(clubId, champs) {
      const club = (d.clubs ?? []).find((item) => item.id === clubId);
      if (club) Object.assign(club, champs);
    },
    async modifierMembre(clubId, usagerId, champs) {
      const membre = (d.clubMembres ?? []).find((item) => item.clubId === clubId && item.usagerId === usagerId);
      if (membre) Object.assign(membre, champs);
    },
    async modifierChallenge(challengeId, champs) {
      const challenge = (d.challenges ?? []).find((item) => item.id === challengeId);
      if (challenge) Object.assign(challenge, champs);
    },
    async supprimerChallenge(challengeId) {
      d.challenges = (d.challenges ?? []).filter((item) => item.id !== challengeId);
      d.challengeParticipants = (d.challengeParticipants ?? []).filter((item) => item.challengeId !== challengeId);
    },
    async modifierEvenement(evenementId, champs) {
      const evenement = (d.evenementsSportifs ?? []).find((item) => item.id === evenementId);
      if (evenement) Object.assign(evenement, champs);
    },
    async supprimerEvenement(evenementId) {
      retirerEvenements(new Set([evenementId]));
    },
    async challenges() {
      return (d.challenges ?? []).map(copie);
    },
    async challenge(id) {
      return copieOuNull((d.challenges ?? []).find((challenge) => challenge.id === id));
    },
    async insererChallenge(challenge) {
      const liste = d.challenges ?? [];
      if (liste.some((item) => item.id === challenge.id)) conflit('challenges_pkey');
      liste.push(copie(challenge));
      d.challenges = liste;
    },
    async masquerChallenge(id, masque) {
      const challenge = (d.challenges ?? []).find((item) => item.id === id);
      if (challenge) challenge.masque = masque;
    },
    async participantsChallenge(challengeId) {
      return (d.challengeParticipants ?? []).filter((item) => item.challengeId === challengeId).map(copie);
    },
    async participationsChallengesDe(usagerId) {
      return (d.challengeParticipants ?? []).filter((item) => item.usagerId === usagerId).map(copie);
    },
    async ajouterParticipantChallenge(participant) {
      const liste = d.challengeParticipants ?? [];
      if (
        liste.some((item) => item.challengeId === participant.challengeId && item.usagerId === participant.usagerId)
      ) {
        conflit('challenge_participants_pkey');
      }
      liste.push(copie(participant));
      d.challengeParticipants = liste;
    },
    async retirerParticipantChallenge(challengeId, usagerId) {
      d.challengeParticipants = (d.challengeParticipants ?? []).filter(
        (item) => !(item.challengeId === challengeId && item.usagerId === usagerId),
      );
    },
    async evenements() {
      return (d.evenementsSportifs ?? []).map(copie);
    },
    async evenement(id) {
      return copieOuNull((d.evenementsSportifs ?? []).find((item) => item.id === id));
    },
    async evenementsDuClub(clubId) {
      return (d.evenementsSportifs ?? []).filter((item) => item.clubId === clubId).map(copie);
    },
    async sortiesARappeler(du, au) {
      return (d.evenementsSportifs ?? [])
        .filter((item) => item.clubId !== null && item.debutLe >= du && item.debutLe <= au)
        .filter((item) => item.rappeleLe === null && item.annuleLe === null && !item.masque)
        .map(copie);
    },
    async insererEvenement(evenement) {
      const liste = d.evenementsSportifs ?? [];
      if (liste.some((item) => item.id === evenement.id)) conflit('evenements_sportifs_pkey');
      liste.push(copie(evenement));
      d.evenementsSportifs = liste;
    },
    async masquerEvenement(id, masque) {
      const evenement = (d.evenementsSportifs ?? []).find((item) => item.id === id);
      if (evenement) evenement.masque = masque;
    },
    async participantsEvenement(evenementId) {
      return (d.evenementParticipants ?? []).filter((item) => item.evenementId === evenementId).map(copie);
    },
    async participationsEvenementsDe(usagerId) {
      return (d.evenementParticipants ?? []).filter((item) => item.usagerId === usagerId).map(copie);
    },
    async ajouterParticipantEvenement(participant) {
      const liste = d.evenementParticipants ?? [];
      if (
        liste.some((item) => item.evenementId === participant.evenementId && item.usagerId === participant.usagerId)
      ) {
        conflit('evenement_participants_pkey');
      }
      liste.push(copie(participant));
      d.evenementParticipants = liste;
    },
    async modifierReponse(evenementId, usagerId, reponse) {
      const participant = (d.evenementParticipants ?? []).find(
        (item) => item.evenementId === evenementId && item.usagerId === usagerId,
      );
      if (participant) participant.reponse = reponse;
      return participant !== undefined;
    },
    async purgerReponsesAvant(jour) {
      const passees = new Set(
        (d.evenementsSportifs ?? []).filter((item) => item.clubId !== null && item.debutLe < jour).map((x) => x.id),
      );
      const avant = d.evenementParticipants ?? [];
      d.evenementParticipants = avant.filter((item) => !passees.has(item.evenementId));
      return avant.length - d.evenementParticipants.length;
    },
    async retirerParticipantEvenement(evenementId, usagerId) {
      d.evenementParticipants = (d.evenementParticipants ?? []).filter(
        (item) => !(item.evenementId === evenementId && item.usagerId === usagerId),
      );
    },
    async supprimerDe(usagerId) {
      const clubsCrees = new Set((d.clubs ?? []).filter((club) => club.createurId === usagerId).map((club) => club.id));
      d.clubs = (d.clubs ?? []).filter((club) => club.createurId !== usagerId);
      d.clubMembres = (d.clubMembres ?? []).filter(
        (membre) => membre.usagerId !== usagerId && !clubsCrees.has(membre.clubId),
      );
      const challengesCrees = new Set(
        (d.challenges ?? [])
          .filter(
            (challenge) => challenge.createurId === usagerId || (challenge.clubId && clubsCrees.has(challenge.clubId)),
          )
          .map((challenge) => challenge.id),
      );
      d.challenges = (d.challenges ?? []).filter((challenge) => !challengesCrees.has(challenge.id));
      d.challengeParticipants = (d.challengeParticipants ?? []).filter(
        (item) => item.usagerId !== usagerId && !challengesCrees.has(item.challengeId),
      );
      const retires = (d.evenementsSportifs ?? []).filter(
        (item) => item.createurId === usagerId || (item.clubId !== null && clubsCrees.has(item.clubId)),
      );
      retirerEvenements(new Set(retires.map((item) => item.id)));
      d.evenementParticipants = (d.evenementParticipants ?? []).filter((item) => item.usagerId !== usagerId);
      retirerLignesLiees(d, 'clubs', clubsCrees);
    },
  };
}

/** Stockage sur le fichier JSON. Une lecture voit le fichier tel qu'écrit par la dernière transaction terminée. */
export function creerStockageJson(magasin: Magasin): Stockage {
  const limitation = limitationEnMemoire(tentativesDuFichier(magasin.chemin));
  return {
    type: 'json',
    async lire(action) {
      return action(depotsSurDonnees(await magasin.lire(), limitation));
    },
    transaction(action) {
      return magasin.transaction((donnees) => action(depotsSurDonnees(donnees, limitation)));
    },
    async fermer() {},
  };
}
