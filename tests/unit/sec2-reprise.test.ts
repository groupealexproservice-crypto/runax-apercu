import { randomBytes } from 'node:crypto';
import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { expect, it } from 'vitest';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import type { Donnees } from '@/lib/serveur/modele';
import { identifiantCle } from '@/lib/serveur/sauvegarde/chiffrement';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { restaurerFichier, sauvegarderFichier } from '@/lib/serveur/sauvegarde/fichier';
import { cheminSauvegarde } from '@/lib/serveur/sauvegarde/manifeste';
import { creerMagasinDeReprise, NOM_FICHIER, NOM_FICHIER_REPRISE } from '@/lib/serveur/stockage';
import { genererDonneesFictives } from '../../scripts/donnees-fictives';
import { suiteContreLectureReprise } from '../partages/sec2-reprise';

suiteContreLectureReprise(async (donnees) => {
  const dossier = await mkdtemp(path.join(tmpdir(), 'runax-sec2-'));
  const fichier = path.join(dossier, NOM_FICHIER_REPRISE);
  await writeFile(fichier, JSON.stringify({ ...donnees, reprise: { sha256: 'a'.repeat(64) } }));
  return {
    stockage: creerStockageJson(creerMagasinDeReprise(dossier)),
    brut: async () => JSON.parse(await readFile(fichier, 'utf8')) as Donnees,
    fermer: () => rm(dossier, { recursive: true, force: true }),
  };
});

it('une copie d’un ancien format est complétée quand elle est fermée, sans perdre une ligne ; la source ne bouge pas', async () => {
  const dossier = await mkdtemp(path.join(tmpdir(), 'runax-sec2-'));
  try {
    const { signalements, avis = [], stageInterets = [], sorties, ...reste } = genererDonneesFictives(5);
    const ancien = { id: 'ancien-1', signaleParId: null, cibleType: 'club', cibleId: 'club-parti', motif: 'autre' };
    const texte = JSON.stringify({
      ...reste,
      signalements,
      // Avant 0019 : signalements rangés à part. Avant 0025 : avis sans challenge ni semaine. Avant 0037 et 0038 :
      // demandes de stage et commentaires sans date de suspension.
      signalementsSocial: [{ ...ancien, precision: '', creeLe: '2026-01-05T10:00:00.000Z', statut: 'ouvert' }],
      avis: avis.map(({ campagneId: _c, periodeId: _p, ...champs }) => champs),
      stageInterets: stageInterets.map(({ suspendueLe: _s, ...champs }) => champs),
      sorties: sorties.map((s) => ({ ...s, commentaires: s.commentaires.map(({ suspenduLe: _d, ...c }) => c) })),
    });
    const [source, sauvegardes, cible] = ['source', 'sauvegardes', 'cible'].map((nom) => path.join(dossier, nom));
    await mkdir(source!);
    await writeFile(path.join(source!, NOM_FICHIER), texte);
    const cle = randomBytes(32);
    const cles = [{ id: identifiantCle(cle), cle }] as const;
    const manifeste = await sauvegarderFichier({
      dossierDonnees: source!,
      dossier: sauvegardes!,
      cle: cles[0],
      raison: 'manuelle',
    });
    await restaurerFichier({ fichier: cheminSauvegarde(sauvegardes!, manifeste.nom), versDossier: cible!, cles });

    const fichier = path.join(cible!, NOM_FICHIER_REPRISE);
    const restaure = await readFile(fichier, 'utf8');
    const copie = creerStockageJson(creerMagasinDeReprise(cible!));
    // En mémoire seulement : la lecture complète l'avis, le fichier garde ses octets.
    const lus = await copie.lire((d) => d.avis.liste({}));
    expect(lus.map((a) => a.periodeId)).toEqual(avis.map(() => null));
    expect(await readFile(fichier, 'utf8')).toBe(restaure);

    // À la première écriture, le complément est gardé : des champs en plus, aucune ligne en moins.
    const suspendueLe = '2026-12-28T15:00:00.000Z';
    await fermerAcces(copie, { maintenant: new Date(suspendueLe) });
    const ferme = JSON.parse(await readFile(fichier, 'utf8')) as Donnees;
    expect(stageInterets.length).toBeGreaterThan(0);
    expect(ferme.stageInterets).toEqual(stageInterets.map((demande) => ({ ...demande, suspendueLe })));
    expect(ferme.sorties.map((s) => s.commentaires)).toEqual(
      sorties.map((s) => s.commentaires.map((c) => ({ ...c, suspenduLe: suspendueLe }))),
    );
    expect(ferme.avis).toEqual(avis.map((a) => ({ ...a, campagneId: null, periodeId: null })));
    expect(ferme.signalements).toHaveLength(signalements.length + 1);
    expect(ferme.signalements).toContainEqual(expect.objectContaining({ ...ancien, cibleSupprimee: true }));
    expect(await readFile(path.join(source!, NOM_FICHIER), 'utf8')).toBe(texte);
  } finally {
    await rm(dossier, { recursive: true, force: true });
  }
});
