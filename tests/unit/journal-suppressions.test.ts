/**
 * Trace des suppressions de comptes dans le journal du serveur (C3) : format de la ligne, lecture dans un journal
 * d'hébergeur quel qu'en soit l'habillage, lignes altérées, doublons et fusion des sources.
 */
import { describe, expect, it } from 'vitest';
import type { EvenementAudit } from '@/lib/domain/audit';
import {
  ligneSuppression,
  lireSuppressions,
  MARQUE_SUPPRESSION,
  suppressionDepuisEvenement,
} from '@/lib/serveur/journal-suppressions';
import { fusionnerSuppressions } from '@/lib/serveur/sauvegarde/suppressions';

function suppression(id: string, compte: string, creeLe: string): EvenementAudit {
  return {
    id,
    creeLe,
    action: 'compte.supprimer',
    acteurId: compte,
    acteurRole: 'membre',
    cibleType: 'compte',
    cibleId: compte,
    signalementId: null,
  };
}

const A = suppression('5f0c1d2e-0000-4000-8000-00000000000a', 'compte-a', '2026-12-10T10:00:00.000Z');
const B = suppression('5f0c1d2e-0000-4000-8000-00000000000b', 'compte-b', '2026-12-11T08:30:15.250Z');

describe('ligne de suppression du journal du serveur', () => {
  it('ne contient que la marque, les identifiants et la date, sans guillemet ni barre oblique inverse', () => {
    expect(ligneSuppression(A)).toBe(
      `${MARQUE_SUPPRESSION} evenement=5f0c1d2e-0000-4000-8000-00000000000a compte=compte-a le=2026-12-10T10:00:00.000Z`,
    );
    expect(ligneSuppression(A)).not.toMatch(/["\\]/);
  });

  it('se relit telle quelle : aller-retour sans perte', () => {
    expect(lireSuppressions(ligneSuppression(B))).toEqual({
      suppressions: [suppressionDepuisEvenement(B)],
      illisibles: 0,
    });
  });

  it('se lit dans le journal d’un hébergeur : préfixe horodaté, ligne enveloppée en JSON, fins de ligne Windows', () => {
    const journal = [
      '2026-12-10T10:00:00.120Z stdout F ▲ Next.js prêt',
      `2026-12-10T10:00:00.130Z stdout F ${ligneSuppression(A)}`,
      JSON.stringify({ level: 'info', message: ligneSuppression(B), time: 1765447815250 }),
      'GET /communaute 200 12 ms',
    ].join('\r\n');
    expect(lireSuppressions(journal)).toEqual({
      suppressions: [suppressionDepuisEvenement(A), suppressionDepuisEvenement(B)],
      illisibles: 0,
    });
  });

  it('compte les lignes marquées mais altérées, sans les retenir', () => {
    const tronquee = ligneSuppression(A).slice(0, -10);
    const dateImpossible = ligneSuppression(B).replace('2026-12-11', '2026-13-45');
    const identifiantAltere = ligneSuppression(B).replace('compte=compte-b', 'compte=compte"b');
    const prolongee = `${ligneSuppression(A)}9`;
    expect(lireSuppressions([tronquee, dateImpossible, identifiantAltere, prolongee].join('\n'))).toEqual({
      suppressions: [],
      illisibles: 4,
    });
  });

  it('ne garde qu’une fois une suppression lue deux fois (journal exporté en double)', () => {
    const journal = [ligneSuppression(A), ligneSuppression(B), ligneSuppression(A)].join('\n');
    expect(lireSuppressions(journal).suppressions).toEqual([
      suppressionDepuisEvenement(A),
      suppressionDepuisEvenement(B),
    ]);
  });

  it('un journal sans suppression ne donne rien', () => {
    expect(lireSuppressions('')).toEqual({ suppressions: [], illisibles: 0 });
  });
});

describe('fusion des sources de suppressions', () => {
  it('une suppression vue dans les deux sources ne compte qu’une fois ; ordre chronologique', () => {
    const a = suppressionDepuisEvenement(A);
    const b = suppressionDepuisEvenement(B);
    const memeInstant = { evenementId: '0-premier', compteId: 'compte-c', supprimeLe: a.supprimeLe };
    expect(fusionnerSuppressions([b, a], [a, memeInstant])).toEqual([memeInstant, a, b]);
    expect(fusionnerSuppressions()).toEqual([]);
  });
});
