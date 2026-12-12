import { describe, expect, it } from 'vitest';
import { formaterPrix, formaterTaux } from '@/domain/format';

const espaces = (s: string) => s.replace(/[\u00a0\u202f]/g, ' ');

describe('formats', () => {
  it('affiche les prix en dollars canadiens en français', () => {
    expect(espaces(formaterPrix(3500, 'fr'))).toBe('35 $');
    expect(espaces(formaterPrix(4024, 'fr'))).toBe('40,24 $');
  });
  it('garde des dollars canadiens en anglais', () => {
    expect(formaterPrix(4024, 'en')).toBe('$40.24');
  });
  it('affiche les taux exacts', () => {
    expect(espaces(formaterTaux(9975, 'fr'))).toBe('9,975 %');
    expect(formaterTaux(5000, 'en')).toBe('5%');
  });
});
