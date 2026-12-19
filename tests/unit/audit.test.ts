import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { libelleAction, libelleActeur, libelleCible, trierEvenements, type EvenementAudit } from '@/lib/domain/audit';
import { noterEvenement } from '@/lib/serveur/audit';
import { creerStockageJson, depotsSurDonnees } from '@/lib/serveur/depots/json';
import { donneesVides } from '@/lib/serveur/modele';
import { creerMagasin } from '@/lib/serveur/stockage';

function evenement(id: string, creeLe: string): EvenementAudit {
  return {
    id,
    creeLe,
    action: 'contenu.masquer',
    acteurId: 'equipe-1',
    acteurRole: 'administrateur',
    cibleType: 'sortie',
    cibleId: 'sortie-1',
    signalementId: null,
  };
}

const CHAMPS_ATTENDUS = [
  'acteurId',
  'acteurRole',
  'action',
  'cibleId',
  'cibleType',
  'creeLe',
  'id',
  'signalementId',
].sort();

describe('journal d’audit : libellés', () => {
  it('donne un libellé français à chaque action, cible et rôle', () => {
    expect(libelleAction('contenu.masquer')).toBe('Contenu masqué');
    expect(libelleAction('contenu.retablir')).toBe('Contenu rétabli');
    expect(libelleAction('signalement.classer')).toBe('Signalement classé');
    expect(libelleAction('compte.supprimer')).toBe('Compte supprimé');
    expect(libelleAction('avis.envoyer')).toBe('Avis d’incident envoyé');
    expect(libelleCible('avis')).toBe('un avis d’incident de confidentialité');
    expect(libelleCible('commentaire')).toBe('un commentaire');
    expect(libelleActeur('administrateur')).toBe('Équipe BENEX ATHLETIC');
    expect(libelleActeur('membre')).toBe('Membre');
  });
});

describe('journal d’audit : ordre', () => {
  it('range du plus récent au plus ancien sans modifier la liste reçue', () => {
    const liste = [evenement('ancien', '2026-12-01T10:00:00.000Z'), evenement('recent', '2026-12-02T10:00:00.000Z')];
    expect(trierEvenements(liste).map((e) => e.id)).toEqual(['recent', 'ancien']);
    expect(liste.map((e) => e.id)).toEqual(['ancien', 'recent']);
  });

  it('à horodatage égal, la dernière entrée ajoutée passe en premier', () => {
    const meme = '2026-12-01T10:00:00.000Z';
    const liste = [evenement('premiere', meme), evenement('seconde', meme)];
    expect(trierEvenements(liste).map((e) => e.id)).toEqual(['seconde', 'premiere']);
  });
});

describe('journal d’audit : écriture', () => {
  it('ne stocke que les champs prévus, sans texte saisi par la personne', async () => {
    const donnees = donneesVides();
    const entree = await noterEvenement(
      depotsSurDonnees(donnees),
      {
        action: 'signalement.classer',
        acteurId: 'equipe-1',
        acteurRole: 'administrateur',
        cibleType: 'membre',
        cibleId: 'membre-9',
        signalementId: 'signalement-1',
      },
      new Date('2026-12-12T12:00:00Z'),
    );
    expect(entree.creeLe).toBe('2026-12-12T12:00:00.000Z');
    expect(Object.keys(entree).sort()).toEqual(CHAMPS_ATTENDUS);
    expect(donnees.audit).toEqual([entree]);
  });

  it('la suppression d’un compte est tracée sans signalement lié', async () => {
    const entree = await noterEvenement(depotsSurDonnees(donneesVides()), {
      action: 'compte.supprimer',
      acteurId: 'membre-2',
      acteurRole: 'membre',
      cibleType: 'compte',
      cibleId: 'membre-2',
    });
    expect(entree.signalementId).toBeNull();
    expect(entree.acteurRole).toBe('membre');
  });
});

describe('journal d’audit : stockage', () => {
  let dossier = '';

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-audit-'));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  it('relit un fichier d’avant le journal comme un journal vide', async () => {
    const ancien = { version: 1, usagers: [], sessions: [], sorties: [], blocages: [], signalements: [] };
    await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(ancien), 'utf8');
    const lu = await creerMagasin(dossier).lire();
    expect(lu.audit).toEqual([]);
    expect(lu.usagers).toEqual([]);
  });

  it('refuse un journal qui n’est pas une liste, sans jamais écraser le fichier', async () => {
    const chemin = path.join(dossier, 'donnees.json');
    const abime = {
      version: 1,
      usagers: [],
      sessions: [],
      sorties: [],
      blocages: [],
      signalements: [],
      audit: 'texte',
    };
    await writeFile(chemin, JSON.stringify(abime), 'utf8');
    await expect(creerMagasin(dossier).lire()).rejects.toThrow(/forme attendue/);
    expect(JSON.parse(await readFile(chemin, 'utf8'))).toEqual(abime);
  });

  it('écrit l’entrée dans la même transaction que l’action, puis la relit', async () => {
    const stockage = creerStockageJson(creerMagasin(dossier));
    await stockage.transaction(async (d) => {
      await noterEvenement(d, {
        action: 'compte.supprimer',
        acteurId: 'membre-2',
        acteurRole: 'membre',
        cibleType: 'compte',
        cibleId: 'membre-2',
      });
    });
    const lu = await stockage.lire((d) => d.audit.recents(10));
    expect(lu.map((e) => e.action)).toEqual(['compte.supprimer']);
  });

  it('une transaction qui échoue n’écrit ni action ni trace', async () => {
    const stockage = creerStockageJson(creerMagasin(dossier));
    await expect(
      stockage.transaction(async (d) => {
        await noterEvenement(d, {
          action: 'compte.supprimer',
          acteurId: 'membre-2',
          acteurRole: 'membre',
          cibleType: 'compte',
          cibleId: 'membre-2',
        });
        throw new Error('échec volontaire');
      }),
    ).rejects.toThrow('échec volontaire');
    expect(await stockage.lire((d) => d.audit.recents(10))).toEqual([]);
  });
});
