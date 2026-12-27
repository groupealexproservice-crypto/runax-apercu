import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { trouverContenu } from '@/lib/contenu';

const polices = [
  ['@fontsource/barlow-condensed', '5.3.1', 'barlow-condensed-latin-600-normal.woff'],
  ['@fontsource/barlow-condensed', '5.3.1', 'barlow-condensed-latin-700-normal.woff'],
  ['@fontsource/barlow-condensed', '5.3.1', 'barlow-condensed-latin-700-normal.woff2'],
  ['@fontsource/barlow-condensed', '5.3.1', 'barlow-condensed-latin-800-normal.woff2'],
  ['@fontsource-variable/inter', '5.3.2', 'inter-latin-wght-normal.woff2'],
] as const;

const avis = [
  {
    href: '/licences/barlow-condensed-OFL-1.1.txt',
    source: 'node_modules/@fontsource/barlow-condensed/LICENSE',
    sha256: '046ee27d8bddc6b6ee08eee53c96dbf3ec1f6df561644e018507dd8ffcb11d31',
  },
  {
    href: '/licences/inter-OFL-1.1.txt',
    source: 'node_modules/@fontsource-variable/inter/LICENSE',
    sha256: '3b0a5fca3d17942cde889069889dedbbbd075e9b599968c82a95f4d944e9b345',
  },
];

describe('avis des polices distribuées', () => {
  it.each(avis)('reproduit sans changement le fichier source $href', ({ href, source, sha256 }) => {
    const octets = readFileSync(`public${href}`);
    expect(createHash('sha256').update(octets).digest('hex')).toBe(sha256);
    expect(octets.equals(readFileSync(source))).toBe(true);
    expect(octets.toString('utf8')).toMatch(/SIL OPEN FONT LICENSE Version 1\.1/i);
    expect(octets.toString('utf8')).toMatch(/copyright/i);
  });

  it.each(polices)('associe la police %s à son paquet source %s (%s)', (paquet, version, fichier) => {
    expect(JSON.parse(readFileSync(`node_modules/${paquet}/package.json`, 'utf8')).version).toBe(version);
    expect(readFileSync(`app/fonts/${fichier}`).equals(readFileSync(`node_modules/${paquet}/files/${fichier}`))).toBe(
      true,
    );
  });

  it.each(['fr', 'en'] as const)('les deux avis sont liés depuis la section des polices en %s', (langue) => {
    const page = trouverContenu('/legal/licences', langue);
    const section = page?.sections.find((s) => s.titre === (langue === 'fr' ? 'Polices' : 'Fonts'));
    expect(section?.liens?.map((lien) => lien.href)).toEqual(avis.map(({ href }) => href));
    for (const lien of section?.liens ?? []) {
      expect(lien.texte).toMatch(/OFL 1\.1/);
      expect(lien.hrefLang).toBe('en');
    }
  });
});
