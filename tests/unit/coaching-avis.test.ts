import { describe, expect, it } from 'vitest';
import { AVIS_COACHING, AVIS_COACHING_EN, avisCoaching } from '@/lib/domain/coaching';

describe('avis affiché après une décision', () => {
  it('affiche le texte fixe correspondant à un code connu', () => {
    expect(avisCoaching('programme-publie')).toBe(AVIS_COACHING['programme-publie']);
    expect(avisCoaching('proposition-acceptee')).toContain('Coaching accepté');
  });

  it('chaque avis existe en anglais, sans reste de français ; sans langue, il est en français', () => {
    expect(Object.keys(AVIS_COACHING_EN).sort()).toEqual(Object.keys(AVIS_COACHING).sort());
    for (const [code, texte] of Object.entries(AVIS_COACHING_EN)) {
      expect(avisCoaching(code, 'en'), code).toBe(texte);
      expect(texte, code).not.toMatch(/[«»’]|\b(le|la|les|des|du|est|sont|votre|vous|pour|programmes?)\b/i);
      expect(avisCoaching(code), code).toBe(avisCoaching(code, 'fr'));
      expect(avisCoaching(code, 'fr'), code).not.toBe(texte);
    }
    expect(avisCoaching('proposition-acceptee', 'en')).toBe('Coaching accepted. Your coach can now write for you.');
    expect(avisCoaching('suivi-termine', 'en')).toBe(
      'Coaching ended. The published programs are no longer visible to you.',
    );
  });

  it('n’affiche rien pour un code absent, inconnu, répété ou emprunté aux propriétés de l’objet, dans chaque langue', () => {
    expect(avisCoaching(undefined)).toBeNull();
    expect(avisCoaching('texte libre')).toBeNull();
    expect(avisCoaching(['programme-publie', 'programme-publie'])).toBeNull();
    expect(avisCoaching('constructor')).toBeNull();
    expect(avisCoaching('__proto__')).toBeNull();
    expect(avisCoaching(undefined, 'en')).toBeNull();
    expect(avisCoaching('texte libre', 'en')).toBeNull();
    expect(avisCoaching('constructor', 'en')).toBeNull();
  });
});
