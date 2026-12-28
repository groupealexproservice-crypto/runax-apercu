/**
 * Contre-lecture de SEC-P0-B, sur les deux stockages : ce que la fermeture par défaut garde de la copie, et ce qu'une
 * personne peut encore lire d'une autre.
 */
import { afterEach, describe, expect, it } from 'vitest';
import type { Donnees } from '@/lib/serveur/modele';
import { fermerAcces } from '@/lib/serveur/sauvegarde/fermeture';
import { donneesCompletes } from './sec2-lectures-tiers';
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
  });
}
