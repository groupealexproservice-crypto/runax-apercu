/**
 * SEC-P0-A : ce qu'une action serveur répond à un envoi, sur le serveur construit. Chaque action du manifeste Next.js
 * est appelée par chaque lecteur du jeu marqué, en français et en anglais. Une marque d'autrui lue sans droit est un
 * échec. Une action neuve, absente du manifeste ou du code, fait aussi échouer ce parcours.
 *
 * Requêtes HTTP directes, sans navigateur. Le projet « chromium » joue le français, « mobile » l'anglais.
 */
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { MODULES } from '../../lib/domain/academie';
import { donneesDuTexte, jeuHttp, permise, type JeuHttp, type Lecteur } from '../partages/sec-p0a-lecteurs';
import { JETON } from '../partages/sec-p0a-jeu';
import { PAGES } from '../partages/sec-p0a-pages';
import { actionsDuCode } from '../securite/aide-actions';
import { adresseDans, basePourHttp, demarrer } from './sec-p0a-serveur';
import { NOM_COOKIE } from '../../lib/serveur/sessions';

type Manifeste = {
  node: Record<string, { filename?: string; exportedName?: string; workers?: Record<string, unknown> }>;
};

const LECTURES_REPONSE = [
  'communaute.sortieCommunautaire',
  'communaute.filCommunautaire',
  'communaute.profilPublic',
  'journal.sortiePourLecteur',
  'coaching.espaceCoachPour',
];

function routeDe(worker: string): string {
  if (worker === 'app/[...slug]/page' || worker === 'app/_not-found/page') return '/';
  return worker.replace(/^app/, '').replace(/\/page$/, '') || '/';
}

function valeurSegment(segment: string, jeu: JeuHttp): string {
  const d = jeu.donnees;
  if (segment === 'id' || segment === 'correspondant') {
    return d.sorties[0]?.id ?? d.plans?.[0]?.id ?? d.affectations?.[0]?.id ?? d.usagers[0]?.id ?? 'inexistant';
  }
  if (segment === 'slug') return d.clubs?.[0]?.slug ?? d.campagnes?.[0]?.slug ?? d.stages?.[0]?.slug ?? 'inexistant';
  if (segment === 'pseudo') return d.usagers[0]?.pseudo ?? 'inexistant';
  if (segment === 'module') return MODULES[0]?.id ?? 'lire-leffort';
  if (segment === 'jeton') return JETON;
  if (segment === 'periode') return '2026-02';
  return 'inexistant';
}

function cheminDe(worker: string, jeu: JeuHttp): string {
  const fiche = PAGES[`${worker}.tsx`] ?? PAGES[`${worker}.ts`];
  const route = routeDe(worker);
  const objet = fiche?.objets?.(jeu.donnees)[0]?.valeur;
  return route.replace(/\[(\.\.\.)?([^\]]+)\]/g, (_, _reste, nom: string) =>
    encodeURIComponent(objet && (nom === 'id' || nom === 'slug' || nom === 'pseudo') ? objet : valeurSegment(nom, jeu)),
  );
}

function champsPour(jeu: JeuHttp, lecteur: Lecteur): Record<string, string> {
  const d = jeu.donnees;
  const autre = d.usagers.find((u) => u.id !== lecteur.id) ?? d.usagers[0]!;
  const sortieAutre = d.sorties.find((s) => s.auteurId !== lecteur.id) ?? d.sorties[0]!;
  const privee = d.sorties.find((s) => s.partage === 'prive' && s.auteurId !== lecteur.id) ?? sortieAutre;
  return {
    sortieId: privee.id,
    id: privee.id,
    texte: `envoi fictif ${lecteur.role}`,
    titre: sortieAutre.titre,
    notes: sortieAutre.notes,
    clubId: d.clubs?.[0]?.id ?? '',
    slug: d.clubs?.[0]?.slug ?? '',
    athleteId: autre.id,
    usagerId: autre.id,
    correspondant: autre.id,
    cibleId: privee.id,
    cibleType: 'sortie',
    commentaireId: privee.commentaires[0]?.id ?? '',
    planId: d.plans?.find((p) => p.usagerId !== lecteur.id)?.id ?? d.plans?.[0]?.id ?? '',
    suiviId: d.affectations?.[0]?.id ?? '',
    affectationId: d.affectations?.[0]?.id ?? '',
    organisationId: d.organisations?.[0]?.id ?? '',
    courriel: autre.courriel,
    pseudo: autre.pseudo,
    motif: 'essai fictif',
  };
}

async function manifeste(): Promise<Manifeste> {
  return JSON.parse(await readFile('.next/server/server-reference-manifest.json', 'utf8')) as Manifeste;
}

test('SEC-P0-A : les réponses des formulaires ne montrent rien sans droit', async ({}, info) => {
  test.skip(info.project.name !== 'chromium' && info.project.name !== 'mobile', 'HTTP seulement');
  test.setTimeout(300_000);
  const langue = info.project.name === 'mobile' ? 'en' : 'fr';
  const dossier = await mkdtemp(join(tmpdir(), 'runax-formulaires-p0a-'));
  const jeu = jeuHttp(new Date());
  const base = await basePourHttp(dossier, jeu.donnees);
  const serveur = await demarrer(dossier, {
    ...base.env,
    RUNAX_ORGANISATIONS: 'true',
    RUNAX_ADMIN_EMAILS: jeu.courrielEquipe,
  });
  try {
    const man = await manifeste();
    const duManifeste = Object.values(man.node)
      .filter((a) => a.filename?.startsWith('lib/actions/') && a.exportedName)
      .map((a) => `${a.filename!.slice('lib/actions/'.length).replace(/\.ts$/, '')}.${a.exportedName}`)
      .sort();
    expect(duManifeste, 'manifeste et code').toEqual(actionsDuCode());

    const ecarts: string[] = [];
    let lues = 0;
    const actions = Object.entries(man.node).filter(
      ([, a]) => a.filename?.startsWith('lib/actions/') && a.exportedName,
    );
    for (const [actionId, fiche] of actions) {
      const worker = Object.keys(fiche.workers ?? {})[0] ?? 'app/mon-espace/page';
      const cheminFr = cheminDe(worker, jeu);
      const chemin = adresseDans(langue, cheminFr) ?? cheminFr;
      const nom = `${fiche.filename} ${fiche.exportedName}`;
      for (const lecteur of jeu.lecteurs) {
        const corps = new FormData();
        corps.set('0', '[{},"$K1"]');
        for (const [cle, valeur] of Object.entries(champsPour(jeu, lecteur))) corps.set(`_1_${cle}`, valeur);
        const entetes: Record<string, string> = {
          'Next-Action': actionId,
          Accept: 'text/x-component',
        };
        if (lecteur.jeton) entetes.cookie = `${NOM_COOKIE}=${lecteur.jeton}`;
        const reponse = await fetch(serveur.baseURL + chemin, {
          method: 'POST',
          headers: entetes,
          body: corps,
          redirect: 'manual',
        });
        const texte = await reponse.text();
        lues += 1;
        if (reponse.status >= 500) {
          ecarts.push(`${nom} · ${lecteur.role} · ${reponse.status}`);
          continue;
        }
        const vues = [...donneesDuTexte(texte, jeu, chemin)];
        for (const [ecrit, donnee] of vues) {
          if (!permise(lecteur, donnee, LECTURES_REPONSE, jeu.liens)) {
            ecarts.push(`${nom} · ${lecteur.role} · ${donnee.champ} lu sans droit (${ecrit})`);
          }
        }
      }
    }
    info.annotations.push({ type: 'SEC-P0-A', description: `${lues} réponses de formulaires relues (${langue})` });
    expect(ecarts.slice(0, 40)).toEqual([]);
  } finally {
    await serveur.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
