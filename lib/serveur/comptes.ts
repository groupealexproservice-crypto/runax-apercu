/**
 * Comptes membres : création, connexion, sessions, profil, blocages, export et suppression.
 * Chaque opération opère sur le compte désigné par l'appelant, déjà identifié côté serveur.
 */

import { randomUUID } from 'node:crypto';
import { normaliserPseudo, POLITIQUE_VERSION } from '@/lib/domain/comptes';
import { DUREE_SESSION_MS, empreinteJeton, nouveauJeton } from './sessions';
import { noterEvenement } from './audit';
import { retirerPlansDe } from './plans-enregistres';
import { coachingPourExport, retirerCoachingDe } from './coaching';
import { ErreurMetier } from './erreurs';
import { magasin } from './magasin';
import { calculFictif, hacherMotDePasse, verifierMotDePasse } from './mots-de-passe';
import type { Donnees, UsagerStocke } from './modele';

export interface ProfilComplet {
  id: string;
  pseudo: string;
  courriel: string;
  profilPublic: boolean;
  biographie: string;
  creeLe: string;
}

function ouvrirSession(donnees: Donnees, usagerId: string, jeton: string, maintenant: Date): void {
  donnees.sessions.push({
    empreinte: empreinteJeton(jeton),
    usagerId,
    creeLe: maintenant.toISOString(),
    expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
  });
}

function purgerSessionsExpirees(donnees: Donnees, maintenant: Date): void {
  donnees.sessions = donnees.sessions.filter((s) => Date.parse(s.expireLe) > maintenant.getTime());
}

export async function creerCompte(entree: {
  pseudo: string;
  courriel: string;
  motDePasse: string;
}): Promise<{ usagerId: string; jeton: string }> {
  const motDePasseHache = await hacherMotDePasse(entree.motDePasse);
  const jeton = nouveauJeton();
  const maintenant = new Date();
  const usagerId = randomUUID();
  const pseudoNormalise = normaliserPseudo(entree.pseudo);

  await magasin.transaction((donnees) => {
    if (donnees.usagers.some((u) => u.courriel === entree.courriel || u.pseudoNormalise === pseudoNormalise)) {
      // Même message pour un courriel déjà utilisé : on ne révèle pas quels comptes existent.
      throw new ErreurMetier(
        'Impossible de créer ce compte. Essayez de vous connecter, ou choisissez un autre courriel ou pseudo.',
      );
    }
    const usager: UsagerStocke = {
      id: usagerId,
      pseudo: entree.pseudo,
      pseudoNormalise,
      courriel: entree.courriel,
      motDePasse: motDePasseHache,
      profilPublic: false,
      biographie: '',
      creeLe: maintenant.toISOString(),
      politiqueVersion: POLITIQUE_VERSION,
      consentementLe: maintenant.toISOString(),
    };
    donnees.usagers.push(usager);
    purgerSessionsExpirees(donnees, maintenant);
    ouvrirSession(donnees, usagerId, jeton, maintenant);
  });

  return { usagerId, jeton };
}

export async function connecter(entree: {
  courriel: string;
  motDePasse: string;
}): Promise<{ usagerId: string; jeton: string } | null> {
  const donnees = await magasin.lire();
  const usager = donnees.usagers.find((u) => u.courriel === entree.courriel);
  if (!usager) {
    await calculFictif(entree.motDePasse);
    return null;
  }
  const exact = await verifierMotDePasse(entree.motDePasse, usager.motDePasse);
  if (!exact) return null;

  const jeton = nouveauJeton();
  const maintenant = new Date();
  const usagerId = usager.id;
  await magasin.transaction((d) => {
    purgerSessionsExpirees(d, maintenant);
    ouvrirSession(d, usagerId, jeton, maintenant);
  });
  return { usagerId, jeton };
}

export async function fermerSession(jeton: string): Promise<void> {
  const empreinte = empreinteJeton(jeton);
  await magasin.transaction((d) => {
    d.sessions = d.sessions.filter((s) => s.empreinte !== empreinte);
  });
}

export async function profilDe(usagerId: string): Promise<ProfilComplet | null> {
  const donnees = await magasin.lire();
  const u = donnees.usagers.find((x) => x.id === usagerId);
  if (!u) return null;
  return {
    id: u.id,
    pseudo: u.pseudo,
    courriel: u.courriel,
    profilPublic: u.profilPublic,
    biographie: u.biographie,
    creeLe: u.creeLe,
  };
}

export async function modifierProfil(
  usagerId: string,
  entree: { pseudo: string; biographie: string; profilPublic: boolean },
): Promise<void> {
  const pseudoNormalise = normaliserPseudo(entree.pseudo);
  await magasin.transaction((d) => {
    const usager = d.usagers.find((u) => u.id === usagerId);
    if (!usager) throw new ErreurMetier('Compte introuvable.');
    if (pseudoNormalise !== usager.pseudoNormalise && d.usagers.some((u) => u.pseudoNormalise === pseudoNormalise)) {
      throw new ErreurMetier('Ce pseudo est déjà utilisé.');
    }
    usager.pseudo = entree.pseudo;
    usager.pseudoNormalise = pseudoNormalise;
    usager.biographie = entree.biographie;
    usager.profilPublic = entree.profilPublic;
  });
}

export async function blocagesDe(usagerId: string): Promise<{ id: string; pseudo: string }[]> {
  const donnees = await magasin.lire();
  return donnees.blocages
    .filter((b) => b.auteurId === usagerId)
    .flatMap((b) => {
      const cible = donnees.usagers.find((u) => u.id === b.cibleId);
      return cible ? [{ id: cible.id, pseudo: cible.pseudo }] : [];
    });
}

export async function bloquer(auteurId: string, cibleId: string): Promise<void> {
  if (auteurId === cibleId) throw new ErreurMetier('Vous ne pouvez pas vous bloquer vous-même.');
  await magasin.transaction((d) => {
    if (!d.usagers.some((u) => u.id === cibleId)) throw new ErreurMetier('Ce membre est introuvable.');
    if (d.blocages.some((b) => b.auteurId === auteurId && b.cibleId === cibleId)) return;
    d.blocages.push({ auteurId, cibleId, creeLe: new Date().toISOString() });
  });
}

export async function debloquer(auteurId: string, cibleId: string): Promise<void> {
  await magasin.transaction((d) => {
    d.blocages = d.blocages.filter((b) => !(b.auteurId === auteurId && b.cibleId === cibleId));
  });
}

/**
 * Export des données du compte (droit d'accès de la Loi 25). Ne contient jamais le mot de passe,
 * les jetons de session ni les données d'autres membres, sauf leur pseudo et leurs réactions à vos sorties.
 */
export async function exporterDonnees(usagerId: string): Promise<Record<string, unknown>> {
  const donnees = await magasin.lire();
  const usager = donnees.usagers.find((u) => u.id === usagerId);
  if (!usager) throw new ErreurMetier('Compte introuvable.');
  const pseudoDe = (id: string): string => donnees.usagers.find((u) => u.id === id)?.pseudo ?? 'compte supprimé';

  const mesSorties = donnees.sorties.filter((s) => s.auteurId === usagerId);
  return {
    exporteLe: new Date().toISOString(),
    portee: 'Données de votre compte RUNAX. Le mot de passe et les jetons de session ne sont jamais inclus.',
    compte: {
      pseudo: usager.pseudo,
      courriel: usager.courriel,
      biographie: usager.biographie,
      profilPublic: usager.profilPublic,
      creeLe: usager.creeLe,
      politiqueVersion: usager.politiqueVersion,
      consentementLe: usager.consentementLe,
    },
    sorties: mesSorties.map((s) => ({
      date: s.date,
      type: s.type,
      titre: s.titre,
      distanceM: s.distanceM,
      dureeS: s.dureeS,
      deniveleM: s.deniveleM,
      notes: s.notes,
      origine: s.origine,
      partage: s.partage,
      partageLe: s.partageLe,
      creeLe: s.creeLe,
      modifieLe: s.modifieLe,
      bravosRecus: s.bravos.length,
      commentairesRecus: s.commentaires.map((c) => ({
        auteur: pseudoDe(c.auteurId),
        texte: c.texte,
        creeLe: c.creeLe,
        masque: c.masque,
      })),
    })),
    commentairesEcrits: donnees.sorties.flatMap((s) =>
      s.auteurId === usagerId
        ? []
        : s.commentaires
            .filter((c) => c.auteurId === usagerId)
            .map((c) => ({ sortieAuteur: pseudoDe(s.auteurId), texte: c.texte, creeLe: c.creeLe })),
    ),
    bravosDonnes: donnees.sorties
      .filter((s) => s.bravos.includes(usagerId))
      .map((s) => ({ sortieAuteur: pseudoDe(s.auteurId) })),
    blocages: donnees.blocages
      .filter((b) => b.auteurId === usagerId)
      .map((b) => ({ pseudo: pseudoDe(b.cibleId), creeLe: b.creeLe })),
    signalementsEnvoyes: donnees.signalements
      .filter((g) => g.signaleParId === usagerId)
      .map((g) => ({ type: g.cibleType, motif: g.motif, precision: g.precision, creeLe: g.creeLe, statut: g.statut })),
    plansEnregistres: (donnees.plans ?? [])
      .filter((p) => p.usagerId === usagerId)
      .map((p) => ({ creeLe: p.creeLe, titre: p.titre, plan: p.plan })),
    coaching: coachingPourExport(donnees, usagerId),
  };
}

/**
 * Suppression du compte et de ce qui en découle : sorties, commentaires, bravos, blocages, sessions.
 * Les signalements envoyés par la personne sont retirés ; ceux qui visaient ses contenus sont marqués comme sans objet.
 */
export async function supprimerCompte(usagerId: string): Promise<void> {
  await magasin.transaction((d) => {
    const sortiesRetirees = new Set(d.sorties.filter((s) => s.auteurId === usagerId).map((s) => s.id));
    const commentairesRetires = new Set(
      d.sorties.flatMap((s) => s.commentaires.filter((c) => c.auteurId === usagerId).map((c) => c.id)),
    );

    d.usagers = d.usagers.filter((u) => u.id !== usagerId);
    d.sessions = d.sessions.filter((s) => s.usagerId !== usagerId);
    d.sorties = d.sorties.filter((s) => !sortiesRetirees.has(s.id));
    for (const sortie of d.sorties) {
      sortie.bravos = sortie.bravos.filter((id) => id !== usagerId);
      sortie.commentaires = sortie.commentaires.filter((c) => c.auteurId !== usagerId);
    }
    d.blocages = d.blocages.filter((b) => b.auteurId !== usagerId && b.cibleId !== usagerId);
    retirerPlansDe(d, usagerId);
    retirerCoachingDe(d, usagerId);
    d.signalements = d.signalements
      .filter((g) => g.signaleParId !== usagerId)
      .map((g) => {
        const disparu =
          (g.cibleType === 'membre' && g.cibleId === usagerId) ||
          (g.cibleType === 'sortie' && sortiesRetirees.has(g.cibleId)) ||
          (g.cibleType === 'commentaire' && commentairesRetires.has(g.cibleId));
        return disparu ? { ...g, cibleSupprimee: true } : g;
      });
    noterEvenement(d, {
      action: 'compte.supprimer',
      acteurId: usagerId,
      acteurRole: 'membre',
      cibleType: 'compte',
      cibleId: usagerId,
    });
  });
}
