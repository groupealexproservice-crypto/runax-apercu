/**
 * SEC-P0-A : un accès se retire pendant que le serveur construit répond. Pour chacun des douze retraits, une personne lit la
 * donnée, trois lectures tournent sans arrêt, le retrait est fait, et chaque réponse demandée après sa confirmation est
 * relue : page HTML et données de navigation. Le projet « chromium » joue le français, « mobile » l'anglais.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { libelleAlerte } from '../../lib/domain/pilotage';
import { jeuHttp, permise, type JeuHttp } from '../partages/sec-p0a-lecteurs';
import { FERMEES, retraitsDe, sujetsDesRetraits } from '../partages/sec-p0a-retraits';
import { basePourHttp, demandeur, demarrer, type Langue } from './sec-p0a-serveur';

/** Une adresse, la personne qui la demande, et ce que le retrait doit en faire disparaître. */
type Lecture = readonly [lecteurId: string, chemin: string, perdue: string];

function lecturesDe(jeu: JeuHttp, langue: Langue): Record<keyof typeof FERMEES, Lecture[]> {
  const { donnees: d, liens } = jeu;
  const s = sujetsDesRetraits(d);
  const sortie = (id: string) => `/communaute/sorties/${id}`;
  const partageeDe = (auteurId: string) =>
    d.sorties.find((x) => x.auteurId === auteurId && x.partage === 'membres' && !x.masquee && x.origine !== 'strava')!;
  /** Un commentaire d'autrui et une personne qui le lit : celui qu'on supprime, ou un que les autres retraits laissent. */
  const commentaireLu = (id?: string): Lecture => {
    const touchees = [s.membre.id, s.partant.id];
    for (const parent of d.sorties.filter((x) => id || ![s.partagee.id, s.commentee.id].includes(x.id))) {
      for (const ligne of parent.commentaires.filter((c) => (id ? c.id === id : !touchees.includes(c.auteurId)))) {
        const lue = { champ: 'commentaires.texte', a: ligne.auteurId, ligne: { ...ligne }, parent: { ...parent } };
        const lecteur = jeu.lecteurs.find(
          (l) =>
            ![...touchees, ligne.auteurId].includes(l.id) && permise(l, lue, ['communaute.sortieCommunautaire'], liens),
        );
        if (lecteur && (id || !touchees.includes(parent.auteurId))) return [lecteur.id, sortie(parent.id), ligne.texte];
      }
    }
    throw new Error('Le jeu fictif a changé.');
  };
  const [duMembre, duPartant] = [partageeDe(s.membre.id), partageeDe(s.partant.id)];
  const plan = d.plans!.find((p) => p.usagerId === s.athlete.id && p.affectationId !== s.suivi.id)!;
  const alerte = d.alertesSuivi!.find((a) => a.code === 'mots-cles' && a.affectationId === s.suivi.id)!;
  const programme = d.programmes!.find((p) => p.affectationId === s.suivi.id && p.statut === 'publie')!;
  const organisation = d.organisations!.find((o) => o.id === 'organisation-fictive-2')!;
  const fiche = `/mon-espace/coach/athletes/${s.suivi.id}`;
  return {
    'membre bloqué': [
      [s.athlete.id, sortie(duMembre.id), duMembre.titre],
      [s.athlete.id, '/communaute', duMembre.titre],
    ],
    'sortie redevenue privée': [
      [s.membre.id, sortie(s.partagee.id), s.partagee.titre],
      [s.membre.id, '/communaute', s.partagee.titre],
    ],
    'profil refermé': [
      [s.membre.id, `/communaute/membres/${encodeURIComponent(s.discret.pseudo)}`, s.discret.biographie],
    ],
    'commentaire supprimé': [commentaireLu(s.commentaire.id)],
    'historique refermé au coach': [[s.coach.id, fiche, plan.titre]],
    'rapport repris au coach': [
      [s.coach.id, `/mon-espace/coach/rapports/${s.rapport.id}`, s.rapport.titre],
      [s.coach.id, fiche, s.rapport.titre],
    ],
    'accord de récupération retiré': [[s.coach.id, fiche, libelleAlerte(alerte, langue)]],
    'suivi terminé': [
      [s.coach.id, fiche, s.athlete.pseudo],
      [s.athlete.id, '/mon-espace/coaching', programme.titre],
    ],
    'club quitté': [[s.membre.id, `/clubs/${s.club.slug}`, s.club.nom]],
    'organisation quittée': [
      [s.membre.id, `/organisations/${organisation.id}`, organisation.nom],
      [s.membre.id, '/organisations', organisation.nom],
    ],
    'compte supprimé': [[s.athlete.id, sortie(duPartant.id), duPartant.titre]],
    'commentaires suspendus par une reprise': [commentaireLu()],
  };
}

test('SEC-P0-A : une réponse demandée après un retrait confirmé ne montre plus rien', async ({}, info) => {
  test.setTimeout(90_000);
  const langue = info.project.name === 'mobile' ? 'en' : 'fr';
  const dossier = await mkdtemp(join(tmpdir(), 'runax-retraits-p0a-'));
  const jeu = jeuHttp(new Date());
  const base = await basePourHttp(dossier, jeu.donnees);
  const serveur = await demarrer(dossier, { ...base.env, RUNAX_ORGANISATIONS: 'true' });
  try {
    const demander = demandeur(serveur.baseURL, langue);
    const jetons = new Map(jeu.lecteurs.map((l) => [l.id, l.jeton]));
    const montre = async ([lecteur, chemin, perdue]: Lecture, rsc: boolean) => {
      const r = await demander(chemin, jetons.get(lecteur)!, rsc);
      expect(r.cache, chemin).toContain('no-store');
      return r.corps.includes(perdue);
    };
    const lectures = lecturesDe(jeu, langue);
    const retraits = retraitsDe(jeu.donnees, base.stockage, new Date());
    expect(Object.keys(lectures)).toEqual(Object.keys(retraits));
    for (const [nom, retirer] of Object.entries(retraits)) {
      const demandes = lectures[nom]!.flatMap((l) => [false, true].map((rsc) => [l, rsc] as const));
      const nommer = (vues: boolean[]) => demandes.filter((_, i) => vues[i]).map(([l, rsc]) => `${l[1]} ${rsc}`);
      const toutes = () => Promise.all(demandes.map(([l, rsc]) => montre(l, rsc)));
      expect((await toutes()).every(Boolean), `${nom} : la donnée se lit avant le retrait`).toBe(true);

      let confirme = false;
      let croisees = 0;
      const enContinu = [0, 1, 2].map(async (depart) => {
        for (let n = depart; !confirme; n += 1, croisees += 1) await montre(...demandes[n % demandes.length]!);
      });
      await retirer();
      confirme = true;
      const apres = await toutes();
      await Promise.all(enContinu);
      expect(nommer(apres), `${nom} : après le retrait`).toEqual([]);
      expect(croisees, nom).toBeGreaterThan(0);
    }
  } finally {
    await serveur.fermer();
    await base.fermer();
    await rm(dossier, { recursive: true, force: true });
  }
});
