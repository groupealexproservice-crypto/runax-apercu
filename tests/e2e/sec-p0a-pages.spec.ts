/**
 * SEC-P0-A : toutes les adresses du site, pour chaque rôle, sur le serveur construit. Chaque texte de la base porte une marque
 * et chaque distance, durée ou fréquence une valeur unique (tests/partages/sec-p0a-lecteurs.ts). Chaque réponse entière est
 * relue, page HTML ou données de navigation (RSC) : une donnée lue sans droit est un échec, une donnée due et absente aussi.
 *
 * Requêtes HTTP directes, sans navigateur : le projet « chromium » joue le français, « mobile » l'anglais. Le passage court
 * partage le travail entre les deux langues : chaque lecteur reçoit une adresse en HTML dans l'une et en RSC dans l'autre,
 * un objet représente ceux que les mêmes personnes peuvent lire, et trois lecteurs suffisent à une page dont le code ne lit
 * rien d'autrui. PostgreSQL ne rejoue que les adresses dont le code lit autrui. `RUNAX_P0A_COMPLET=1` demande tout, partout,
 * sous les deux formes : à jouer avant une mise en ligne.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { donneesDuTexte, jeuHttp, permise, type JeuHttp, type Lecteur } from '../partages/sec-p0a-lecteurs';
import { INEXISTANT, issueAttendue, PAGES, type Fiche, type Objet } from '../partages/sec-p0a-pages';
import { adresseDans, basePourHttp, demandeur, demarrer, type Reponse } from './sec-p0a-serveur';

const COMPLET = process.env.RUNAX_P0A_COMPLET === '1';
const jouee = (fiche: Fiche) =>
  COMPLET || process.env.RUNAX_STOCKAGE?.trim() !== 'postgres' || fiche.lectures.length + fiche.montre.length > 0;
/** Images et fichiers publics : les seuls qu'un intermédiaire peut garder. */
const PUBLIQUES = /^app\/(challenges\/\[slug\]\/partage\.png|partage\.png|manifest|robots|sitemap)/;

/** Le détail d'une alerte est gardé en français : la page anglaise écrit une phrase d'après son code (libelleAlerte). */
const EN_FRANCAIS = new Set(['alertesSuivi.detail']);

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

/** Un objet par groupe que les mêmes personnes peuvent lire et que le site traite pareil, d'abord ceux d'un des lecteurs. */
function representants(objets: readonly Objet[], fiche: Fiche, jeu: JeuHttp): readonly Objet[] {
  if (COMPLET) return objets;
  const aUnLecteur = ({ temoin }: Objet) => jeu.lecteurs.some((l) => l.id !== '' && l.id === temoin?.a);
  const groupes = new Map<string, Objet>();
  for (const objet of [...objets].sort((x, y) => Number(aUnLecteur(y)) - Number(aUnLecteur(x)))) {
    const { temoin, valeur, etat } = objet;
    const autres = jeu.lecteurs.map(
      (l) => temoin && l.id !== temoin.a && permise(l, temoin, fiche.lectures, jeu.liens),
    );
    const traits = ['partage', 'origine', 'masquee', 'statut', 'acces', 'masque'].map((nom) => temoin?.ligne[nom]);
    const groupe = temoin ? JSON.stringify([autres, traits, etat]) : valeur;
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
    const demander = demandeur(serveur.baseURL, langue);
    const lire = (chemin: string, lecteur: Lecteur, rsc: boolean) => {
      lues += 1;
      return demander(chemin, lecteur.jeton, rsc);
    };

    const ecarts: string[] = [];
    const montre = new Map<string, Set<string>>();
    /** La réponse à un objet qui n'existe pas, demandée une fois par page, par personne et par forme. */
    const inexistants = new Map<string, Promise<Reponse>>();
    const lireInexistant = (chemin: string, lecteur: Lecteur, rsc: boolean) => {
      const cle = [chemin, lecteur.role, rsc].join();
      if (!inexistants.has(cle)) inexistants.set(cle, lire(chemin, lecteur, rsc));
      return inexistants.get(cle)!;
    };
    const taches: (() => Promise<void>)[] = [];
    let rang = 0;
    for (const [fichier, fiche] of Object.entries(PAGES).filter(([, f]) => jouee(f))) {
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
              const r = await (objet?.valeur === INEXISTANT ? lireInexistant : lire)(chemin, lecteur, rsc);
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
              const temoinDuRefus = chemin.replace(encodeURIComponent(valeur), INEXISTANT);
              const inexistant = await lireInexistant(temoinDuRefus, lecteur, rsc);
              if (refusNormalise(r.corps, valeur) !== refusNormalise(inexistant.corps, INEXISTANT)) {
                noter('refus différent de celui d’un objet inexistant');
              }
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
      if (!jouee(fiche) || adresseDans(langue, routeDe(fichier)) === null) continue;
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
