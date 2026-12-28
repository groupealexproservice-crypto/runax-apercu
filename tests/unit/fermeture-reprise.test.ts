/** Reprise d'une sauvegarde sans preuve des retraits, sur une vraie copie JSON en quarantaine (marquée). */
import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { donneesVides } from '@/lib/serveur/modele';
import { creerMagasinDeReprise, NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { suiteFermetureReprise } from '../partages/fermeture-reprise';

suiteFermetureReprise(async () => {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-reprise-'));
  const copie = { ...donneesVides(), reprise: { sha256: 'a'.repeat(64) } };
  await writeFile(path.join(dossier, NOM_FICHIER_REPRISE), JSON.stringify(copie));
  return {
    stockage: creerStockageJson(creerMagasinDeReprise(dossier)),
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
});

it('copie en quarantaine : lire puis écrire n’en retire aucune ligne, même une inscription hors club', async () => {
  const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-reprise-'));
  try {
    const donnees = genererDonneesFictives(1);
    const [challenge] = donnees.challenges ?? [];
    const membre = donnees.usagers[0]!;
    const clubId = donnees.clubs?.find(
      (c) => !donnees.clubMembres?.some((m) => m.clubId === c.id && m.usagerId === membre.id),
    )?.id;
    const club = clubId ?? 'club-fictif-sans-membre';
    donnees.challenges = [{ ...challenge!, clubId: club }];
    donnees.challengeParticipants = [{ challengeId: challenge!.id, usagerId: membre.id, rejointLe: membre.creeLe }];
    const fichier = path.join(dossier, NOM_FICHIER_REPRISE);
    await writeFile(fichier, JSON.stringify({ ...donnees, reprise: { sha256: 'a'.repeat(64) } }));
    const compter = async () => {
      const lu = JSON.parse(await readFile(fichier, 'utf8')) as Record<string, unknown>;
      return Object.fromEntries(Object.entries(lu).flatMap(([k, v]) => (Array.isArray(v) ? [[k, v.length]] : [])));
    };
    const avant = await compter();
    expect(avant.challengeParticipants).toBe(1);
    const copie = creerStockageJson(creerMagasinDeReprise(dossier));
    await copie.transaction((d) => d.usagers.modifierMotDePasse(membre.id, 'ferme-essai'));
    expect(await compter()).toMatchObject(avant);
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
});
