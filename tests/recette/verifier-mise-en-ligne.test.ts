import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';
import {
  certificatDEssai,
  ouvrirFacade,
  type CertificatDEssai,
  type Facade,
  type Repondre,
} from '../../scripts/facade-tls.mjs';
import {
  codeDeSortie,
  lireArguments,
  POINTS,
  rendre,
  verifierMiseEnLigne,
  type OptionsMiseEnLigne,
} from '../../scripts/verifier-mise-en-ligne.mjs';
import { ancienApercu, boutique, COMMIT, DOMAINE, inconnu, plateforme, protection, type Defaut } from './sites-simules';

const ADRESSE = `https://${DOMAINE}`;
const JOUR = 86_400_000;
const bon = certificatDEssai([DOMAINE, `www.${DOMAINE}`]);
let facade: Facade | undefined;
afterEach(async () => {
  await facade?.fermer();
  facade = undefined;
});

/** Le relevé d'un site simulé. Son certificat passe pour public, sauf avis contraire. */
async function relever(
  repondre: Repondre,
  options: Partial<OptionsMiseEnLigne> = {},
  certificat: CertificatDEssai = bon,
) {
  facade = await ouvrirFacade(certificat, repondre);
  const releve = await verifierMiseEnLigne({
    adresse: ADRESSE,
    commit: COMMIT,
    vers: facade.vers,
    autoritesPubliques: [certificat.certificat],
    autoritesDuPoste: [],
    ...options,
  });
  const par = (etat: string) => releve.filter((point) => point.etat === etat).map(({ id }) => id);
  const preuve = (id: string) => releve.find((point) => point.id === id)!.preuve;
  return {
    releve,
    code: codeDeSortie(releve),
    echoues: par('échoué'),
    nonVerifiables: par('non vérifiable'),
    preuve,
    recues: facade.recues,
  };
}

describe('preuve de mise en ligne : la bonne plateforme', () => {
  it('tous les points sont réussis, sortie 0, et rien d’autre que GET et HEAD n’est envoyé', async () => {
    const { releve, code, echoues, nonVerifiables, recues } = await relever(await plateforme());
    expect({ echoues, nonVerifiables }).toEqual({ echoues: [], nonVerifiables: [] });
    expect(code).toBe(0);
    expect(releve.map(({ id }) => id)).toEqual(Object.keys(POINTS));
    expect(rendre(releve, ADRESSE, new Date())).toMatch(
      /VERDICT : EN LIGNE .*21 réussis, 0 échoués, 0 non vérifiables/,
    );
    expect(new Set(recues.map((recue) => recue.split(' ')[0]))).toEqual(new Set(['GET', 'HEAD']));
  });

  it('sans version attendue, la preuve est incomplète : sortie 2, jamais 0', async () => {
    const { code, echoues, nonVerifiables, releve } = await relever(await plateforme(), { commit: undefined });
    expect({ code, echoues, nonVerifiables }).toEqual({ code: 2, echoues: [], nonVerifiables: ['version'] });
    expect(rendre(releve, ADRESSE, new Date())).toContain('VERDICT : NON PROUVÉ');
  });

  it('derrière un intermédiaire du poste, le certificat du site ne se lit pas : sortie 2', async () => {
    const { code, echoues, nonVerifiables } = await relever(await plateforme(), {
      autoritesPubliques: [],
      autoritesDuPoste: [bon.certificat],
    });
    expect({ code, echoues, nonVerifiables }).toEqual({ code: 2, echoues: [], nonVerifiables: ['certificat'] });
  });
});

/** Chaque défaut, posé seul sur la bonne plateforme, fait échouer son point et la sortie. */
const DEFAUTS: [string, string, Defaut][] = [
  [
    'un autre commit',
    'version',
    (_, r) =>
      void (
        typeof r.corps === 'string' &&
        r.corps.includes('<html') &&
        (r.corps = r.corps.replaceAll(COMMIT, 'f'.repeat(40)))
      ),
  ],
  [
    'HTTP servi sans renvoi',
    'http',
    ({ securise }, r) => void (securise || Object.assign(r, { statut: 200, entetes: {} })),
  ],
  ['HTTP qui perd le chemin', 'http', ({ securise }, r) => void (securise || (r.entetes.location = `${ADRESSE}/`))],
  [
    'www servi sans renvoi',
    'www',
    ({ hote, securise }, r) => void (hote !== DOMAINE && securise && Object.assign(r, { statut: 200, entetes: {} })),
  ],
  [
    'www en renvoi temporaire',
    'www',
    ({ hote, securise }, r) => void (hote !== DOMAINE && securise && (r.statut = 302)),
  ],
  [
    'un ancien lien qui mène à l’accueil',
    'anciennes',
    ({ chemin }, r) => void (chemin === '/pages/coaching' && (r.entetes.location = '/')),
  ],
  [
    'un ancien lien perdu',
    'anciennes',
    ({ chemin }, r) => void (chemin === '/products/runax-club' && Object.assign(r, { statut: 404, entetes: {} })),
  ],
  [
    'le catalogue renvoyé vers l’accueil',
    'anciennes',
    ({ chemin }, r) =>
      void (chemin === '/collections/femme' && Object.assign(r, { statut: 308, entetes: { location: '/' } })),
  ],
  [
    'un lien de panier',
    'boutique',
    ({ chemin }, r) =>
      void (chemin === '/faq' && (r.corps = String(r.corps).replace('</main>', '<a href="/cart">Voir</a></main>'))),
  ],
  [
    'un en-tête de boutique',
    'boutique',
    ({ chemin }, r) => void (chemin === '/outils' && (r.entetes['powered-by'] = 'Shopify')),
  ],
  [
    'une adresse de l’ancien aperçu',
    'railway',
    ({ chemin }, r) =>
      void (
        chemin === '/en/faq' && (r.corps = String(r.corps).replace('</main>', 'apercu-essai.up.railway.app</main>'))
      ),
  ],
  [
    'un en-tête de sécurité absent',
    'entetes',
    ({ chemin }, r) => void (chemin === '/api/sante' && delete r.entetes['X-Content-Type-Options']),
  ],
  [
    'des scripts en ligne permis',
    'entetes',
    (_, r) =>
      void (r.entetes['content-security-policy'] =
        r.entetes['content-security-policy']?.replace("'strict-dynamic'", "'strict-dynamic' 'unsafe-inline'") ?? ''),
  ],
  [
    'une page gardée par un cache',
    'entetes',
    (_, r) =>
      void (r.entetes['content-security-policy'] =
        r.entetes['content-security-policy']?.replace(/jeton\d+/, 'jeton1') ?? ''),
  ],
  [
    'un témoin posé à la première visite',
    'temoins',
    ({ chemin }, r) => void (chemin === '/' && (r.entetes['set-cookie'] = 'mesure=1')),
  ],
  ['une page française en erreur', 'francais', ({ chemin }, r) => void (chemin === '/videos' && (r.statut = 500))],
  [
    'une page anglaise en français',
    'anglais',
    ({ chemin }, r) => void (chemin === '/en/outils' && (r.corps = String(r.corps).replace('en-CA', 'fr-CA'))),
  ],
  [
    'une adresse canonique d’un autre domaine',
    'adresses',
    ({ chemin }, r) =>
      void (chemin === '/faq' && (r.corps = String(r.corps).replace(`${ADRESSE}/faq`, 'http://localhost:3000/faq'))),
  ],
  [
    'une image en HTTP',
    'mixte',
    ({ chemin }, r) =>
      void (
        chemin === '/faq' &&
        (r.corps = String(r.corps).replace('</main>', '<img src="http://exemple.test/a.png"></main>'))
      ),
  ],
  ['un script absent', 'fichiers', ({ chemin }, r) => void (chemin === '/_next/static/a.js' && (r.statut = 404))],
  ['Mon espace ouvert au visiteur', 'membre', ({ chemin }, r) => void (chemin === '/mon-espace' && (r.statut = 200))],
  [
    'Mon espace gardé en cache',
    'membre',
    ({ chemin }, r) => void (chemin === '/mon-espace' && (r.entetes['cache-control'] = 'public')),
  ],
  [
    'une page absente qui répond 200',
    'absente',
    ({ chemin }, r) => void (chemin.startsWith('/page-absente') && (r.statut = 200)),
  ],
  [
    'un robots.txt ouvert avant l’heure',
    'robots',
    ({ chemin }, r) => void (chemin === '/robots.txt' && (r.corps = 'User-Agent: *\nAllow: /\n')),
  ],
  [
    'un plan du site d’un autre domaine',
    'plan',
    ({ chemin }, r) =>
      void (chemin === '/sitemap.xml' && (r.corps = '<urlset><url><loc>http://localhost:3000/</loc></url></urlset>')),
  ],
  [
    'une icône à la mauvaise taille',
    'manifeste',
    ({ chemin }, r) => void (chemin === '/icones/192.png' && (r.corps as Buffer).writeUInt32BE(64, 16)),
  ],
  [
    'un stockage indisponible',
    'sante',
    ({ chemin }, r) =>
      void (chemin === '/api/sante' && Object.assign(r, { statut: 503, corps: '{"etat":"indisponible"}' })),
  ],
  [
    'un autre commit dans la santé',
    'sante',
    ({ chemin }, r) =>
      void (chemin === '/api/sante' && (r.corps = JSON.stringify({ etat: 'ok', commit: 'f'.repeat(40) }))),
  ],
];

describe('preuve de mise en ligne : chaque défaut se voit', () => {
  it.each(DEFAUTS)('%s fait échouer « %s »', async (_nom, point, defaut) => {
    const { code, echoues } = await relever(await plateforme(defaut));
    expect(echoues).toEqual([point]);
    expect(code).toBe(1);
  });

  it('chaque point du relevé a au moins un défaut qui le fait échouer', () => {
    const eprouves = new Set([...DEFAUTS.map(([, point]) => point), 'racine', 'certificat']);
    expect(Object.keys(POINTS).filter((id) => !eprouves.has(id))).toEqual([]);
  });
});

describe('preuve de mise en ligne : un autre site échoue clairement, et n’est pas parcouru', () => {
  it('une vitrine de boutique', async () => {
    const { code, echoues, preuve, recues } = await relever(boutique);
    expect({ code, echoues }).toEqual({ code: 1, echoues: ['racine', 'boutique', 'railway'] });
    expect(preuve('racine')).toMatch(/^ce n’est pas la plateforme : 200, titre « .* · Boutique »/);
    expect(preuve('boutique')).toMatch(/cdn\.shopify\.com, thème de boutique, lien de panier.*powered-by: Shopify/);
    expect(recues).toEqual([`GET ${ADRESSE}/`]);
  });

  it('un ancien aperçu qui porte la bonne marque', async () => {
    const { code, echoues, preuve } = await relever(ancienApercu);
    expect({ code, echoues }).toEqual({ code: 1, echoues: ['racine', 'railway'] });
    expect(preuve('racine')).toContain('site produit par Astro v5.0');
  });

  it('une page de protection (403) : pas vérifiable d’ici, donc pas une réussite', async () => {
    const { code, echoues, nonVerifiables, preuve } = await relever(protection);
    expect({ code, echoues }).toEqual({ code: 1, echoues: ['racine', 'boutique'] });
    expect(preuve('racine')).toMatch(
      /^403 : une page de protection .*Verifying your connection.* pas vérifiable depuis ce poste/,
    );
    expect(nonVerifiables).toHaveLength(Object.keys(POINTS).length - 3);
  });

  it('une page d’attente, une racine qui renvoie ailleurs', async () => {
    expect((await relever(inconnu)).echoues).toEqual(['racine']);
    await facade!.fermer();
    const renvoi = await relever(
      (_q, r) => void r.writeHead(302, { location: 'https://apercu-essai.up.railway.app/fr' }).end(),
    );
    expect(renvoi.preuve('racine')).toContain('302 vers https://apercu-essai.up.railway.app/fr');
    expect(renvoi.echoues).toEqual(['racine', 'railway']);
  });
});

describe('preuve de mise en ligne : le certificat', () => {
  it.each([
    [
      'expiré',
      certificatDEssai([DOMAINE], { debut: new Date(Date.now() - 90 * JOUR), fin: new Date(Date.now() - JOUR) }),
      'CERT_HAS_EXPIRED',
    ],
    ['pas encore valable', certificatDEssai([DOMAINE], { debut: new Date(Date.now() + JOUR) }), 'CERT_NOT_YET_VALID'],
    ['fait pour un autre nom', certificatDEssai(['exemple.test']), 'ERR_TLS_CERT_ALTNAME_INVALID'],
  ])('%s : la bonne plateforme échoue quand même', async (_nom, certificat, raison) => {
    const { code, echoues, preuve } = await relever(await plateforme(), {}, certificat);
    expect({ code, echoues }).toEqual({ code: 1, echoues: ['racine', 'certificat'] });
    expect(preuve('certificat')).toContain(raison);
  });

  it('d’une autorité inconnue, ou qui oublie www', async () => {
    expect((await relever(await plateforme(), { autoritesPubliques: [] })).preuve('certificat')).toContain(
      'SELF_SIGNED',
    );
    await facade!.fermer();
    const sansWww = await relever(await plateforme(), {}, certificatDEssai([DOMAINE]));
    expect(sansWww.echoues).toEqual(['certificat', 'www']);
    expect(sansWww.preuve('certificat')).toContain(`www.${DOMAINE} : ERR_TLS_CERT_ALTNAME_INVALID`);
  });
});

describe('preuve de mise en ligne : la commande', () => {
  it('refuse une option mal écrite plutôt que de l’ignorer', () => {
    expect(lireArguments([ADRESSE, '--commit', COMMIT, '--vers', '192.0.2.7'])).toEqual({
      adresse: ADRESSE,
      commit: COMMIT,
      vers: { ip: '192.0.2.7', https: 443, http: 80 },
    });
    for (const fautifs of [
      [],
      ['runax.ca'],
      [ADRESSE, '--commit', 'abc'],
      [ADRESSE, '--commi', COMMIT],
      [ADRESSE, '--commit'],
      [ADRESSE, '--indexation', 'oui'],
      [ADRESSE, '--vers', 'local'],
    ]) {
      expect(() => lireArguments(fautifs), fautifs.join(' ')).toThrow();
    }
  });

  it('sort en erreur quand rien ne répond, et pour une adresse sans HTTPS', async () => {
    const lancer = (...reste: string[]) =>
      spawnSync(process.execPath, ['scripts/verifier-mise-en-ligne.mjs', ...reste], {
        encoding: 'utf8',
        env: { ...process.env, HTTPS_PROXY: '', https_proxy: '' },
      });
    const muet = lancer(ADRESSE, '--commit', COMMIT, '--vers', '127.0.0.1:1:1');
    expect([muet.status, muet.stdout]).toEqual([1, expect.stringContaining('aucune réponse en HTTPS : ECONNREFUSED')]);
    const enClair = lancer(`http://${DOMAINE}`);
    expect([enClair.status, enClair.stdout]).toEqual([1, expect.stringContaining('n’est pas une adresse publique')]);
  });
});
