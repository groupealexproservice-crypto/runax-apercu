import 'server-only';

import { randomUUID } from 'node:crypto';
import { validerSignalement } from '@/lib/domain/communaute';
import { classementDistance, validerDescriptionSociale, validerNomSocial } from '@/lib/domain/social';
import { estDateIso } from '@/lib/domain/validation';
import { ErreurConflit, maintenantDe, stockageDe, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { ChallengeStocke, ClubStocke, EvenementSportifStocke, SignalementSocialStocke } from './modele';

export async function clubsVisibles(options?: OptionsStockage): Promise<ClubStocke[]> {
  return stockageDe(options).lire(async (d) => (await d.social.clubs()).filter((club) => !club.masque));
}

export async function creerClub(
  usagerId: string,
  nomBrut: string,
  descriptionBrute: string,
  options?: OptionsStockage,
): Promise<string> {
  const nom = validerNomSocial(nomBrut, 'nom');
  const description = validerDescriptionSociale(descriptionBrute);
  if (!nom.ok) throw new ErreurMetier(nom.erreurs[0]?.message ?? 'Nom invalide.');
  if (!description.ok) throw new ErreurMetier(description.erreurs[0]?.message ?? 'Description invalide.');
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw new ErreurMetier('Compte introuvable.');
    await d.social.insererClub({
      id,
      nom: nom.valeur,
      description: description.valeur,
      createurId: usagerId,
      creeLe: maintenant,
      masque: false,
    });
    await d.social.ajouterMembre({ clubId: id, usagerId, role: 'admin', rejointLe: maintenant });
  });
  return id;
}

export async function rejoindreClub(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const club = await d.social.club(clubId);
    if (!club || club.masque) throw new ErreurMetier('Ce club n’est pas disponible.');
    if (await d.social.membre(clubId, usagerId)) throw new ErreurMetier('Vous êtes déjà membre de ce club.');
    try {
      await d.social.ajouterMembre({
        clubId,
        usagerId,
        role: 'membre',
        rejointLe: maintenantDe(options).toISOString(),
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw new ErreurMetier('Vous êtes déjà membre de ce club.');
      throw erreur;
    }
  });
}

export async function quitterClub(usagerId: string, clubId: string, options?: OptionsStockage): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const membre = await d.social.membre(clubId, usagerId);
    if (!membre) throw new ErreurMetier('Vous n’êtes pas membre de ce club.');
    await d.social.retirerMembre(clubId, usagerId);
  });
}

async function clubMasque(
  d: { social: { club(id: string): Promise<{ masque: boolean } | null> } },
  clubId: string | null,
) {
  if (!clubId) return false;
  const club = await d.social.club(clubId);
  return !club || club.masque;
}

export async function challengesVisibles(options?: OptionsStockage): Promise<ChallengeStocke[]> {
  return stockageDe(options).lire(async (d) => {
    const visibles: ChallengeStocke[] = [];
    for (const challenge of await d.social.challenges()) {
      if (challenge.masque) continue;
      if (await clubMasque(d, challenge.clubId)) continue;
      visibles.push(challenge);
    }
    return visibles;
  });
}

export async function creerChallenge(
  usagerId: string,
  saisie: { titre: string; description: string; debut: string; fin: string; clubId: string },
  options?: OptionsStockage,
): Promise<string> {
  const titre = validerNomSocial(saisie.titre, 'titre');
  const description = validerDescriptionSociale(saisie.description);
  if (!titre.ok) throw new ErreurMetier(titre.erreurs[0]?.message ?? 'Titre invalide.');
  if (!description.ok) throw new ErreurMetier(description.erreurs[0]?.message ?? 'Description invalide.');
  if (!estDateIso(saisie.debut) || !estDateIso(saisie.fin) || saisie.fin < saisie.debut) {
    throw new ErreurMetier('Indiquez une période valide.');
  }
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    if (saisie.clubId !== '') {
      const club = await d.social.club(saisie.clubId);
      const membre = club ? await d.social.membre(club.id, usagerId) : null;
      if (!club || club.masque || !membre)
        throw new ErreurMetier('Ce challenge doit appartenir à un club dont vous êtes membre.');
    }
    await d.social.insererChallenge({
      id,
      clubId: saisie.clubId === '' ? null : saisie.clubId,
      titre: titre.valeur,
      description: description.valeur,
      debut: saisie.debut,
      fin: saisie.fin,
      createurId: usagerId,
      creeLe: maintenant,
      masque: false,
    });
    await d.social.ajouterParticipantChallenge({ challengeId: id, usagerId, rejointLe: maintenant });
  });
  return id;
}

export async function rejoindreChallenge(
  usagerId: string,
  challengeId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const challenge = await d.social.challenge(challengeId);
    if (!challenge || challenge.masque || (await clubMasque(d, challenge.clubId))) {
      throw new ErreurMetier('Ce challenge n’est pas disponible.');
    }
    if (challenge.clubId) {
      const membre = await d.social.membre(challenge.clubId, usagerId);
      if (!membre) throw new ErreurMetier('Ce challenge est réservé aux membres du club.');
    }
    try {
      await d.social.ajouterParticipantChallenge({
        challengeId,
        usagerId,
        rejointLe: maintenantDe(options).toISOString(),
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw new ErreurMetier('Vous participez déjà à ce challenge.');
      throw erreur;
    }
  });
}

export async function quitterChallenge(
  usagerId: string,
  challengeId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.social.retirerParticipantChallenge(challengeId, usagerId);
  });
}

export async function evenementsVisibles(options?: OptionsStockage): Promise<EvenementSportifStocke[]> {
  return stockageDe(options).lire(async (d) => (await d.social.evenements()).filter((evenement) => !evenement.masque));
}

export async function creerEvenement(
  usagerId: string,
  saisie: { titre: string; lieu: string; debutLe: string; description: string },
  options?: OptionsStockage,
): Promise<string> {
  const titre = validerNomSocial(saisie.titre, 'titre');
  const lieu = validerNomSocial(saisie.lieu, 'lieu');
  const description = validerDescriptionSociale(saisie.description);
  if (!titre.ok) throw new ErreurMetier(titre.erreurs[0]?.message ?? 'Titre invalide.');
  if (!lieu.ok) throw new ErreurMetier('Indiquez un lieu de 3 à 80 caractères.');
  if (!description.ok) throw new ErreurMetier(description.erreurs[0]?.message ?? 'Description invalide.');
  if (!estDateIso(saisie.debutLe)) throw new ErreurMetier('Indiquez une date.');
  const id = randomUUID();
  const maintenant = maintenantDe(options).toISOString();
  await stockageDe(options).transaction(async (d) => {
    await d.social.insererEvenement({
      id,
      titre: titre.valeur,
      lieu: lieu.valeur,
      debutLe: saisie.debutLe,
      description: description.valeur,
      createurId: usagerId,
      creeLe: maintenant,
      masque: false,
    });
    await d.social.ajouterParticipantEvenement({ evenementId: id, usagerId, rejointLe: maintenant });
  });
  return id;
}

export async function rejoindreEvenement(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    const evenement = await d.social.evenement(evenementId);
    if (!evenement || evenement.masque) throw new ErreurMetier('Cet événement n’est pas disponible.');
    try {
      await d.social.ajouterParticipantEvenement({
        evenementId,
        usagerId,
        rejointLe: maintenantDe(options).toISOString(),
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw new ErreurMetier('Vous êtes déjà inscrit.');
      throw erreur;
    }
  });
}

export async function quitterEvenement(
  usagerId: string,
  evenementId: string,
  options?: OptionsStockage,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    await d.social.retirerParticipantEvenement(evenementId, usagerId);
  });
}

async function idsBloques(
  d: { blocages: { impliquant(usagerId: string): Promise<{ auteurId: string; cibleId: string }[]> } },
  lecteurId: string,
): Promise<Set<string>> {
  const bloques = new Set<string>();
  for (const blocage of await d.blocages.impliquant(lecteurId)) {
    bloques.add(blocage.auteurId === lecteurId ? blocage.cibleId : blocage.auteurId);
  }
  return bloques;
}

export async function classementClub(
  clubId: string,
  debut: string,
  fin: string,
  lecteurId: string,
  options?: OptionsStockage,
) {
  return stockageDe(options).lire(async (d) => {
    const bloques = await idsBloques(d, lecteurId);
    const membres = (await d.social.membres(clubId)).filter((membre) => !bloques.has(membre.usagerId));
    const sorties = [];
    for (const membre of membres) {
      const journal = await d.sorties.deAuteur(membre.usagerId);
      for (const sortie of journal) {
        sorties.push({
          auteurId: sortie.auteurId,
          date: sortie.date,
          distanceM: sortie.distanceM,
          partage: sortie.partage,
          masquee: sortie.masquee,
        });
      }
    }
    return classementDistance(
      membres.map((membre) => membre.usagerId),
      sorties,
      debut,
      fin,
    );
  });
}

export async function classementChallenge(challengeId: string, lecteurId: string, options?: OptionsStockage) {
  return stockageDe(options).lire(async (d) => {
    const challenge = await d.social.challenge(challengeId);
    if (!challenge || challenge.masque || (await clubMasque(d, challenge.clubId))) return [];
    const bloques = await idsBloques(d, lecteurId);
    const participants = (await d.social.participantsChallenge(challengeId)).filter(
      (participant) => !bloques.has(participant.usagerId),
    );
    const sorties = [];
    for (const participant of participants) {
      const journal = await d.sorties.deAuteur(participant.usagerId);
      for (const sortie of journal) {
        sorties.push({
          auteurId: sortie.auteurId,
          date: sortie.date,
          distanceM: sortie.distanceM,
          partage: sortie.partage,
          masquee: sortie.masquee,
        });
      }
    }
    return classementDistance(
      participants.map((participant) => participant.usagerId),
      sorties,
      challenge.debut,
      challenge.fin,
    );
  });
}

export async function signalerSocial(
  usagerId: string,
  cibleType: SignalementSocialStocke['cibleType'],
  cibleId: string,
  motif: string,
  precision: string,
  options?: OptionsStockage,
): Promise<void> {
  const validation = validerSignalement(motif, precision);
  if (!validation.ok) throw new ErreurMetier(validation.erreurs[0]?.message ?? 'Signalement invalide.');
  await stockageDe(options).transaction(async (d) => {
    const existe =
      cibleType === 'club'
        ? await d.social.club(cibleId)
        : cibleType === 'challenge'
          ? await d.social.challenge(cibleId)
          : await d.social.evenement(cibleId);
    if (!existe || existe.masque) throw new ErreurMetier('Ce contenu n’est plus disponible.');
    if (cibleType === 'challenge') {
      const challenge = await d.social.challenge(cibleId);
      if (challenge && (await clubMasque(d, challenge.clubId))) {
        throw new ErreurMetier('Ce contenu n’est plus disponible.');
      }
    }
    try {
      await d.social.insererSignalement({
        id: randomUUID(),
        signaleParId: usagerId,
        cibleType,
        cibleId,
        motif: validation.valeur.motif,
        precision: validation.valeur.precision,
        creeLe: maintenantDe(options).toISOString(),
        statut: 'ouvert',
      });
    } catch (erreur) {
      if (erreur instanceof ErreurConflit) throw new ErreurMetier('Vous avez déjà signalé ce contenu.');
      throw erreur;
    }
  });
}

export async function signalementsSocialOuverts(options?: OptionsStockage): Promise<SignalementSocialStocke[]> {
  return stockageDe(options).lire(async (d) =>
    (await d.social.signalements()).filter((item) => item.statut === 'ouvert'),
  );
}

export async function deciderSignalementSocial(
  admin: boolean,
  signalementId: string,
  decision: 'masquer' | 'classer',
  options?: OptionsStockage,
): Promise<void> {
  if (!admin) throw new ErreurMetier('Réservé à l’équipe.');
  await stockageDe(options).transaction(async (d) => {
    const signalement = (await d.social.signalements()).find((item) => item.id === signalementId);
    if (!signalement || signalement.statut !== 'ouvert') throw new ErreurMetier('Signalement introuvable.');
    if (decision === 'masquer') {
      if (signalement.cibleType === 'club') await d.social.masquerClub(signalement.cibleId, true);
      if (signalement.cibleType === 'challenge') await d.social.masquerChallenge(signalement.cibleId, true);
      if (signalement.cibleType === 'evenement') await d.social.masquerEvenement(signalement.cibleId, true);
      await d.social.fermerSignalement(signalementId, 'traite');
    } else {
      await d.social.fermerSignalement(signalementId, 'classe');
    }
  });
}
