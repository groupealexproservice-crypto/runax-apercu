import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { createElement } from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { PageCampagne } from '@/lib/serveur/campagnes';

/**
 * Image montrée quand la page d'un challenge est partagée dans une messagerie ou un réseau. Elle est vraiment dessinée ;
 * seul le challenge est simulé.
 */
const etat = vi.hoisted(() => ({ challenge: null as unknown, langues: ['fr', 'en'], rendus: 0 }));

vi.mock('server-only', () => ({}));
vi.mock('@/lib/config', () => ({
  config: {
    get langues() {
      return etat.langues;
    },
  },
}));
vi.mock('@/lib/serveur/campagnes', () => ({
  campagneParAdresse: async (slug: string, vue: { usagerId: string | null; estAdmin: boolean }) =>
    slug === 'hiver' && vue.usagerId === null && !vue.estAdmin ? (etat.challenge as PageCampagne) : null,
}));
vi.mock('next/og', async (importOriginal) => {
  const { ImageResponse } = await importOriginal<typeof import('next/og')>();
  return {
    ImageResponse: class extends ImageResponse {
      constructor(...arguments_: ConstructorParameters<typeof ImageResponse>) {
        super(...arguments_);
        etat.rendus += 1;
      }
    },
  };
});

const { GET } = await import('@/app/challenges/[slug]/partage.png/route');
const { COULEURS_IMAGE } = await import('@/lib/ecosysteme/couleurs-image');
const { imagePng, texteAffichable } = await import('@/lib/serveur/image-partage');

const demander = (slug: string, suite = '') =>
  GET(new Request(`http://localhost/challenges/${slug}/partage.png${suite}`), { params: Promise.resolve({ slug }) });

/** Dimensions écrites dans l'en-tête d'un PNG. */
function dimensions(octets: Buffer): [number, number] {
  expect(octets.subarray(0, 8)).toEqual(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  return [octets.readUInt32BE(16), octets.readUInt32BE(20)];
}

beforeEach(() => {
  etat.rendus = 0;
  etat.langues = ['fr', 'en'];
  etat.challenge = {
    titreFr: 'Hiver ensemble',
    titreEn: 'Winter together',
    accrocheFr: 'Un même total, une sortie à la fois.',
    accrocheEn: 'One shared total, one run at a time.',
    descriptionFr: '',
    descriptionEn: '',
    debut: '2026-12-01',
    fin: '2026-12-31',
  };
});

describe('image de partage d’un challenge', () => {
  it('un PNG de 1 200 × 630 dans la langue demandée, dessiné une fois puis gardé', async () => {
    const [francais, encore, anglais] = [
      await demander('hiver'),
      await demander('hiver', '?langue=fr'),
      await demander('hiver', '?langue=en'),
    ];
    for (const reponse of [francais, encore, anglais]) {
      expect(reponse.status).toBe(200);
      expect(reponse.headers.get('content-type')).toBe('image/png');
      expect(reponse.headers.get('cache-control')).toBe('public, max-age=3600');
    }
    const octets = await Promise.all([francais, encore, anglais].map(async (r) => Buffer.from(await r.arrayBuffer())));
    const empreintes = octets.map((o) => createHash('sha256').update(o).digest('hex'));
    for (const image of octets) expect(dimensions(image)).toEqual([1200, 630]);
    expect(empreintes[1]).toBe(empreintes[0]);
    expect(empreintes[2]).not.toBe(empreintes[0]);
    expect(etat.rendus).toBe(2);
  });

  it('un texte corrigé par l’équipe donne une nouvelle image', async () => {
    const avant = Buffer.from(await (await demander('hiver')).arrayBuffer());
    etat.challenge = { ...(etat.challenge as object), titreFr: 'Hiver, ensemble' };
    const apres = Buffer.from(await (await demander('hiver')).arrayBuffer());
    expect(apres.equals(avant)).toBe(false);
  });

  it('une langue inconnue ou pas encore servie revient au français', async () => {
    etat.challenge = { ...(etat.challenge as object), titreFr: 'Repli' };
    const francais = Buffer.from(await (await demander('hiver')).arrayBuffer());
    expect(Buffer.from(await (await demander('hiver', '?langue=xx')).arrayBuffer()).equals(francais)).toBe(true);
    etat.langues = ['fr'];
    expect(Buffer.from(await (await demander('hiver', '?langue=en')).arrayBuffer()).equals(francais)).toBe(true);
  });

  it('un challenge absent, ou un brouillon, n’a pas d’image', async () => {
    const reponse = await demander('absent');
    expect(reponse.status).toBe(404);
    expect(etat.rendus).toBe(0);
  });
});

describe('images gardées en mémoire', () => {
  it('soixante au plus : la plus ancienne s’en va, les autres ne sont pas redessinées', async () => {
    const petite = (cle: number) =>
      imagePng(`carre-${cle}`, createElement('div', { style: { display: 'flex' } }), { width: 8, height: 8 });
    const premiere = await petite(0);
    const deuxieme = await petite(1);
    await Promise.all(Array.from({ length: 58 }, (_, rang) => petite(rang + 2)));
    expect(etat.rendus).toBe(60);
    await petite(60);
    expect(await petite(1)).toBe(deuxieme);
    expect(etat.rendus).toBe(61);
    expect(await petite(0)).not.toBe(premiere);
    expect(etat.rendus).toBe(62);
  });
});

describe('dessin', () => {
  it('ne garde que les caractères de la police : aucun n’est cherché ailleurs', () => {
    expect(texteAffichable('Défi d’hiver : 100 km à cœur « ouvert » 🎉 — تونس')).toBe(
      'Défi d’hiver : 100 km à cœur « ouvert » —',
    );
    expect(texteAffichable('30\u00a0km, 1\u202f000\u00a0m')).toBe('30 km, 1 000 m');
  });

  it('reprend les couleurs du thème sombre', () => {
    const sombre = readFileSync('app/styles/base.css', 'utf8').split("html[data-theme='clair']")[0] ?? '';
    for (const couleur of Object.values(COULEURS_IMAGE)) expect(sombre).toContain(`: ${couleur};`);
  });
});
