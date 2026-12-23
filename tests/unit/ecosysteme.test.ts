import { describe, expect, it } from 'vitest';
import en from '@/messages/en.json';
import fr from '@/messages/fr.json';
import { PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { ESPACE_IDS, ESPACES, HUB_HREF, titreDeEspace } from '@/lib/ecosysteme/espaces';
import { MARQUE, signatureDe } from '@/lib/ecosysteme/marque';
import { getT } from '@/lib/i18n/messages';

const RESTE_FRANCAIS =
  /[«»]|\s[:;?!]|\b(le|la|les|de|des|du|un|une|au|aux|et|ou|est|sont|sera|vous|votre|vos|sur|pour|dans|avec|sans|pas|ne|que|qui|ce|cette)\b/i;

describe('écosystème BENEX ATHLETIC', () => {
  it('nomme les huit espaces, chacun avec une adresse et des titres distincts', () => {
    expect(ESPACES.map((e) => e.id)).toEqual([...ESPACE_IDS]);
    expect(new Set(ESPACES.map((e) => e.href)).size).toBe(8);
    for (const espace of ESPACES) {
      expect(espace.titre.fr).not.toBe(espace.titre.en);
      expect(espace.titre.en).not.toMatch(RESTE_FRANCAIS);
      expect(espace.resume.en).not.toMatch(RESTE_FRANCAIS);
      expect(titreDeEspace(espace.href, 'fr')).toBe(espace.titre.fr);
      expect(titreDeEspace(espace.href, 'en')).toBe(espace.titre.en);
    }
    expect(titreDeEspace(HUB_HREF, 'en')).toBe('Spaces');
  });

  it('garde le coaching humain à 35 $ CA avant taxes et la signature', () => {
    expect(PRIX_ABONNEMENT_HT_CENTS).toBe(3500);
    expect(getT('fr')('meta.siteName')).toBe(MARQUE);
    expect(getT('en')('meta.siteName')).toBe(MARQUE);
    expect(en.meta.tagline).toBe(signatureDe('en'));
    expect(fr.meta.tagline).toBe(signatureDe('fr'));
    expect(JSON.stringify(fr)).not.toMatch(/\bRUNAX\b/);
    expect(JSON.stringify(en)).not.toMatch(/\bRUNAX\b/);
  });
});
