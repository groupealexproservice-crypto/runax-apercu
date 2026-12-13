import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import {
  accorderRoleCoach,
  affectationsPourEquipe,
  athletesDeCoach,
  changerStatutProgramme,
  coachingDeAthlete,
  coachingPourExport,
  coachsPourEquipe,
  enregistrerProgramme,
  espaceCoachPour,
  estCoach,
  modifierProgramme,
  programmesPubliesPour,
  proposerAffectation,
  repondreAProposition,
  retirerCoachingDe,
  retirerRoleCoach,
  terminerAffectationParEquipe,
  terminerMonCoaching,
} from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { UsagerStocke } from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';

const MAINTENANT = new Date('2026-12-12T15:00:00Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const MEMBRE: Vue = { usagerId: 'tiers', estAdmin: false };
const CHAMPS = { titre: 'Programme de test', contenu: 'Texte de test, sans valeur réelle : trois sorties faciles.' };

let dossier = '';
let stockage: Stockage;

function usager(id: string, pseudo: string): UsagerStocke {
  return {
    id,
    pseudo,
    pseudoNormalise: pseudo.toLowerCase(),
    courriel: `${id}@example.test`,
    motDePasse: 'non-utilisé',
    profilPublic: false,
    biographie: '',
    creeLe: MAINTENANT.toISOString(),
    politiqueVersion: '2026-12-12',
    consentementLe: MAINTENANT.toISOString(),
  };
}

function options() {
  return { stockage, maintenant: MAINTENANT };
}

/** Un suivi actif : le rôle est accordé, la proposition est faite et l'athlète l'accepte. Renvoie son identifiant. */
async function suiviActif(): Promise<string> {
  const affectationId = await proposerEtRecuperer();
  await repondreAProposition('athlete', affectationId, true, options());
  return affectationId;
}

/** Accorde le rôle coach et propose l'affectation à l'athlète de test. Renvoie l'identifiant de l'affectation. */
async function proposerEtRecuperer(): Promise<string> {
  await accorderRoleCoach(EQUIPE, 'test-coach', options());
  await proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options());
  return (await stockage.lire((d) => d.affectations.toutes()))[0]?.id ?? '';
}

beforeEach(async () => {
  dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-coaching-'));
  stockage = creerStockageJson(creerMagasin(dossier));
  await stockage.transaction(async (d) => {
    for (const compte of [
      usager('equipe', 'test-equipe'),
      usager('coach', 'test-coach'),
      usager('athlete', 'test-athlete'),
      usager('tiers', 'test-tiers'),
    ]) {
      await d.usagers.inserer(compte);
    }
  });
});

afterEach(async () => {
  await rm(dossier, { recursive: true, force: true });
});

describe('rôle coach', () => {
  it('seule l’équipe accorde le rôle, une seule fois, à un compte existant', async () => {
    await expect(accorderRoleCoach(MEMBRE, 'test-coach', options())).rejects.toThrow(ErreurMetier);
    expect(await estCoach('coach', options())).toBe(false);

    expect(await accorderRoleCoach(EQUIPE, 'test-coach', options())).toBe('test-coach');
    expect(await estCoach('coach', options())).toBe(true);
    expect(await coachsPourEquipe(EQUIPE, options())).toEqual([expect.objectContaining({ pseudo: 'test-coach' })]);
    await expect(accorderRoleCoach(EQUIPE, 'test-coach', options())).rejects.toThrow('Ce compte a déjà le rôle coach.');
    await expect(accorderRoleCoach(EQUIPE, 'test-inconnu', options())).rejects.toThrow(
      'Aucun compte ne porte ce pseudo.',
    );
  });

  it('retirer le rôle termine les affectations et archive les programmes publiés', async () => {
    const affectationId = await suiviActif();
    const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
    await changerStatutProgramme('coach', programmeId, 'publie', options());
    expect(await programmesPubliesPour('athlete', options())).toHaveLength(1);

    await retirerRoleCoach(EQUIPE, 'coach', options());

    expect(await estCoach('coach', options())).toBe(false);
    expect(await programmesPubliesPour('athlete', options())).toEqual([]);
    expect(await coachingDeAthlete('athlete', options())).toEqual({ propositions: [], actifs: [] });
    expect((await stockage.lire((d) => d.affectations.toutes())).map((a) => a.statut)).toEqual(['terminee']);
    expect((await stockage.lire((d) => d.programmes.deCoach('coach'))).map((p) => p.statut)).toEqual(['archive']);
    await expect(retirerRoleCoach(EQUIPE, 'coach', options())).rejects.toThrow('Ce compte n’a pas le rôle coach.');
  });
});

describe('affectation', () => {
  it('une proposition exige un compte coach, et une seule affectation ouverte par athlète', async () => {
    await expect(
      proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options()),
    ).rejects.toThrow('Ce compte n’a pas le rôle coach.');

    await proposerEtRecuperer();
    await expect(
      proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-athlete' }, options()),
    ).rejects.toThrow('Cette personne a déjà un coach ou une proposition en attente.');
    await expect(
      proposerAffectation(EQUIPE, { coachPseudo: 'test-coach', athletePseudo: 'test-coach' }, options()),
    ).rejects.toThrow('Le coach et l’athlète doivent être deux comptes différents.');
    await expect(
      proposerAffectation(MEMBRE, { coachPseudo: 'test-coach', athletePseudo: 'test-tiers' }, options()),
    ).rejects.toThrow(ErreurMetier);
  });

  it('l’athlète accepte, le coach rédige puis publie : seule son athlète voit le programme publié', async () => {
    const affectationId = await proposerEtRecuperer();
    await expect(enregistrerProgramme('coach', affectationId, CHAMPS, options())).rejects.toThrow(
      'Ce suivi n’est pas actif.',
    );
    expect(await coachingDeAthlete('athlete', options())).toMatchObject({
      propositions: [{ coachPseudo: 'test-coach', statut: 'proposee' }],
      actifs: [],
    });

    await repondreAProposition('athlete', affectationId, true, options());
    const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());

    // Un brouillon n'est visible de personne d'autre que le coach.
    expect(await programmesPubliesPour('athlete', options())).toEqual([]);
    expect(await espaceCoachPour('coach', affectationId, options())).toMatchObject({
      athletePseudo: 'test-athlete',
      programmes: [{ id: programmeId, statut: 'brouillon' }],
    });

    await changerStatutProgramme('coach', programmeId, 'publie', options());
    expect(await programmesPubliesPour('athlete', options())).toEqual([
      expect.objectContaining({ titre: CHAMPS.titre, coachPseudo: 'test-coach' }),
    ]);
    expect(await programmesPubliesPour('tiers', options())).toEqual([]);
    expect(await athletesDeCoach('coach', options())).toEqual([
      expect.objectContaining({ athletePseudo: 'test-athlete', nbProgrammesPublies: 1 }),
    ]);
  });

  it('un refus n’ouvre aucun accès, et une réponse ne peut pas être donnée deux fois', async () => {
    const affectationId = await proposerEtRecuperer();
    await expect(repondreAProposition('tiers', affectationId, true, options())).rejects.toThrow(
      'Cette proposition est introuvable ou n’est plus en attente.',
    );

    await repondreAProposition('athlete', affectationId, false, options());

    await expect(enregistrerProgramme('coach', affectationId, CHAMPS, options())).rejects.toThrow(
      'Ce suivi n’est pas actif.',
    );
    expect(await coachingDeAthlete('athlete', options())).toEqual({ propositions: [], actifs: [] });
    expect(await athletesDeCoach('coach', options())).toEqual([]);
    await expect(repondreAProposition('athlete', affectationId, true, options())).rejects.toThrow(
      'Cette proposition est introuvable ou n’est plus en attente.',
    );
  });

  it('mettre fin au suivi archive les programmes publiés et laisse les brouillons', async () => {
    const affectationId = await suiviActif();
    const publieId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
    await changerStatutProgramme('coach', publieId, 'publie', options());
    const brouillonId = await enregistrerProgramme(
      'coach',
      affectationId,
      { ...CHAMPS, titre: 'Brouillon de test' },
      options(),
    );

    await terminerMonCoaching('athlete', affectationId, options());

    expect(await programmesPubliesPour('athlete', options())).toEqual([]);
    const programmes = await stockage.lire((d) => d.programmes.deCoach('coach'));
    expect(programmes.find((p) => p.id === publieId)?.statut).toBe('archive');
    expect(programmes.find((p) => p.id === brouillonId)?.statut).toBe('brouillon');
    await expect(modifierProgramme('coach', publieId, CHAMPS, options())).rejects.toThrow('Ce suivi n’est plus actif');
    await expect(terminerMonCoaching('athlete', affectationId, options())).rejects.toThrow(
      'Ce suivi est introuvable ou déjà terminé.',
    );
  });

  it('l’équipe met fin à une affectation proposée, une seule fois, et seule l’équipe le peut', async () => {
    const affectationId = await proposerEtRecuperer();
    await expect(terminerAffectationParEquipe(MEMBRE, affectationId, options())).rejects.toThrow(ErreurMetier);

    await terminerAffectationParEquipe(EQUIPE, affectationId, options());

    expect((await affectationsPourEquipe(EQUIPE, options())).map((a) => a.statut)).toEqual(['terminee']);
    await expect(terminerAffectationParEquipe(EQUIPE, affectationId, options())).rejects.toThrow(
      'Cette affectation est introuvable ou déjà terminée.',
    );
  });
});

describe('journal et suppression', () => {
  it('la trace d’équipe enregistre les décisions sans aucun texte saisi', async () => {
    await proposerEtRecuperer();

    // Du plus récent au plus ancien : à horodatage égal, la dernière entrée ajoutée passe en premier.
    const journal = await stockage.lire((d) => d.audit.recents(100));
    expect(journal.map((e) => e.action)).toEqual(['affectation.proposer', 'coach.accorder']);
    expect(journal.every((e) => e.acteurId === 'equipe' && e.acteurRole === 'administrateur')).toBe(true);
    const texte = JSON.stringify(journal);
    for (const saisie of ['test-coach', 'test-athlete', 'example.test', CHAMPS.titre]) {
      expect(texte).not.toContain(saisie);
    }
  });

  it('la suppression d’un compte retire ses liens et ses programmes ; l’export les décrit', async () => {
    const affectationId = await suiviActif();
    const programmeId = await enregistrerProgramme('coach', affectationId, CHAMPS, options());
    await changerStatutProgramme('coach', programmeId, 'publie', options());

    const exportCoach = await stockage.lire((d) => coachingPourExport(d, 'coach'));
    expect(exportCoach.roleCoach).toEqual({ accordeLe: MAINTENANT.toISOString() });
    expect(exportCoach.programmesRediges).toEqual([
      expect.objectContaining({ athlete: 'test-athlete', titre: CHAMPS.titre, statut: 'publie' }),
    ]);
    const exportAthlete = await stockage.lire((d) => coachingPourExport(d, 'athlete'));
    expect(exportAthlete.roleCoach).toBeNull();
    expect(exportAthlete.programmesRecus).toEqual([expect.objectContaining({ coach: 'test-coach', statut: 'publie' })]);

    await stockage.transaction((d) => retirerCoachingDe(d, 'athlete'));

    expect(await stockage.lire((d) => d.affectations.toutes())).toEqual([]);
    expect(await stockage.lire((d) => d.programmes.impliquant('coach'))).toEqual([]);
    expect((await stockage.lire((d) => d.coachs.tous())).map((c) => c.usagerId)).toEqual(['coach']);
  });

  it('un fichier d’avant le rôle coach se lit sans erreur, et un champ mal formé est refusé', async () => {
    await writeFile(
      path.join(dossier, 'donnees.json'),
      JSON.stringify({ version: 1, usagers: [], sessions: [], sorties: [], blocages: [], signalements: [] }),
    );
    expect(await estCoach('nobody', options())).toBe(false);
    expect(await programmesPubliesPour('nobody', options())).toEqual([]);

    await writeFile(
      path.join(dossier, 'donnees.json'),
      JSON.stringify({
        version: 1,
        usagers: [],
        sessions: [],
        sorties: [],
        blocages: [],
        signalements: [],
        coachs: 'non',
      }),
    );
    await expect(estCoach('nobody', options())).rejects.toThrow('pas la forme attendue');
  });
});
