/**
 * Isolation des comptes, droits coach / équipe, laboratoire, intelligence et second facteur.
 * La même suite tourne sur le fichier JSON (tests/securite) et sur PostgreSQL (tests/postgres).
 */
import { afterEach, beforeEach, expect, it } from 'vitest';
import { codeTotp } from '@/lib/domain/second-facteur';
import { dateDuJour } from '@/lib/domain/validation';
import { paiementPret } from '@/lib/domain/paiement';
import { creerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { lireIntelligenceDe, memoireCoachDe, poserQuestionCoach } from '@/lib/serveur/intelligence';
import { creerSortie, journalDe, journalPourCoach, sortieDeJournal, sortiePourLecteur } from '@/lib/serveur/journal';
import { lireLabDe, selectionPourCoach } from '@/lib/serveur/performance-lab';
import { lireRecap } from '@/lib/serveur/recap';
import {
  activerSecondFacteur,
  commencerConnexion,
  confirmerDefi,
  etatSecondFacteur,
  preparerSecondFacteur,
} from '@/lib/serveur/second-facteur';
import { insererUsagers, QUEBEC, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const MOT_DE_PASSE = 'une phrase de passe de test';
const AUJOURDHUI = dateDuJour(new Date());
const MOIS = AUJOURDHUI.slice(0, 7);
const SORTIE = {
  type: 'facile' as const,
  sport: 'course' as const,
  terrain: null,
  deniveleM: null,
  ressenti: '',
  rpe: 6,
  date: AUJOURDHUI,
  titre: 'Sortie privée d’Ana',
  notes: 'Note confidentielle du laboratoire',
  distanceM: 5500,
  dureeS: 1800,
};

export function suiteIsolationRbac(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const options = () => ({ stockage, maintenant: new Date() });
  let sortieAna = '';

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('ana'),
      usagerDeTest('bo'),
      usagerDeTest('coach'),
      usagerDeTest('equipe'),
    );
    sortieAna = await creerSortie('ana', SORTIE, 'saisie', options());
  });
  afterEach(() => base.fermer());

  it('le journal, le laboratoire, l’intelligence et le récap d’Ana restent invisibles pour Bo', async () => {
    expect((await journalDe('ana', options())).map((s) => s.id)).toContain(sortieAna);
    expect(await journalDe('bo', options())).toEqual([]);
    expect(await sortieDeJournal('bo', sortieAna, options())).toBeNull();
    expect(await sortiePourLecteur({ id: 'bo', estAdmin: false }, sortieAna, options())).toBeNull();

    const labAna = await lireLabDe('ana', options());
    const labBo = await lireLabDe('bo', options());
    expect(labAna.semaine.metres).toBe(5500);
    expect(labBo.semaine.metres).toBe(0);
    expect(JSON.stringify(labBo)).not.toContain('Sortie privée');
    expect(JSON.stringify(labBo)).not.toContain('confidentielle');

    const intelAna = await lireIntelligenceDe('ana', options());
    const intelBo = await lireIntelligenceDe('bo', options());
    expect(intelAna.athlete.seancesJournal).toBe(1);
    expect(intelBo.athlete.seancesJournal).toBe(0);
    expect(intelBo.hub.seances).toBe(0);

    await poserQuestionCoach('ana', 'Quelle est ma dernière sortie ?', 'fr', options());
    expect(await memoireCoachDe('ana', options())).toHaveLength(1);
    expect(await memoireCoachDe('bo', options())).toHaveLength(0);

    const recapBo = await lireRecap('bo', MOIS, options());
    expect(recapBo?.recap.totaux.sorties ?? 0).toBe(0);
    expect(JSON.stringify(recapBo)).not.toContain('Sortie privée');
  });

  it('un coach sans affectation active ne lit ni le journal ni la sélection du laboratoire d’Ana', async () => {
    expect(await journalPourCoach('coach', 'ana', options())).toBeNull();
    expect(await selectionPourCoach('coach', 'ana', options())).toBeNull();
    expect(await sortiePourLecteur({ id: 'coach', estAdmin: false }, sortieAna, options())).toBeNull();
  });

  it('un coach affecté lit le journal de son suivi, jamais celui d’avant ni les notes d’un autre compte', async () => {
    await stockage.transaction(async (d) => {
      await d.coachs.inserer({ usagerId: 'coach', accordeLe: '2026-12-01T00:00:00.000Z', accordeParId: 'equipe' });
      await d.affectations.inserer({
        id: 'aff-rbac',
        coachId: 'coach',
        athleteId: 'ana',
        statut: 'active',
        proposeeLe: '2026-12-01T12:00:00.000Z',
        proposeeParId: 'equipe',
        repondueLe: '2026-12-02T12:00:00.000Z',
        termineeLe: null,
      });
    });
    const journal = await journalPourCoach('coach', 'ana', options());
    // Sortie notée avant le suivi : privée tant qu'Ana ne la partage pas.
    expect(journal?.map((s) => s.id)).not.toContain(sortieAna);
    const pendant = await creerSortie('ana', { ...SORTIE, titre: 'Pendant le suivi' }, 'saisie', options());
    expect((await journalPourCoach('coach', 'ana', options()))?.map((s) => s.id)).toEqual([pendant]);
    expect(await journalPourCoach('coach', 'bo', options())).toBeNull();
    expect(await journalPourCoach('bo', 'ana', options())).toBeNull();
  });

  it('une sortie Strava d’Ana n’entre ni dans le laboratoire partageable ni dans l’intelligence', async () => {
    await creerSortie(
      'ana',
      { ...SORTIE, titre: 'Import Strava confidentiel', notes: 'ne-pas-exposer', distanceM: 10_000 },
      'strava',
      options(),
    );
    const intel = await lireIntelligenceDe('ana', options());
    expect(intel.stravaExclues).toBe(1);
    expect(intel.athlete.metresConnus).toBe(5500);
    const lab = await lireLabDe('ana', options());
    expect(JSON.stringify(lab)).not.toContain('Import Strava');
    expect(JSON.stringify(lab)).not.toContain('ne-pas-exposer');
  });

  it('le second facteur TOTP refuse un code faux et n’ouvre plus de session au seul mot de passe', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-2fa-rbac',
        courriel: '2fa-rbac@example.test',
        motDePasse: MOT_DE_PASSE,
        ...QUEBEC,
      },
      options(),
    );
    const maintenant = new Date();
    const plusTard = new Date(maintenant.getTime() + 30_000);
    const enrolement = await preparerSecondFacteur(cree.usagerId, MOT_DE_PASSE, { stockage, maintenant });
    await activerSecondFacteur(cree.usagerId, codeTotp(enrolement.secret, maintenant), { stockage, maintenant });
    expect(await etatSecondFacteur(cree.usagerId, { stockage, maintenant })).toBe('actif');

    const defi = await commencerConnexion(
      { courriel: '2fa-rbac@example.test', motDePasse: MOT_DE_PASSE },
      { stockage, maintenant: plusTard },
    );
    expect(defi?.etape).toBe('second-facteur');
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    expect(await confirmerDefi(defi.defi, '000000', { stockage, maintenant: plusTard })).toBeNull();
    const session = await confirmerDefi(defi.defi, codeTotp(enrolement.secret, plusTard), {
      stockage,
      maintenant: plusTard,
    });
    if (!session || session === 'limite') throw new Error('session attendue');
    expect(session.usagerId).toBe(cree.usagerId);
  });

  it('le paiement du coaching humain reste verrouillé tant que le drapeau n’est pas true', () => {
    expect(paiementPret({ STRIPE_PAYMENTS_ENABLED: 'false' })).toBe(false);
    expect(paiementPret({})).toBe(false);
    expect(paiementPret({ STRIPE_PAYMENTS_ENABLED: 'true' })).toBe(false);
  });

  it('un identifiant de compte inconnu ne rend ni intelligence ni laboratoire', async () => {
    await expect(lireIntelligenceDe('inconnu', options())).rejects.toBeInstanceOf(ErreurMetier);
    await expect(lireLabDe('inconnu', options())).rejects.toBeInstanceOf(ErreurMetier);
  });
}
