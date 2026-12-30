/**
 * SEC-P0-A : toutes les adresses du site, pour chaque rôle, sur le serveur construit. Chaque texte de la base porte une marque
 * et chaque distance, durée ou fréquence une valeur unique (tests/partages/sec-p0a-lecteurs.ts). Chaque réponse entière est
 * relue, page HTML ou données de navigation (RSC) : une donnée lue sans droit est un échec, une donnée due et absente aussi.
 *
 * Requêtes HTTP directes, sans navigateur : le projet « chromium » joue le français, « mobile » l'anglais. Le passage court
 * partage le travail entre les deux langues : chaque lecteur reçoit une adresse en HTML dans l'une et en RSC dans l'autre,
 * un objet représente ceux que les mêmes personnes peuvent lire, et trois lecteurs suffisent à une page dont le code ne lit
 * rien d'autrui. `RUNAX_P0A_COMPLET=1` demande tout, partout, sous les deux formes : à jouer avant une mise en ligne.
 */
import { createHash } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { pageTraduite } from '../../lib/i18n/pages';
import { NOM_COOKIE } from '../../lib/serveur/sessions';
import { donneesDuTexte, jeuHttp, permise, type JeuHttp, type Lecteur } from '../partages/sec-p0a-lecteurs';
import { INEXISTANT, issueAttendue, PAGES, type Fiche, type Objet } from '../partages/sec-p0a-pages';
import { basePourHttp, demarrer } from './sec-p0a-serveur';

const COMPLET = process.env.RUNAX_P0A_COMPLET === '1';
/** Images et fichiers publics : les seuls qu'un intermédiaire peut garder. */
const PUBLIQUES = /^app\/(challenges\/\[slug\]\/partage\.png|partage\.png|manifest|robots|sitemap)/;

/** Le détail d'une alerte est gardé en français : la page anglaise écrit une phrase d'après son code (libelleAlerte). */
const EN_FRANCAIS = new Set(['alertesSuivi.detail']);

const enAnglais = (chemin: string) => `/en${chemin === '/' ? '' : chemin}`;
/** L'adresse dans cette langue ; null si la page n'y est pas publiée : elle doit alors être introuvable pour tous. */
function adresseDans(langue: 'fr' | 'en', chemin: string): string | null {
  if (langue === 'fr' || /^\/(api|manifest|partage\.png|robots|sitemap)/.test(chemin)) return chemin;
  return pageTraduite(langue, chemin) ? enAnglais(chemin) : null;
}

interface Reponse {
  statut: number;
  vers: string;
  cache: string;
  type: string;
  corps: string;
}

/** Une navigation du site : le navigateur dit avoir déjà la mise en page de la rubrique, le serveur ne rend que la page. */
function navigation(chemin: string, page: string): { chemin: string; entetes: Record<string, string> } {
  const rubrique = page.split(/[/?]/)[1] ?? '';
  const ailleurs = ['ailleurs', { children: ['__PAGE__', {}] }];
  const arbre = encodeURIComponent(
    JSON.stringify(['', { children: rubrique ? [rubrique, { children: ailleurs }] : ailleurs }]),
  );
  // Next exige l'empreinte de ces en-têtes dans l'adresse, et renvoie sinon vers la bonne adresse.
  const cle = createHash('sha256').update(`0,0,${arbre},0`).digest().subarray(0, 12).toString('base64url');
  return {
    chemin: `${chemin}${chemin.includes('?') ? '&' : '?'}_rsc=${cle}`,
    entetes: { RSC: '1', 'Next-Router-State-Tree': arbre },
  };
}

/** Ce que la personne obtient, sous l'une ou l'autre forme : la page, un renvoi ou un refus. */
function issueDe(r: Reponse): string {
  const renvoi = (vers: string) => {
    const cible = vers.replace(/^https?:\/\/[^/]+/, '').replace(/^\/en(?=\/)/, '');
    return cible.startsWith('/compte/connexion') ? 'connexion' : `renvoi ${cible}`;
  };
  const [erreur, genre] =
    (r.type.startsWith('text/x-component') && /NEXT_(REDIRECT|HTTP_ERROR_FALLBACK);[^"\\]*/.exec(r.corps)) || [];
  if (erreur) return genre === 'REDIRECT' ? renvoi(erreur.split(';')[2]!) : `refus ${erreur.split(';')[1]!}`;
  if (r.statut >= 300 && r.statut < 400) return renvoi(r.vers);
  return r.statut === 200 ? 'page' : `refus ${r.statut}`;
}

/**
 * Le corps d'un refus, sans ce qui change à chaque réponse : le jeton de la politique de contenu, l'identifiant de la requête,
 * le numéro et l'ordre des lignes du flux de Next. L'adresse demandée y figure aussi.
 */
function refusNormalise(corps: string, valeur: string): string {
  let texte = corps;
  for (const forme of new Set([valeur, encodeURIComponent(valeur)])) texte = texte.replaceAll(forme, 'OBJET');
  return texte
    .replace(/"\]\)<\/script><script[^>]*>self\.__next_f\.push\(\[1,"/g, '')
    .replace(/(nonce(?:=|\\?":)\\?")[^"\\]*/g, '$1')
    .replace(/(?<=")[\w-]{21}(?=[vm]")/g, '')
    .replace(/\$L?[0-9a-f]{1,2}(?=\W)/g, '$')
    .split(/\\n|\n/)
    .map((ligne) => ligne.replace(/^[0-9a-f]{1,2}:/, ''))
    .sort()
    .join('\n');
}

function routeDe(fichier: string): string {
  const fixes: Record<string, string> = {
    'app/manifest.ts': '/manifest.webmanifest',
    'app/robots.ts': '/robots.txt',
    'app/sitemap.ts': '/sitemap.xml',
  };
  return fixes[fichier] ?? (fichier.replace(/^app/, '').replace(/\/(page|route)\.tsx?$/, '') || '/');
}

/** Un objet par groupe que les mêmes personnes peuvent lire et que le site traite pareil. */
function representants(objets: readonly Objet[], fiche: Fiche, jeu: JeuHttp): readonly Objet[] {
  if (COMPLET) return objets;
  const groupes = new Map<string, Objet>();
  for (const objet of objets) {
    const { temoin, valeur } = objet;
    const ligne = temoin?.ligne ?? {};
    const lisible = jeu.lecteurs.map((l) => (temoin ? permise(l, temoin, fiche.lectures, jeu.liens) : ''));
    const traits = ['partage', 'origine', 'masquee', 'statut', 'acces', 'masque'].map((nom) => ligne[nom]);
    const groupe = temoin ? JSON.stringify([lisible, traits, objet.etat]) : valeur;
    if (!groupes.has(groupe)) groupes.set(groupe, objet);
  }
  const uns = [...groupes.values()];
  // Les pages de contenu ne lisent aucun compte : deux suffisent.
  return uns.some((objet) => objet.temoin) || fiche.lectures.length || uns.length < 4 ? uns : uns.slice(0, 2);
}

function adressesDe(fichier: string, fiche: Fiche, jeu: JeuHttp): { chemin: string; objet?: Objet }[] {
  const route = routeDe(fichier);
  if (!fiche.objets) return ['', ...(fiche.parametres?.(jeu.donnees) ?? [])].map((p) => ({ chemin: route + p }));
  return [...representants(fiche.objets(jeu.donnees), fiche, jeu), { valeur: INEXISTANT }].map((objet) => ({
    chemin: route.replace(/\[[^\]]+\]/, () =>
      fichier.includes('[...') ? objet.valeur : encodeURIComponent(objet.valeur),
    ),
    objet,
  }));
}

test('SEC-P0-A : toutes les adresses, pour chaque rôle', async ({}, info) => {
  test.setTimeout(COMPLET ? 900_000 : 180_000);
  const langue = info.project.name === 'mobile' ? 'en' : 'fr';
  const dossier = await mkdtemp(join(tmpdir(), 'runax-pages-p0a-'));
  const jeu = jeuHttp(new Date());
  const base = await basePourHttp(dossier, jeu.donnees);
  const serveur = await demarrer(dossier, {
    ...base.env,
    RUNAX_ORGANISATIONS: 'true',
    RUNAX_ADMIN_EMAILS: jeu.courrielEquipe,
  });
  try {
    let lues = 0;
    const lire = async (chemin: string, lecteur: Lecteur, rsc: boolean): Promise<Reponse> => {
      const adresse = adresseDans(langue, chemin) ?? enAnglais(chemin);
      const demande = rsc ? navigation(adresse, chemin) : { chemin: adresse, entetes: {} };
      const cookie: Record<string, string> = lecteur.jeton ? { cookie: `${NOM_COOKIE}=${lecteur.jeton}` } : {};
      const r = await fetch(serveur.baseURL + demande.chemin, {
        redirect: 'manual',
        headers: { ...cookie, ...demande.entetes },
      });
      const entete = (nom: string) => r.headers.get(nom) ?? '';
      lues += 1;
      return {
        statut: r.status,
        vers: entete('location'),
        cache: entete('cache-control'),
        type: entete('content-type'),
        corps: await r.text(),
      };
    };

    const ecarts: string[] = [];
    const montre = new Map<string, Set<string>>();
    const refus = new Map<string, Promise<string>>();
    const taches: (() => Promise<void>)[] = [];
    let rang = 0;
    for (const [fichier, fiche] of Object.entries(PAGES)) {
      const lecteurs =
        COMPLET || fiche.lectures.length || fiche.montre.length || fiche.objets
          ? jeu.lecteurs
          : jeu.lecteurs.filter((l) => !l.id || l.equipe || l === jeu.lecteurs.at(-1));
      for (const { chemin, objet } of adressesDe(fichier, fiche, jeu)) {
        rang += 1;
        const traduite = adresseDans(langue, chemin) !== null;
        for (const lecteur of lecteurs) {
          const moitie = (rang + jeu.lecteurs.indexOf(lecteur) + (langue === 'en' ? 1 : 0)) % 2 === 1;
          const formes = !fichier.endsWith('page.tsx') ? [false] : COMPLET ? [false, true] : [moitie];
          for (const rsc of formes) {
            taches.push(async () => {
              const r = await lire(chemin, lecteur, rsc);
              const noter = (quoi: string) =>
                ecarts.push(`${chemin} · ${lecteur.role} · ${rsc ? 'RSC' : 'HTML'} : ${quoi}`);
              const valeur = objet?.valeur ?? '';
              const permis = !objet?.temoin || permise(lecteur, objet.temoin, fiche.lectures, jeu.liens);
              const issue = issueDe(r);
              const attendue = traduite ? issueAttendue(fiche, lecteur, valeur, permis, jeu.donnees) : 'refus 404';
              if (issue !== attendue) noter(`${issue}, au lieu de ${attendue}`);
              if (!PUBLIQUES.test(fichier) && !r.cache.includes('no-store')) noter(`cache « ${r.cache} »`);

              const vues = [...donneesDuTexte(r.corps, jeu, chemin)];
              for (const [ecrit, donnee] of vues) {
                if (!permise(lecteur, donnee, fiche.lectures, jeu.liens))
                  noter(`${donnee.champ} lu sans droit (${ecrit})`);
                if (donnee.a !== lecteur.id) montre.set(fichier, (montre.get(fichier) ?? new Set()).add(donnee.champ));
              }
              const temoin = fiche.sansTemoin ? undefined : objet?.temoin;
              const temoinLu = vues.some(([, d]) => d.ligne === temoin?.ligne && d.champ === temoin.champ);
              if (temoin && issue === 'page' && !temoinLu) noter(`${temoin.champ} absent de la page qui le doit`);

              if (issue !== 'refus 404' || !objet || valeur === INEXISTANT || !traduite) return;
              const cle = [fichier, lecteur.role, rsc].join();
              const temoinDuRefus = chemin.replace(encodeURIComponent(valeur), INEXISTANT);
              if (!refus.has(cle))
                refus.set(
                  cle,
                  lire(temoinDuRefus, lecteur, rsc).then((x) => x.corps),
                );
              const inexistant = refusNormalise((await refus.get(cle))!, INEXISTANT);
              if (refusNormalise(r.corps, valeur) !== inexistant)
                noter('refus différent de celui d’un objet inexistant');
            });
          }
        }
      }
    }
    await Promise.all(
      Array.from({ length: 6 }, async () => {
        for (let tache = taches.shift(); tache; tache = taches.shift()) await tache();
      }),
    );
    info.annotations.push({ type: 'SEC-P0-A', description: `${lues} réponses relues (${langue})` });
    for (const [fichier, fiche] of Object.entries(PAGES)) {
      if (adresseDans(langue, routeDe(fichier)) === null) continue;
      const vus = [...(montre.get(fichier) ?? [])].sort().join(', ');
      const attendus = fiche.montre.filter((champ) => langue === 'fr' || !EN_FRANCAIS.has(champ));
      if (vus !== attendus.sort().join(', ')) ecarts.push(`${fichier} montre ${vus || 'rien'}`);
    }
    expect(ecarts.slice(0, 40)).toEqual([]);
  } finally {
    await serveur.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
