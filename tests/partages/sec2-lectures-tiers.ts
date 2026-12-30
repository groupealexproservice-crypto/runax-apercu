/**
 * Contre-lecture de SEC-P0-B : tout ce qu'une personne peut lire d'une autre, appelé pour chaque compte du jeu fictif et
 * pour un visiteur. Une lecture qui ne rend rien avant la fermeture ne prouverait rien ensuite : donneesCompletes en
 * remplit chacune.
 */
import { avisDe } from '@/lib/serveur/avis';
import { catalogueClubs, gestionClub, mesClubs, pageClub } from '@/lib/serveur/clubs';
import { athletesDeCoach, espaceCoachPour, programmesPubliesPour } from '@/lib/serveur/coaching';
import { filCommunautaire, profilPublic, sortieCommunautaire } from '@/lib/serveur/communaute';
import type { Stockage } from '@/lib/serveur/depots';
import { ensemblePourCoach, journalPourCoach, periodesPourCoach, sortiePourLecteur } from '@/lib/serveur/journal';
import { rapportPourCoach, rapportsPourCoach } from '@/lib/serveur/lab-rapports';
import { espacePartenaire } from '@/lib/serveur/partenaires';
import { avisLabPourCoach, coursePourCoach, selectionPourCoach, testsPourCoach } from '@/lib/serveur/performance-lab';
import { alertesDesAthletes, postePourCoach } from '@/lib/serveur/pilotage';
import { plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { referencePourCoach } from '@/lib/serveur/references-allure';
import { bilansPourCoach } from '@/lib/serveur/recuperation';
import {
  challengesVisibles,
  classementChallenge,
  evenementsVisibles,
  pageChallenge,
  pageEvenement,
} from '@/lib/serveur/social';
import { correspondantsDe, filPour } from '@/lib/serveur/suivi';

export { donneesCompletes } from './sec-p0a-jeu';

type Options = { stockage: Stockage; maintenant: Date };

/** Les rapports de l'athlète, demandés un par un à leur adresse, comme un coach qui l'aurait gardée. */
async function rapportsParAdresse(coachId: string, athleteId: string, options: Options): Promise<unknown[]> {
  const rapports = await options.stockage.lire((d) => d.labRapports.liste({ usagerId: athleteId }));
  const lus = await Promise.all(rapports.map(({ id }) => rapportPourCoach(coachId, id, options)));
  return lus.filter((rapport) => rapport !== null);
}

/** Une lecture demandée pour chaque suivi que ces deux personnes ont eu, terminé compris. */
const pourChaqueSuivi =
  (lire: (coachId: string, affectationId: string, options: Options) => Promise<unknown>) =>
  async (coachId: string, athleteId: string, options: Options): Promise<unknown[]> => {
    const suivis = (await options.stockage.lire((d) => d.affectations.deAthlete(athleteId))).filter(
      (suivi) => suivi.coachId === coachId,
    );
    const lus = await Promise.all(suivis.map(({ id }) => lire(coachId, id, options)));
    return lus.filter((lu) => !vide(lu));
  };

/** Ce qu'un coach lit d'un athlète, à partir de leurs deux identifiants. */
export const LECTURES_DU_COACH = {
  'journal lu par le coach': journalPourCoach,
  'sommeil lu par le coach': bilansPourCoach,
  'alertes lues par le coach': postePourCoach,
  'avis du laboratoire': avisLabPourCoach,
  'course visée': coursePourCoach,
  'tests du laboratoire': testsPourCoach,
  'séances choisies': selectionPourCoach,
  'liste des rapports': pourChaqueSuivi(rapportsPourCoach),
  'allure de référence demandée': pourChaqueSuivi(referencePourCoach),
  'rapport demandé à son adresse': rapportsParAdresse,
};

/** Vrai si une lecture ne rend rien : null, liste vide, page sans élément. */
export function vide(valeur: unknown): boolean {
  if (valeur === null || valeur === undefined) return true;
  if (Array.isArray(valeur)) return valeur.length === 0;
  if (valeur instanceof Map) return [...valeur.values()].every(vide);
  if (typeof valeur === 'object' && 'elements' in valeur) return vide(valeur.elements);
  if (typeof valeur === 'object' && 'alertes' in valeur) return vide(valeur.alertes);
  return false;
}

/** Ce que chacun lit d'autrui : nom de la lecture, puis « lecteur › sujet » pour chaque réponse non vide. */
export async function lecturesDAutrui(stockage: Stockage, maintenant: Date): Promise<Map<string, string[]>> {
  const options = { stockage, maintenant };
  const lues = new Map<string, string[]>();
  const noter = async (nom: string, lecteur: string | null, sujet: string, reponse: Promise<unknown>) => {
    const reponses = lues.get(nom) ?? [];
    if (!vide(await reponse)) reponses.push(`${lecteur ?? 'visiteur'} › ${sujet}`);
    lues.set(nom, reponses);
  };
  const { comptes, sorties, commentees, clubs, challenges, evenements, affectations } = await stockage.lire(
    async (d) => {
      const usagers = await d.usagers.parIds(await d.usagers.identifiants());
      // Une sortie partagée et une privée par personne : les règles ne dépendent pas de leur nombre.
      const parAuteur = await Promise.all(
        usagers.map(async (u) => {
          const siennes = await d.sorties.deAuteur(u.id);
          return [siennes.find((x) => x.partage !== 'prive'), siennes.find((x) => x.partage === 'prive')];
        }),
      );
      const duJournal = (await Promise.all(usagers.map((u) => d.sorties.deAuteur(u.id)))).flat();
      const parAthlete = await Promise.all(usagers.map((u) => d.affectations.deAthlete(u.id)));
      return {
        comptes: usagers,
        sorties: parAuteur.flat().filter((x) => x !== undefined),
        commentees: duJournal.filter((x) => x.commentaires.some((c) => c.auteurId !== x.auteurId)),
        clubs: await d.social.clubs(),
        challenges: await d.social.challenges(),
        evenements: await d.social.evenements(),
        affectations: parAthlete.flat(),
      };
    },
  );

  for (const lecteur of [null, ...comptes.map((u) => u.id)]) {
    const vue = { usagerId: lecteur, estAdmin: false };
    await noter('fil des membres', lecteur, 'tous', filCommunautaire(vue, 1, options));
    await noter('catalogue des clubs', lecteur, 'tous', catalogueClubs(lecteur, options));
    for (const club of clubs) await noter('page d’un club', lecteur, club.id, pageClub(lecteur, club.slug, options));
    for (const u of comptes) {
      if (u.id !== lecteur) await noter('profil', lecteur, u.id, profilPublic(vue, u.pseudo, options));
    }
    for (const s of sorties) {
      if (s.auteurId !== lecteur)
        await noter('sortie partagée', lecteur, s.id, sortieCommunautaire(vue, s.id, options));
    }
    if (lecteur === null) continue;
    for (const s of sorties) {
      if (s.auteurId === lecteur) continue;
      await noter(
        'sortie du journal',
        lecteur,
        s.id,
        sortiePourLecteur({ id: lecteur, estAdmin: false }, s.id, options),
      );
    }
    for (const s of commentees) {
      if (s.auteurId !== lecteur) continue;
      const recus = sortieCommunautaire(vue, s.id, options).then((lu) => lu?.commentaires.filter((c) => !c.estMoi));
      await noter('commentaires reçus', lecteur, s.id, recus);
    }
    await noter('mes clubs', lecteur, 'tous', mesClubs(lecteur, options));
    for (const club of clubs)
      await noter('gestion d’un club', lecteur, club.id, gestionClub(lecteur, club.slug, options));
    await noter('challenges de club', lecteur, 'tous', challengesVisibles(lecteur, options));
    for (const c of challenges) {
      await noter('page d’un challenge', lecteur, c.id, pageChallenge(lecteur, c.id, options));
      await noter('classement', lecteur, c.id, classementChallenge(c.id, lecteur, options));
    }
    await noter('événements', lecteur, 'tous', evenementsVisibles(lecteur, options));
    for (const e of evenements)
      await noter('page d’un événement', lecteur, e.id, pageEvenement(lecteur, e.id, options));
    // Un avis de challenge ouvert à tous ne dit rien d'une personne ; les autres citent un club ou sa sortie.
    const avis = avisDe(lecteur, options).then((liste) => liste.filter((a) => a.challenge === null));
    await noter('notifications de club', lecteur, 'tous', avis);
    await noter('programmes reçus', lecteur, 'tous', programmesPubliesPour(lecteur, options));
    await noter('espace partenaire', lecteur, 'tous', espacePartenaire(lecteur, options));
    await noter('athlètes suivis', lecteur, 'tous', athletesDeCoach(lecteur, options));
    await noter('alertes des athlètes', lecteur, 'tous', alertesDesAthletes(lecteur, options));
    await noter('vue d’ensemble du coach', lecteur, 'tous', ensemblePourCoach(lecteur, options));
    await noter('correspondants', lecteur, 'tous', correspondantsDe(lecteur, options));
    for (const u of comptes) if (u.id !== lecteur) await noter('fil', lecteur, u.id, filPour(lecteur, u.id, options));
  }
  for (const { id, coachId, athleteId } of affectations) {
    await noter('espace du coach', coachId, id, espaceCoachPour(coachId, id, options));
    await noter('plans lus par le coach', coachId, id, plansPourCoach(coachId, id, options));
    await noter('périodes lues par le coach', coachId, id, periodesPourCoach(coachId, id, null, options));
    for (const [nom, lire] of Object.entries(LECTURES_DU_COACH)) {
      await noter(nom, coachId, athleteId, lire(coachId, athleteId, options));
    }
  }
  return lues;
}
