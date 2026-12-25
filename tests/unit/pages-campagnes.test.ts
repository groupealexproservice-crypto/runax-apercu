import { createElement, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { EtatForm } from '@/lib/actions/formulaire';
import { REGLES_PAR_DEFAUT, SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import type { Locale } from '@/lib/i18n/locales';
import type { CarteCampagne, MaCampagne, MaParticipation, PageCampagne } from '@/lib/serveur/campagnes';
import type { PartenairesDuChallenge } from '@/lib/serveur/partenaires';
import { fil, liens, textes, verifierAnglais } from '../partages/pages-rendues';

/**
 * Challenges collectifs rendus par le serveur dans chaque langue : catalogue, page d'un challenge, règlement et carte de
 * Mon espace. Le compte, la langue et les données sont simulés ; règles du serveur dans tests/partages/campagnes-serveur.ts,
 * parcours complets dans tests/e2e/challenges-collectifs.spec.ts.
 */
interface Compte {
  id: string;
  estAdmin: boolean;
  politiqueAJour: boolean;
  adresseConfirmee: boolean;
}

const etat = vi.hoisted(() => ({
  langue: 'fr' as Locale,
  formulaire: {} as EtatForm,
  compte: null as Compte | null,
  catalogue: [] as CarteCampagne[],
  page: null as PageCampagne | null,
  miennes: [] as MaCampagne[],
  soutiens: { partenaires: [], avantages: [], lots: [], regles: null } as PartenairesDuChallenge,
  soutiensLus: [] as unknown[][],
}));

vi.mock('server-only', () => ({}));
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }));
vi.mock('next/headers', () => ({
  headers: async () => new Headers(),
  cookies: async () => ({ get: () => undefined }),
}));
vi.mock('react', async (importOriginal) => {
  const react = await importOriginal<typeof import('react')>();
  return { ...react, useActionState: (action: unknown) => [etat.formulaire, action, false] };
});
vi.mock('next/navigation', async (importOriginal) => ({
  ...(await importOriginal<typeof import('next/navigation')>()),
  usePathname: () => '/',
  notFound: () => {
    throw new Error('page introuvable');
  },
}));
vi.mock('@/lib/i18n/serveur', () => ({
  langueDeLaRequete: async () => etat.langue,
  adresseDansLaLangue: async (href: string) => href,
}));
vi.mock('@/lib/serveur/vue', () => ({
  usagerConnecte: async () => etat.compte,
  usagerCourant: async () => (etat.compte?.politiqueAJour ? etat.compte : null),
  vueDe: (compte: Compte | null) => ({ usagerId: compte?.id ?? null, estAdmin: compte?.estAdmin ?? false }),
}));
vi.mock('@/lib/serveur/campagnes', () => ({
  catalogueCampagnes: async () => etat.catalogue,
  campagneParAdresse: async (slug: string) => (etat.page?.slug === slug ? etat.page : null),
  mesCampagnes: async () => etat.miennes,
}));
vi.mock('@/lib/serveur/partenaires', () => ({
  partenairesDuChallenge: async (...parametres: unknown[]) => {
    etat.soutiensLus.push(parametres);
    return etat.soutiens;
  },
}));
vi.mock('@/lib/actions/campagnes', () => ({ participerAuChallenge: async () => ({}) }));
vi.mock('@/lib/actions/partenaires', () => ({ lireMonCode: async () => ({}) }));
// Le vrai composant lit le nonce de la requête ; ici, seul compte ce qu'il écrit.
vi.mock('@/components/seo/DonneesStructurees', async () => {
  const { serialiserJsonLd } = await import('@/lib/donnees-structurees');
  return {
    DonneesStructurees: ({ donnees }: { donnees: object }) =>
      createElement('script', {
        type: 'application/ld+json',
        dangerouslySetInnerHTML: { __html: serialiserJsonLd(donnees) },
      }),
  };
});

const { FournisseurLangue } = await import('@/components/i18n/Langue');
const catalogue = await import('@/app/challenges/page');
const challenge = await import('@/app/challenges/[slug]/page');
const reglement = await import('@/app/challenges/[slug]/reglement/page');
const { CarteChallengeEspace } = await import('@/components/campagnes/CarteChallengeEspace');

const MEMBRE: Compte = { id: 'ana', estAdmin: false, politiqueAJour: true, adresseConfirmee: true };
const ADRESSE = '/challenges/decembre-ensemble';

const CARTE: CarteCampagne = {
  id: 'c1',
  slug: 'decembre-ensemble',
  statut: 'publiee',
  phase: 'en-cours',
  demonstration: false,
  titreFr: 'Décembre ensemble',
  titreEn: 'December together',
  accrocheFr: 'Un mois, une somme commune.',
  accrocheEn: 'One month, one shared sum.',
  debut: '2026-12-01',
  fin: '2026-12-31',
  fuseau: 'America/Montreal',
  objectifM: 2_000_000,
  total: { metres: 1_236_400, activites: 168, participants: 42, calculeLe: '2026-12-16T15:00:00.000Z' },
};

const PAGE: PageCampagne = {
  ...CARTE,
  descriptionFr: 'Premier paragraphe.\n\nSecond paragraphe.',
  descriptionEn: 'First paragraph.\n\nSecond paragraph.',
  semaines: [
    { numero: 1, debut: '2026-12-01', fin: '2026-12-06', phase: 'finie', close: true, metres: 312_000 },
    { numero: 2, debut: '2026-12-07', fin: '2026-12-13', phase: 'finie', close: false, metres: null },
    { numero: 3, debut: '2026-12-14', fin: '2026-12-20', phase: 'en-cours', close: false, metres: null },
    { numero: 4, debut: '2026-12-21', fin: '2026-12-31', phase: 'a-venir', close: false, metres: null },
  ],
  reglement: [
    {
      version: 1,
      effetLe: '2026-12-01',
      creeLe: '2026-11-20T15:00:00.000Z',
      regles: REGLES_PAR_DEFAUT,
      resumeFr: '',
      resumeEn: '',
      enVigueur: false,
    },
    {
      version: 2,
      effetLe: '2026-12-10',
      creeLe: '2026-12-08T15:00:00.000Z',
      regles: { ...REGLES_PAR_DEFAUT, saisieManuelle: false, distanceMinM: 1500 },
      resumeFr: 'Une sortie écrite à la main ne compte plus.',
      resumeEn: 'A run entered by hand no longer counts.',
      enVigueur: true,
    },
  ],
  moi: null,
};

const MOI: MaParticipation = {
  statut: 'active',
  inscritLe: '2026-12-02T15:00:00.000Z',
  versionRegles: 1,
  metres: 12_400,
  comptees: 2,
  semaines: [
    { ...semaine(0), admissible: true, raison: null, metres: 7400, comptees: 1 },
    { ...semaine(1), admissible: true, raison: null, metres: 5000, comptees: 1 },
    { ...semaine(2), admissible: false, raison: 'distance', metres: 0, comptees: 0 },
    { ...semaine(3), admissible: false, raison: 'aucune-sortie', metres: 0, comptees: 0 },
  ],
  sorties: [
    { sortieId: 's3', date: '2026-12-15', distanceM: 900, metres: 0, raison: 'distance' },
    { sortieId: 's2', date: '2026-12-08', distanceM: 5000, metres: 5000, raison: null },
    { sortieId: 's1', date: '2026-12-05', distanceM: 7400, metres: 7400, raison: null },
    { sortieId: 's0', date: null, distanceM: null, metres: 0, raison: null },
  ],
};

function semaine(rang: number) {
  const { numero, debut, fin, phase, close } = PAGE.semaines[rang] as PageCampagne['semaines'][number];
  return { numero, debut, fin, phase, close };
}

async function rendre(langue: Locale, page: () => Promise<ReactNode>): Promise<string> {
  etat.langue = langue;
  const contenu = await page();
  return renderToStaticMarkup(createElement(FournisseurLangue, { langue, langues: ['fr', 'en'] }, contenu)).replace(
    /[\u00a0\u202f]/g,
    ' ',
  );
}

const params = Promise.resolve({ slug: 'decembre-ensemble' });
const rendreChallenge = (langue: Locale = 'fr') => rendre(langue, () => challenge.default({ params }));
const rendreCatalogue = (langue: Locale = 'fr', filtre?: string) =>
  rendre(langue, () => catalogue.default({ searchParams: Promise.resolve(filtre ? { etat: filtre } : {}) }));

beforeEach(() => {
  etat.langue = 'fr';
  etat.formulaire = {};
  etat.soutiens = { partenaires: [], avantages: [], lots: [], regles: null };
  etat.soutiensLus = [];
  etat.compte = null;
  etat.catalogue = [CARTE];
  etat.page = PAGE;
  etat.miennes = [];
});

/** Vrai si un texte du HTML, une fois ses balises retirées, contient cette phrase. */
const dit = (html: string) => {
  const tout = textes(html).join(' ').replace(/\s+/g, ' ');
  return (phrase: string) => tout.includes(phrase);
};

describe('catalogue des challenges collectifs', () => {
  const autres: CarteCampagne[] = [
    {
      ...CARTE,
      id: 'c2',
      slug: 'hiver',
      titreFr: 'Hiver',
      titreEn: 'Winter',
      phase: 'a-venir',
      debut: '2027-01-04',
      fin: '2027-01-31',
      total: null,
    },
    { ...CARTE, id: 'c3', slug: 'automne', titreFr: 'Automne', titreEn: 'Fall', phase: 'terminee', statut: 'archivee' },
  ];

  it('montre chaque challenge avec sa phase, ses dates et son total réel', async () => {
    etat.catalogue = [CARTE, ...autres];
    const html = await rendreCatalogue();
    const contient = dit(html);
    expect(liens(html)).toEqual(expect.arrayContaining([ADRESSE, '/challenges/hiver', '/challenges/automne']));
    expect(contient('Du 1er au 31 décembre 2026')).toBe(true);
    expect(contient('1 236,4 km sur 2 000 km')).toBe(true);
    expect(contient('Le compteur démarre le 4 janvier 2027.')).toBe(true);
    expect(contient('Terminé')).toBe(true);
    verifierAnglais(await rendreCatalogue('en'));
  });

  it('filtre par phase, depuis l’adresse de la page ; un filtre inconnu montre tout', async () => {
    etat.catalogue = [CARTE, ...autres];
    const enCours = await rendreCatalogue('fr', 'en-cours');
    expect(enCours).toMatch(
      /<a [^>]*aria-current="true"[^>]*href="\/challenges\?etat=en-cours"|<a [^>]*href="\/challenges\?etat=en-cours"[^>]*aria-current="true"/,
    );
    expect(dit(enCours)('Décembre ensemble')).toBe(true);
    expect(dit(enCours)('Automne')).toBe(false);
    expect(dit(await rendreCatalogue('fr', 'terminee'))('Automne')).toBe(true);
    const inconnu = await rendreCatalogue('fr', 'nimporte');
    expect(dit(inconnu)('Hiver')).toBe(true);
    expect(dit(inconnu)('Automne')).toBe(true);
  });

  it('vide, dit quoi faire selon que la personne a un compte ou non', async () => {
    etat.catalogue = [];
    const visiteur = await rendreCatalogue();
    expect(dit(visiteur)('Aucun challenge collectif n’est publié pour l’instant.')).toBe(true);
    expect(liens(visiteur)).toContain('/compte/inscription');
    etat.compte = MEMBRE;
    const membre = await rendreCatalogue('fr', 'a-venir');
    expect(dit(membre)('Aucun challenge collectif n’est annoncé.')).toBe(true);
    expect(liens(membre)).toContain('/mon-espace/sorties');
    expect(liens(membre)).not.toContain('/compte/inscription');
    verifierAnglais(await rendreCatalogue('en'));
  });

  it('étiquette une démonstration', async () => {
    etat.catalogue = [{ ...CARTE, demonstration: true }];
    expect(dit(await rendreCatalogue())('Démonstration')).toBe(true);
  });
});

describe('page d’un challenge collectif', () => {
  it('à un visiteur : le total réel, les dates, l’heure, le règlement appliqué et l’inscription qui ramène ici', async () => {
    const html = await rendreChallenge();
    const contient = dit(html);
    expect(html).toMatch(/<h1[^>]*>Décembre ensemble<\/h1>/);
    expect(fil(html)).toEqual(['Accueil', 'Challenges collectifs', 'Décembre ensemble']);
    expect(contient('1 236,4 km sur 2 000 km')).toBe(true);
    expect(contient('61 % de l’objectif')).toBe(true);
    expect(contient('42 participants, 168 sorties comptées.')).toBe(true);
    expect(contient('Calculé le 16 décembre 2026 à 10 h 00 (heure de Montréal).')).toBe(true);
    expect(contient('Fuseau horaire Montréal')).toBe(true);
    expect(contient('Semaine 1 Du 1er au 6 décembre 2026 Close 312 km ensemble')).toBe(true);
    // Le règlement montré est celui en vigueur : saisie à la main refusée, 1,5 km au moins.
    expect(contient('Version 2, applicable à partir du 10 décembre 2026.')).toBe(true);
    expect(contient('Une sortie compte à partir de 1,5 km, cette distance comprise.')).toBe(true);
    expect(contient('une sortie écrite à la main ne compte pas : enregistrez-la en direct')).toBe(true);
    expect(contient('écrivez-la dans votre journal')).toBe(false);
    const suite = encodeURIComponent(ADRESSE);
    expect(liens(html)).toEqual(
      expect.arrayContaining([
        `/compte/inscription?suite=${suite}`,
        `/compte/connexion?suite=${suite}`,
        `${ADRESSE}/reglement`,
      ]),
    );
    expect(contient('Votre participation')).toBe(false);
    expect(html).not.toContain('<form');
    verifierAnglais(await rendreChallenge('en'));
  });

  it('sous le seuil, aucun nombre : la page dit quand le total s’affichera', async () => {
    etat.page = { ...PAGE, total: null };
    const html = await rendreChallenge();
    expect(dit(html)(`Le total s’affiche à partir de ${SEUIL_PUBLIC} participants.`)).toBe(true);
    expect(html).not.toContain('piste__faite');
    expect(dit(html)('km sur')).toBe(false);
  });

  it('avant le départ, puis une fois l’objectif dépassé ou sans objectif', async () => {
    etat.page = { ...PAGE, phase: 'a-venir', total: null };
    etat.compte = MEMBRE;
    const avant = dit(await rendreChallenge());
    expect(avant('Le compteur démarre le 1er décembre 2026.')).toBe(true);
    expect(avant('Vos sorties compteront à partir du 1er décembre 2026.')).toBe(true);
    etat.page = { ...PAGE, total: { ...PAGE.total!, metres: 2_140_000 } };
    const depasse = await rendreChallenge();
    expect(dit(depasse)('Objectif atteint')).toBe(true);
    expect(dit(depasse)('2 140 km sur 2 000 km')).toBe(true);
    expect(depasse).toMatch(/--part:\s*1(?=[;"])/);
    etat.page = { ...PAGE, objectifM: null };
    const libre = await rendreChallenge();
    expect(dit(libre)('1 236,4 km parcourus ensemble')).toBe(true);
    expect(libre).not.toContain('piste__faite');
    etat.page = { ...PAGE, total: { ...PAGE.total!, metres: 9000 } };
    expect(dit(await rendreChallenge())('Moins de 1 % de l’objectif')).toBe(true);
  });

  it('à une personne inscrite : ses kilomètres, ses semaines, et pourquoi une sortie ne compte pas', async () => {
    etat.compte = MEMBRE;
    etat.page = { ...PAGE, moi: MOI };
    const html = await rendreChallenge();
    const contient = dit(html);
    expect(contient('Vous participez depuis le 2 décembre 2026.')).toBe(true);
    expect(contient('12,4 km')).toBe(true);
    expect(contient('2 sur 4')).toBe(true);
    expect(contient('Validée')).toBe(true);
    expect(contient('À valider')).toBe(true);
    expect(contient('Plus courte que la distance minimale.')).toBe(true);
    expect(contient('5 km, le 8 décembre 2026')).toBe(true);
    expect(contient('Sortie déplacée hors des dates du challenge')).toBe(true);
    // Une semaine à venir ne reproche rien.
    expect(contient('Aucune sortie cette semaine-là.')).toBe(false);
    expect(liens(html)).toEqual(
      expect.arrayContaining(['/mon-espace/sorties/nouvelle', '/outils/import', '/mon-espace/sorties/s2']),
    );
    expect(liens(html).join(' ')).not.toContain('/compte/');
    expect(contient('Quitter le challenge')).toBe(true);
    verifierAnglais(await rendreChallenge('en'));
  });

  it('une semaine close sans sortie qui compte est dite non validée, avec sa raison', async () => {
    etat.compte = MEMBRE;
    const semaines = MOI.semaines.map((s, rang) =>
      rang === 0 ? { ...s, admissible: false, raison: 'aucune-sortie' as const, metres: 0, comptees: 0 } : s,
    );
    etat.page = { ...PAGE, moi: { ...MOI, semaines } };
    const contient = dit(await rendreChallenge());
    expect(contient('Non validée')).toBe(true);
    expect(contient('Aucune sortie cette semaine-là.')).toBe(true);
    expect(contient('1 sur 4')).toBe(true);
  });

  it('après un départ : ce que deviennent les kilomètres, et le retour possible', async () => {
    etat.compte = MEMBRE;
    etat.page = { ...PAGE, moi: { ...MOI, statut: 'quittee' } };
    const html = await rendreChallenge();
    expect(dit(html)('Vous avez quitté ce challenge.')).toBe(true);
    expect(dit(html)('Revenir dans le challenge')).toBe(true);
    expect(dit(html)('Quitter le challenge')).toBe(false);
  });

  it('la réponse à un geste ne survit pas au geste suivant', async () => {
    etat.compte = MEMBRE;
    etat.formulaire = { reussi: true, message: 'Réponse du geste précédent.' };
    // Inscrite : la réponse à « Rejoindre » se lit, le volet de départ ne répète rien.
    etat.page = { ...PAGE, moi: MOI };
    const inscrite = await rendreChallenge();
    expect(textes(inscrite).filter((texte) => texte === 'Réponse du geste précédent.')).toHaveLength(1);
    // Partie : la réponse au départ se lit, sans rien sous « Revenir ».
    etat.page = { ...PAGE, moi: { ...MOI, statut: 'quittee' } };
    const partie = await rendreChallenge();
    expect(textes(partie).filter((texte) => texte === 'Réponse du geste précédent.')).toHaveLength(1);
    // Un refus se lit sous le bouton qui l'a reçu, et il est annoncé.
    etat.formulaire = { message: 'Refus.' };
    expect(await rendreChallenge()).toMatch(
      /<button[^>]*aria-describedby="([^"]+)"[^>]*>.*?<p id="\1"[^>]*role="alert"/,
    );
  });

  it('dit ce qui manque avant de rejoindre : adresse à confirmer, politique à accepter, challenge terminé', async () => {
    etat.compte = { ...MEMBRE, adresseConfirmee: false };
    const adresse = await rendreChallenge();
    expect(dit(adresse)('confirmez d’abord votre adresse courriel')).toBe(true);
    expect(liens(adresse)).toContain('/mon-espace/securite');
    expect(adresse).not.toContain('<form');
    etat.compte = { ...MEMBRE, politiqueAJour: false };
    const politique = await rendreChallenge();
    expect(liens(politique)).toContain(`/compte/politique?suite=${encodeURIComponent(ADRESSE)}`);
    expect(politique).not.toContain('<form');
    etat.compte = MEMBRE;
    etat.page = { ...PAGE, phase: 'terminee', statut: 'archivee' };
    const fini = await rendreChallenge();
    expect(dit(fini)('Ce challenge est terminé : les inscriptions sont closes.')).toBe(true);
    expect(fini).not.toContain('<form');
  });

  it('un brouillon se présente comme tel à l’équipe, sans inscription ni indexation', async () => {
    etat.compte = { ...MEMBRE, estAdmin: true };
    etat.page = { ...PAGE, statut: 'brouillon', phase: 'a-venir', total: null, descriptionFr: '' };
    const html = await rendreChallenge();
    expect(dit(html)('Brouillon : seule l’équipe voit cette page.')).toBe(true);
    expect(liens(html)).toContain('/administration/challenges/c1');
    expect(html).not.toContain('<form');
    expect(html).not.toContain('application/ld+json');
    expect((await challenge.generateMetadata({ params })).robots).toEqual({ index: false, follow: false });
  });

  it('sans partenaire, aucun lot n’est annoncé ; avec eux, la question suit ce que la page montre', async () => {
    etat.page = PAGE;
    etat.compte = MEMBRE;
    const sans = await rendreChallenge();
    expect(etat.soutiensLus).toEqual([['c1', { usagerId: 'ana', estAdmin: false }]]);
    expect(sans).not.toContain('id="soutiens-titre"');
    expect(textes(sans)).toContain('Non. Ce challenge n’a ni lot, ni tirage, ni classement.');

    etat.soutiens = {
      partenaires: [
        { id: 'm1', nom: 'MARQUE-1', site: null, demonstration: false, texteFr: 'TEXTE-FR', texteEn: 'TEXTE-EN' },
      ],
      avantages: [],
      lots: [
        {
          id: 'l1',
          marque: 'MARQUE-1',
          semaine: 1,
          titreFr: 'LOT-FR',
          titreEn: 'LOT-EN',
          detailsFr: '',
          detailsEn: '',
          quantite: 1,
          valeurCents: null,
        },
      ],
      regles: { exclusion: 'une-fois', semainesFinal: 1, delaiReponseJours: 14, territoires: ['CA-QC'] },
    };
    const avec = await rendreChallenge('en');
    verifierAnglais(avec);
    expect(textes(avec)).toContain('Yes, by draw. The prizes and their rules are on this page.');
    expect(textes(avec).join(' ')).toContain('territories when they signed up: Canada — Quebec.');
    // Le partenaire se lit après ce que la personne a à faire, et avant le règlement.
    const rang = (id: string) => avec.indexOf(`id="${id}"`);
    expect(rang('etapes-titre')).toBeLessThan(rang('soutiens-titre'));
    expect(rang('lots-titre')).toBeLessThan(rang('reglement-titre'));

    etat.page = { ...PAGE, demonstration: true };
    const exemple = await rendreChallenge();
    expect(textes(exemple)).toContain('Non. Les lots affichés sont des exemples : il n’y a rien à gagner.');
  });

  it('une adresse inconnue répond « introuvable »', async () => {
    etat.page = null;
    await expect(rendreChallenge()).rejects.toThrow('page introuvable');
    expect(await challenge.generateMetadata({ params })).toEqual({});
  });
});

describe('ce que lisent les moteurs de recherche', () => {
  const jsonLd = (html: string) =>
    JSON.parse(/<script type="application\/ld\+json"[^>]*>(.*?)<\/script>/.exec(html)?.[1] ?? 'null') as Record<
      string,
      unknown
    > | null;

  it('titre, description, adresse canonique et versions de chaque langue ; données conformes à la page', async () => {
    const meta = await challenge.generateMetadata({ params });
    expect(meta).toMatchObject({
      title: 'Décembre ensemble',
      description: 'Un mois, une somme commune.',
      alternates: { canonical: ADRESSE },
      openGraph: {
        title: 'Décembre ensemble',
        description: 'Un mois, une somme commune.',
        url: ADRESSE,
        images: [{ url: `${ADRESSE}/partage.png?langue=fr`, width: 1200, height: 630, alt: 'Décembre ensemble' }],
      },
      twitter: { card: 'summary_large_image' },
    });
    expect(meta.robots).toBeUndefined();
    const donnees = jsonLd(await rendreChallenge());
    expect(donnees).toMatchObject({
      '@type': 'Event',
      name: 'Décembre ensemble',
      startDate: '2026-12-01T05:00:00.000Z',
      endDate: '2027-01-01T05:00:00.000Z',
      isAccessibleForFree: true,
      eventAttendanceMode: 'https://schema.org/OnlineEventAttendanceMode',
    });
    // Rien que la page ne montre : ni offre, ni note, ni nombre de places.
    expect(Object.keys(donnees ?? {})).not.toEqual(expect.arrayContaining(['offers']));
    expect(Object.keys(donnees ?? {})).not.toEqual(expect.arrayContaining(['aggregateRating']));
  });

  it('une démonstration reste hors indexation, étiquetée, sans données structurées', async () => {
    etat.page = { ...PAGE, demonstration: true };
    expect((await challenge.generateMetadata({ params })).robots).toEqual({ index: false, follow: false });
    const html = await rendreChallenge();
    expect(dit(html)('ces participants et ces distances sont fictifs')).toBe(true);
    expect(jsonLd(html)).toBeNull();
  });
});

describe('règlement d’un challenge collectif', () => {
  it('montre chaque version, son état et ce qui change', async () => {
    const versions = [
      ...PAGE.reglement,
      {
        ...PAGE.reglement[1]!,
        version: 3,
        effetLe: '2026-12-28',
        resumeFr: 'Le tapis compte.',
        resumeEn: 'Treadmill counts.',
        enVigueur: false,
      },
    ];
    etat.page = { ...PAGE, reglement: versions };
    const html = await rendre('fr', () => reglement.default({ params }));
    const contient = dit(html);
    const rangs = ['Version 3', 'Version 2', 'Version 1'].map((titre) => html.indexOf(titre));
    expect(rangs.every((rang, i) => rang > 0 && (i === 0 || rang > (rangs[i - 1] ?? 0)))).toBe(true);
    expect(contient('À venir')).toBe(true);
    expect(contient('En vigueur')).toBe(true);
    expect(contient('Remplacée')).toBe(true);
    expect(contient('Une sortie écrite à la main ne compte plus.')).toBe(true);
    expect(fil(html)).toEqual(['Accueil', 'Challenges collectifs', 'Décembre ensemble', 'Règlement']);
    const { title } = await reglement.generateMetadata({ params });
    expect(String(title).replaceAll('\u00a0', ' ')).toBe('Règlement : Décembre ensemble');
    verifierAnglais(await rendre('en', () => reglement.default({ params })));
  });
});

describe('carte de Mon espace', () => {
  it('la semaine en cours et les kilomètres ajoutés ; sans inscription, le challenge ouvert ; sinon rien', async () => {
    const carte = async (langue: Locale = 'fr') =>
      rendre(langue, async () => CarteChallengeEspace({ usagerId: 'ana', langue }) as Promise<ReactNode>);
    etat.miennes = [{ ...CARTE, metres: 12_400, semaine: MOI.semaines[2] ?? null }];
    const inscrite = await carte();
    expect(dit(inscrite)('Décembre ensemble')).toBe(true);
    expect(dit(inscrite)('Vous avez ajouté 12,4 km.')).toBe(true);
    expect(dit(inscrite)('Challenge collectif, semaine 3 : À valider')).toBe(true);
    expect(liens(inscrite)).toEqual([ADRESSE]);
    verifierAnglais(await carte('en'));

    etat.miennes = [{ ...CARTE, phase: 'a-venir', metres: 0, semaine: null }];
    expect(dit(await carte())('Ce challenge collectif commence le 1er décembre 2026.')).toBe(true);

    etat.miennes = [];
    const ouverte = await carte();
    expect(dit(ouverte)('« Décembre ensemble » est ouvert à tous les membres.')).toBe(true);
    expect(liens(ouverte)).toEqual([ADRESSE]);

    etat.catalogue = [{ ...CARTE, phase: 'terminee' }];
    expect(await carte()).toBe('');
  });
});
