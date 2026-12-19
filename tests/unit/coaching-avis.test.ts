import { describe, expect, it } from 'vitest';
import { AVIS_COACHING, avisCoaching } from '@/lib/domain/coaching';

describe('avis affiché après une décision', () => {
  it('affiche le texte fixe correspondant à un code connu', () => {
    expect(avisCoaching('programme-publie')).toBe(AVIS_COACHING['programme-publie']);
    expect(avisCoaching('proposition-acceptee')).toContain('Coaching accepté');
  });

  it('n’affiche rien pour un code absent, inconnu, répété ou emprunté aux propriétés de l’objet', () => {
    expect(avisCoaching(undefined)).toBeNull();
    expect(avisCoaching('texte libre')).toBeNull();
    expect(avisCoaching(['programme-publie', 'programme-publie'])).toBeNull();
    expect(avisCoaching('constructor')).toBeNull();
    expect(avisCoaching('__proto__')).toBeNull();
  });
});
