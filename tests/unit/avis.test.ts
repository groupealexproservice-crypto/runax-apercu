import { describe, expect, it } from 'vitest';
import {
  avisVoulu,
  cleAvis,
  courrielVoulu,
  departAAnnoncer,
  REGLAGES_PAR_DEFAUT,
  rappelDeSemaineDu,
  TYPES_AVIS,
  type ReglagesAvis,
} from '@/lib/domain/avis';

const reglages = (plus: Partial<ReglagesAvis> = {}): ReglagesAvis => ({ ...REGLAGES_PAR_DEFAUT, ...plus });

describe('avis d’un club ou d’un challenge', () => {
  it('arrivent dans le site par défaut, sans aucun courriel ; un rappel de courir attend qu’on le demande', () => {
    expect(TYPES_AVIS.filter((type) => !avisVoulu(type, REGLAGES_PAR_DEFAUT, true))).toEqual(['challenge-rappel']);
    expect(TYPES_AVIS.some((type) => courrielVoulu(type, REGLAGES_PAR_DEFAUT))).toBe(false);
  });

  it('chaque réglage coupe ses avis, et eux seuls', () => {
    const coupes = (plus: Partial<ReglagesAvis>) =>
      TYPES_AVIS.filter((type) => !avisVoulu(type, reglages({ rappelsChallenge: true, ...plus }), true));
    expect(coupes({ nouvellesSorties: false })).toEqual(['sortie-nouvelle']);
    expect(coupes({ changements: false })).toEqual(['sortie-modifiee', 'sortie-annulee']);
    expect(coupes({ rappels: false })).toEqual(['sortie-rappel']);
    expect(coupes({ publications: false })).toEqual(['publication']);
    expect(coupes({ challenges: false })).toEqual(['challenge-depart', 'challenge-semaine']);
    expect(coupes({ rappelsChallenge: false })).toEqual(['challenge-rappel']);
    // Un nouveau règlement change ce à quoi la personne a dit oui : il lui est toujours dit.
    const muets = { nouvellesSorties: false, changements: false, rappels: false, publications: false };
    const recus = { ...muets, challenges: false, rappelsChallenge: false };
    expect(TYPES_AVIS.filter((type) => avisVoulu(type, reglages(recus), true))).toEqual([
      'club-role',
      'club-retrait',
      'challenge-reglement',
    ]);
  });

  it('un club coupé se tait, sauf pour une sortie où la personne a répondu et pour sa place dans le club', () => {
    expect(TYPES_AVIS.filter((type) => avisVoulu(type, REGLAGES_PAR_DEFAUT, false))).toEqual([
      'sortie-modifiee',
      'sortie-annulee',
      'sortie-rappel',
      'club-role',
      'club-retrait',
      // Un challenge n'a pas de club à couper.
      'challenge-depart',
      'challenge-semaine',
      'challenge-reglement',
    ]);
  });

  it('le courriel, demandé, ne double que ce qui presse : un changement, une annulation, un rappel', () => {
    const demandes = reglages({ courriel: true, rappelsChallenge: true });
    expect(TYPES_AVIS.filter((type) => courrielVoulu(type, demandes))).toEqual([
      'sortie-modifiee',
      'sortie-annulee',
      'sortie-rappel',
      'challenge-reglement',
      'challenge-rappel',
    ]);
    // Un avis coupé ne part pas non plus par courriel.
    expect(courrielVoulu('sortie-rappel', reglages({ courriel: true, rappels: false }))).toBe(false);
    expect(courrielVoulu('challenge-rappel', reglages({ courriel: true }))).toBe(false);
  });

  it('une clé dit de quoi parle l’avis : la sortie, sinon le club ; la semaine, sinon le challenge', () => {
    expect(cleAvis({ type: 'sortie-annulee', clubId: 'k1', evenementId: 'e1' })).toBe('sortie-annulee:e1');
    expect(cleAvis({ type: 'publication', clubId: 'k1', evenementId: null })).toBe('publication:k1');
    expect(cleAvis({ type: 'challenge-semaine', campagneId: 'c1', periodeId: 'p1' })).toBe('challenge-semaine:p1');
    expect(cleAvis({ type: 'challenge-depart', campagneId: 'c1', periodeId: null })).toBe('challenge-depart:c1');
  });
});

describe('quand part l’avis d’un challenge', () => {
  const MONTREAL = 'America/Montreal';
  /** En décembre, Montréal a cinq heures de retard sur UTC. */
  const a = (jour: string, heure: string) => new Date(`${jour}T${heure}:00-05:00`);

  it('le rappel : l’avant-dernier et le dernier jour de la semaine, entre neuf heures et vingt et une heures', () => {
    const semaine = { debut: '2026-12-07', fin: '2026-12-13' };
    const du = (jour: string, heure: string) => rappelDeSemaineDu(semaine, MONTREAL, a(jour, heure));
    expect(du('2026-12-11', '12:00')).toBe(false);
    expect(du('2026-12-12', '08:59')).toBe(false);
    expect(du('2026-12-12', '09:00')).toBe(true);
    expect(du('2026-12-12', '20:59')).toBe(true);
    expect(du('2026-12-12', '21:00')).toBe(false);
    expect(du('2026-12-13', '08:00')).toBe(false);
    expect(du('2026-12-13', '10:00')).toBe(true);
    expect(du('2026-12-14', '10:00')).toBe(false);
  });

  it('le rappel d’une semaine d’un seul jour part ce jour-là', () => {
    const semaine = { debut: '2026-12-13', fin: '2026-12-13' };
    expect(rappelDeSemaineDu(semaine, MONTREAL, a('2026-12-12', '12:00'))).toBe(false);
    expect(rappelDeSemaineDu(semaine, MONTREAL, a('2026-12-13', '12:00'))).toBe(true);
  });

  it('l’heure est celle du challenge, pas celle du serveur', () => {
    const semaine = { debut: '2026-12-07', fin: '2026-12-13' };
    // Midi à Montréal, dix-huit heures à Paris, deux heures du matin à Tokyo le lendemain.
    const midi = a('2026-12-12', '12:00');
    expect(rappelDeSemaineDu(semaine, 'Europe/Paris', midi)).toBe(true);
    expect(rappelDeSemaineDu(semaine, 'Asia/Tokyo', midi)).toBe(false);
  });

  it('le départ s’annonce le premier jour, ou les deux suivants si le serveur était arrêté', () => {
    const du = (jour: string, heure = '00:00') => departAAnnoncer('2026-12-07', MONTREAL, a(jour, heure));
    expect(du('2026-12-06', '23:59')).toBe(false);
    expect(du('2026-12-07')).toBe(true);
    expect(du('2026-12-09', '23:59')).toBe(true);
    expect(du('2026-12-10')).toBe(false);
  });
});
