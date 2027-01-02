/**
 * Verdict SEC-P0-A, côté équipe : ce qu'un compte de l'équipe lit des membres, comparé à ce qui est écrit ici, et le refus
 * de chacune de ses lectures à toute autre personne (docs/securite/acces-autrui.md). Même jeu marqué et même recherche que
 * tests/partages/sec-p0a-lectures.ts.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { abonnementsPourSuivi } from '@/lib/serveur/abonnement';
import { revenusPourEquipe } from '@/lib/serveur/commerce';
import { journalPourEquipe } from '@/lib/serveur/audit';
import { avisPourEquipe, avisRecents } from '@/lib/serveur/avis-incident';
import { campagneParAdresse, campagnePourEquipe, campagnesPourEquipe } from '@/lib/serveur/campagnes';
import { clientsCoachingPourEquipe } from '@/lib/serveur/clients-coaching';
import { affectationsPourEquipe, coachsPourEquipe } from '@/lib/serveur/coaching';
import { filCommunautaire, profilPublic, signalementsPourEquipe, sortieCommunautaire } from '@/lib/serveur/communaute';
import { concoursPourEquipe } from '@/lib/serveur/concours';
import { chercherCompte } from '@/lib/serveur/equipe';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { lireIndicateurs } from '@/lib/serveur/indicateurs';
import { sortiePourLecteur } from '@/lib/serveur/journal';
import type { Donnees } from '@/lib/serveur/modele';
import { contestationsPourEquipe } from '@/lib/serveur/moderation';
import { organisationsPourEquipe } from '@/lib/serveur/organisations';
import { marquePourEquipe, marquesPourEquipe, partenairesDuChallenge } from '@/lib/serveur/partenaires';
import { receptionsPourEquipe } from '@/lib/serveur/receptions';
import { demandesDuStage, stagePour, stagePourEquipe, stagesPourEquipe } from '@/lib/serveur/stages';
import { filPourEquipe, filsRecents } from '@/lib/serveur/suivi';
import { donneesDans, donneesMarquees, LE, marquesDe } from './sec-p0a-jeu';
import { champsLus, type Appels, type BaseDeTest, type Lecteur, type Lue } from './sec-p0a-lectures';
import { liensDe } from './sec-p0a-regles';
import { EQUIPE } from './sec-p0a-regles-equipe';

export { EQUIPE };

/** Les lectures réservées à l'équipe : un membre et un visiteur y sont refusés. */
export const RESERVEES: Record<string, Appels> = {
  'abonnement.abonnementsPourSuivi': ({ vue, o }) => [() => abonnementsPourSuivi(vue, o)],
  'commerce.revenusPourEquipe': ({ vue, o }) => [() => revenusPourEquipe(vue, o)],
  'audit.journalPourEquipe': ({ vue, o }) => [() => journalPourEquipe(vue, 500, o)],
  'avis-incident.avisPourEquipe': ({ vue, d, o }) =>
    (d.avisIncidents ?? []).map((a) => () => avisPourEquipe(vue, a.id, o)),
  'avis-incident.avisRecents': ({ vue, o }) => [() => avisRecents(vue, o)],
  'campagnes.campagnePourEquipe': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => campagnePourEquipe(vue, c.id, o)),
  'campagnes.campagnesPourEquipe': ({ vue, o }) => [() => campagnesPourEquipe(vue, o)],
  'clients-coaching.clientsCoachingPourEquipe': ({ vue, o }) => [() => clientsCoachingPourEquipe(vue, o)],
  'coaching.affectationsPourEquipe': ({ vue, o }) => [() => affectationsPourEquipe(vue, o)],
  'coaching.coachsPourEquipe': ({ vue, o }) => [() => coachsPourEquipe(vue, o)],
  'communaute.signalementsPourEquipe': ({ vue, o }) => [() => signalementsPourEquipe(vue, o)],
  'concours.concoursPourEquipe': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => concoursPourEquipe(vue, c.id, o)),
  'equipe.chercherCompte': ({ vue, d, o }) =>
    d.usagers.flatMap((u) => [() => chercherCompte(vue, u.pseudo, o), () => chercherCompte(vue, u.courriel, o)]),
  'indicateurs.lireIndicateurs': ({ vue, o }) => [() => lireIndicateurs(vue, o)],
  'moderation.contestationsPourEquipe': ({ vue, o }) => [() => contestationsPourEquipe(vue, o)],
  'organisations.organisationsPourEquipe': ({ vue, o }) => [() => organisationsPourEquipe(vue, o)],
  'partenaires.marquePourEquipe': ({ vue, d, o }) => (d.marques ?? []).map((m) => () => marquePourEquipe(vue, m.id, o)),
  'partenaires.marquesPourEquipe': ({ vue, o }) => [() => marquesPourEquipe(vue, o)],
  'receptions.receptionsPourEquipe': ({ vue, o }) => [() => receptionsPourEquipe(vue, o)],
  'stages.demandesDuStage': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => demandesDuStage(vue, s.id, o)),
  'stages.stagePourEquipe': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => stagePourEquipe(vue, s.id, o)),
  'stages.stagesPourEquipe': ({ vue, o }) => [() => stagesPourEquipe(vue, o)],
  'suivi.filPourEquipe': ({ id, vue, d, o }) =>
    (d.affectations ?? []).map((a) => () => filPourEquipe(id, a.athleteId, a.coachId, vue.estAdmin, o)),
  'suivi.filsRecents': ({ vue, o }) => [() => filsRecents(vue, 100, o)],
};

/** Les pages des membres qui reçoivent aussi le droit de l'équipe : il ne doit y ouvrir que ce qui est écrit plus bas. */
export const PARTAGEES: Record<string, Appels> = {
  'campagnes.campagneParAdresse': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => campagneParAdresse(c.slug, vue, o)),
  'communaute.filCommunautaire': ({ vue, o }) => [1, 2].map((page) => () => filCommunautaire(vue, page, o)),
  'communaute.profilPublic': ({ vue, d, o }) => d.usagers.map((u) => () => profilPublic(vue, u.pseudo, o)),
  'communaute.sortieCommunautaire': ({ vue, d, o }) => d.sorties.map((s) => () => sortieCommunautaire(vue, s.id, o)),
  'journal.sortiePourLecteur': ({ vue, id, d, o }) =>
    d.sorties.map((s) => () => sortiePourLecteur({ id, estAdmin: vue.estAdmin }, s.id, o)),
  'partenaires.partenairesDuChallenge': ({ vue, d, o }) =>
    (d.campagnes ?? []).map((c) => () => partenairesDuChallenge(c.id, vue, o)),
  'stages.stagePour': ({ vue, d, o }) => (d.stages ?? []).map((s) => () => stagePour(s.slug, vue, o)),
};

export function suiteLecturesDeLEquipe(ouvrir: (donnees: Donnees) => Promise<BaseDeTest>): void {
  describe('SEC-P0-A : ce que l’équipe lit des membres', () => {
    let base: BaseDeTest;
    let d: Donnees;
    beforeAll(async () => {
      base = await ouvrir(donneesMarquees());
      d = await base.brut();
    }, 60_000);
    afterAll(() => base?.fermer());

    const lecteur = (id: string | null, estAdmin: boolean): Lecteur => ({
      id: id ?? '',
      vue: { usagerId: id, estAdmin },
      d,
      o: { stockage: base.stockage, maintenant: LE },
    });

    it('chaque lecture montre exactement ce qui est écrit, et rien de plus', async () => {
      const marques = marquesDe(d);
      const liens = liensDe(d);
      const { id } = d.usagers[9]!;
      const lues: Pick<Lue, 'lecture' | 'lecteur' | 'champ' | 'a' | 'ligne' | 'parent'>[] = [];
      for (const [lecture, appels] of Object.entries({ ...RESERVEES, ...PARTAGEES })) {
        for (const appel of appels(lecteur(id, true))) {
          for (const donnee of donneesDans(await appel(), marques)) {
            if (donnee.a !== id || donnee.champ === 'effacée') lues.push({ ...donnee, lecture, lecteur: id });
          }
        }
      }
      const interdites = lues.filter((lue) => !EQUIPE[lue.lecture]?.[lue.champ]?.(id, lue, liens));
      expect([...new Set(interdites.map((x) => `${x.lecture} : ${x.champ} ${String(x.ligne.id)}`))]).toEqual([]);
      const prevus = Object.entries(EQUIPE).map(([lecture, regles]) => [lecture, Object.keys(regles).sort()]);
      expect(champsLus(lues)).toEqual(Object.fromEntries(prevus));
    }, 60_000);

    it.each([
      ['un membre', () => d.usagers[9]!.id],
      ['un visiteur', () => null],
    ])(
      '%s est refusé à chacune des lectures réservées',
      async (_qui, id) => {
        for (const [lecture, appels] of Object.entries(RESERVEES)) {
          const refuses = appels(lecteur(id(), false));
          expect(refuses.length, lecture).toBeGreaterThan(0);
          for (const appel of refuses) {
            const reponse = await appel().catch((erreur: unknown) => erreur);
            expect(reponse === null || reponse instanceof ErreurMetier, lecture).toBe(true);
            if (reponse instanceof ErreurMetier) expect(reponse.message, lecture).toContain('réservé à l’équipe');
          }
        }
      },
      60_000,
    );
  });
}
