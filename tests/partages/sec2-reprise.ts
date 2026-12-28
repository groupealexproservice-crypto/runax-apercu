/**
 * Contre-lecture de SEC-P0-B, sur les deux stockages : ce que la fermeture par défaut garde de la copie, et ce qu'une
 * personne peut encore lire d'une autre.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { terminerAffectationParEquipe } from '@/lib/serveur/coaching';
import type { Donnees } from '@/lib/serveur/modele';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { correspondantsDe, filPour } from '@/lib/serveur/suivi';
import { donneesCompletes, lecturesDAutrui } from './sec2-lectures-tiers';
import type { StockageDeTest } from './stockages';

/** Une copie restaurée, et son contenu tel qu'il est gardé, sans aucune règle de lecture. */
export interface CopieDeTest extends StockageDeTest {
  brut(): Promise<Donnees>;
}
export type FabriqueCopie = (donnees: Donnees) => Promise<CopieDeTest>;

const LE = new Date('2026-12-28T15:00:00.000Z');

const nombres = (donnees: Donnees): Record<string, number> =>
  Object.fromEntries(
    Object.entries(donnees).flatMap(([nom, liste]) => (Array.isArray(liste) ? [[nom, liste.length]] : [])),
  );

/** Lignes en moins, par collection. */
function perdues(avant: Donnees, apres: Donnees): Record<string, number> {
  const reste = nombres(apres);
  return Object.fromEntries(
    Object.entries(nombres(avant)).flatMap(([nom, n]) =>
      n === (reste[nom] ?? 0) ? [] : [[nom, n - (reste[nom] ?? 0)]],
    ),
  );
}

export function suiteContreLectureReprise(copier: FabriqueCopie): void {
  describe('SEC-P0-B, contre-lecture : la copie fermée', () => {
    let copie: CopieDeTest | null = null;
    afterEach(async () => {
      await copie?.fermer();
      copie = null;
    });

    it('lire la copie n’écrit rien ; la fermer ne retire que des accès, et une seconde fois ne change rien', async () => {
      const donnees = donneesCompletes();
      const [club] = donnees.clubs ?? [];
      const [challenge] = (donnees.challenges ?? []).filter((c) => c.clubId === club?.id);
      const membres = (donnees.clubMembres ?? []).map((m) => m.usagerId);
      const parti = donnees.usagers.find((u) => !membres.includes(u.id));
      const [bilan] = donnees.bilansRecuperation ?? [];
      if (!challenge || !parti || !bilan) throw new Error('Le jeu fictif n’a plus de quoi vérifier la conservation.');
      // Écrits par une ancienne version : une inscription gardée après le départ du club, un bilan sans accord ouvert.
      const horsClub = { challengeId: challenge.id, usagerId: parti.id, rejointLe: '2026-01-08T10:00:00.000Z' };
      donnees.challengeParticipants?.push(horsClub);
      donnees.bilansRecuperation?.push({ ...bilan, athleteId: parti.id, affectationId: null, consentementId: null });

      copie = await copier(donnees);
      const avant = await copie.brut();
      await copie.stockage.lire((d) => d.usagers.compter());
      expect(await copie.brut()).toEqual(avant);

      await fermerAcces(copie.stockage, { maintenant: LE });
      const apres = await copie.brut();
      // Des accès, pas des données : sessions, liens envoyés, rôles de coach, invitations et accès de partenaires.
      const { sessions, jetons, coachs, clubInvitations, marqueAcces } = nombres(avant);
      expect(perdues(avant, apres)).toEqual({ sessions, jetons, coachs, clubInvitations, marqueAcces });
      expect(apres.challengeParticipants).toContainEqual(horsClub);

      await fermerAcces(copie.stockage, { maintenant: LE });
      expect(await copie.brut()).toEqual(apres);
    }, 60_000);

    it('la copie fermée, personne ne lit plus rien d’une autre personne, sauf le fil d’un suivi que les deux ont eu', async () => {
      const donnees = donneesCompletes();
      copie = await copier(donnees);
      const avant = await lecturesDAutrui(copie.stockage, LE);
      expect([...avant].filter(([, reponses]) => reponses.length === 0)).toEqual([]);

      await fermerAcces(copie.stockage, { maintenant: LE });
      const reste = [...(await lecturesDAutrui(copie.stockage, LE))].filter(([, reponses]) => reponses.length > 0);
      const acceptes = (donnees.affectations ?? []).filter((a) => a.repondueLe !== null && a.statut !== 'refusee');
      const deux = acceptes.flatMap((a) => [`${a.coachId} › ${a.athleteId}`, `${a.athleteId} › ${a.coachId}`]);
      const seuls = new Set(acceptes.flatMap((a) => [`${a.coachId} › tous`, `${a.athleteId} › tous`]));
      expect(Object.fromEntries(reste.map(([nom, reponses]) => [nom, reponses.sort()]))).toEqual({
        fil: deux.sort(),
        correspondants: [...seuls].sort(),
      });
    }, 120_000);

    it('une proposition que l’équipe arrête sans réponse de l’athlète n’ouvre aucun fil', async () => {
      const donnees = donneesCompletes();
      const proposee = (donnees.affectations ?? []).find((a) => a.statut === 'proposee');
      const equipe = donnees.usagers.find((u) => u.id !== proposee?.athleteId && u.id !== proposee?.coachId);
      if (!proposee || !equipe) throw new Error('Le jeu fictif n’a plus de proposition en attente.');
      copie = await copier(donnees);
      const options = { stockage: copie.stockage, maintenant: LE };
      await terminerAffectationParEquipe({ usagerId: equipe.id, estAdmin: true }, proposee.id, options);
      const { athleteId, coachId } = proposee;
      expect(await filPour(athleteId, coachId, options)).toBeNull();
      expect(await filPour(coachId, athleteId, options)).toBeNull();
      expect((await correspondantsDe(athleteId, options)).map((c) => c.id)).not.toContain(coachId);
      expect((await correspondantsDe(coachId, options)).map((c) => c.id)).not.toContain(athleteId);
    }, 60_000);
  });
}
