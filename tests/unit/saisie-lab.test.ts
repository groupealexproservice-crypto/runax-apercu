import { describe, expect, it } from 'vitest';
import { distanceCourseLab, lireDateLab, lireKmLab, lireTempsLab } from '@/lib/domain/saisie-lab';

describe('saisie du laboratoire', () => {
  it('lit une date ISO, des kilomètres et un temps, et refuse le reste', () => {
    expect(lireDateLab('2026-12-26')).toBe('2026-12-26');
    expect(lireDateLab('26/12/2026')).toBeNull();
    expect(lireKmLab('10,5')).toBe(10_500);
    expect(lireKmLab('0')).toBeNull();
    // Mêmes bornes que le journal : 300 km au plus.
    expect(lireKmLab('300')).toBe(300_000);
    expect(lireKmLab('300,1')).toBeNull();
    expect(lireKmLab('9'.repeat(12))).toBeNull();
    // 0,0001 km s’arrondit à zéro mètre.
    expect(lireKmLab('0,0001')).toBeNull();
    expect(lireTempsLab('45:12')).toBe(2712);
    expect(lireTempsLab('1:23:45')).toBe(5025);
    expect(lireTempsLab('abc')).toBeNull();
    expect(distanceCourseLab('10000')).toBe(10_000);
    expect(distanceCourseLab('5000')).toBeNull();
  });
});
