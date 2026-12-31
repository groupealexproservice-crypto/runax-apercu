import { describe, expect, it } from 'vitest';
import {
  distanceCourseLab,
  lireDateLab,
  lireDisciplineLab,
  lireKmLab,
  lireObjectifLab,
  lireTempsLab,
} from '@/lib/domain/saisie-lab';

describe('saisie du laboratoire', () => {
  it('lit une date ISO, des kilomètres et un temps, et refuse le reste', () => {
    expect(lireDateLab('2026-12-26')).toBe('2026-12-26');
    expect(lireDateLab('26/12/2026')).toBeNull();
    expect(lireKmLab('10,5')).toBe(10_500);
    expect(lireKmLab('0')).toBeNull();
    expect(lireTempsLab('45:12')).toBe(2712);
    expect(lireTempsLab('1:23:45')).toBe(5025);
    expect(lireTempsLab('abc')).toBeNull();
    expect(distanceCourseLab('10000')).toBe(10_000);
    expect(distanceCourseLab('5000')).toBeNull();
    expect(lireDisciplineLab('')).toBeNull();
    expect(lireDisciplineLab('route')).toBe('route');
    expect(lireDisciplineLab('natation')).toBeUndefined();
    expect(lireObjectifLab('  10 km  ')).toBe('10 km');
    expect(lireObjectifLab('x'.repeat(201))).toBeUndefined();
  });
});
