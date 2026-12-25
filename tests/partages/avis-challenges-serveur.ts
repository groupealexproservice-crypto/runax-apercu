/**
 * Notifications d'un challenge collectif, jouées sur les deux stockages : départ, semaine validée, nouveau règlement,
 * rappel choisi, courriel, départ de la personne et export.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { REGLAGES_PAR_DEFAUT, type ReglagesAvis } from '@/lib/domain/avis';
import { REGLES_PAR_DEFAUT, type SaisieCampagne } from '@/lib/domain/campagnes';
import type { Vue } from '@/lib/domain/communaute';
import { avisDe, enregistrerReglages, marquerAvisLus, prevenir } from '@/lib/serveur/avis';
import { avertirDesChallenges } from '@/lib/serveur/avis-challenges';
import {
  creerCampagne,
  definirRegles,
  publierCampagne,
  quitterCampagne,
  rejoindreCampagne,
} from '@/lib/serveur/campagnes';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { cloreSemainesEchues } from '@/lib/serveur/contributions';
import { creerEnvoiMemoire } from '@/lib/serveur/courriel/memoire';
import { traiterFileCourriels } from '@/lib/serveur/file-courriels';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie } from '@/lib/serveur/journal';
import { SAISIE } from './campagnes-serveur';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
/** Heure lue à Montréal, en décembre. */
const a = (jour: string, heure: string) => new Date(`${jour}T${heure}:00-05:00`);
const AVANT = a('2026-11-26', '12:00');

export function suiteAvisDesChallenges(fabrique: FabriqueStockage): void {
  let base: StockageDeTest;
  let stockage: Stockage;
  const le = (maintenant: Date) => ({ stockage, maintenant });

  async function publier(saisie: Partial<SaisieCampagne> = {}, quand = AVANT): Promise<string> {
    const id = await creerCampagne(EQUIPE, { ...SAISIE, ...saisie }, le(quand));
    await publierCampagne(EQUIPE, id, le(quand));
    return id;
  }
  const inscrire = async (campagneId: string, usagerIds: readonly string[], quand = AVANT) => {
    for (const usagerId of usagerIds) await rejoindreCampagne(usagerId, campagneId, 'fr', le(quand));
  };
  const regler = (usagerId: string, choix: Partial<ReglagesAvis>) =>
    enregistrerReglages(usagerId, { ...REGLAGES_PAR_DEFAUT, ...choix }, le(AVANT));
  const courir = (usagerId: string, jour: string, distanceM = 5000) =>
    creerSortie(
      usagerId,
      {
        date: jour,
        type: 'facile',
        sport: 'course',
        terrain: null,
        titre: 'Sortie d’essai',
        distanceM,
        dureeS: 1500,
        deniveleM: null,
        notes: '',
        ressenti: '',
        rpe: null,
      },
      'saisie',
      le(a(jour, '12:00')),
    );
  /** Avis de cette personne, les plus récents d'abord. */
  const avis = async (usagerId: string, quand: Date) => (await avisDe(usagerId, le(quand))).map((x) => x.type);
  /** Avis écrits pour cette personne, montrés ou non : un seul suffit à faire partir un courriel. */
  const ecrits = (usagerId: string) => stockage.lire((d) => d.avis.compter({ usagerId }));
  const courriels = async (usagerId: string) =>
    (await stockage.lire((d) => d.courriels.de(usagerId))).filter((c) => c.modele === 'avis-club');
  const nouveauReglement = (campagneId: string, quand: Date, effetLe = '2026-12-14') =>
    definirRegles(
      EQUIPE,
      campagneId,
      { ...REGLES_PAR_DEFAUT, distanceMinM: 2000 },
      { effetLe, resumeFr: 'Deux kilomètres au moins.', resumeEn: 'Two kilometres at least.' },
      le(quand),
    );

  beforeEach(async () => {
    base = await fabrique();
    stockage = base.stockage;
    await insererUsagers(
      stockage,
      usagerDeTest('equipe'),
      ...['ana', 'bo', 'cam', 'dan'].map((id) => usagerDeTest(id)),
    );
  });
  afterEach(() => base.fermer());

  describe('le départ', () => {
    it('se dit une fois, le premier jour à l’heure du challenge, à qui s’était inscrit avant', async () => {
      const id = await publier();
      await inscrire(id, ['ana', 'bo', 'cam']);
      await quitterCampagne('bo', id, le(AVANT));
      await regler('cam', { challenges: false });
      await avertirDesChallenges(le(a('2026-11-30', '23:30')));
      expect(await avis('ana', a('2026-11-30', '23:30'))).toEqual([]);

      const matin = a('2026-12-01', '00:20');
      await inscrire(id, ['dan'], a('2026-12-01', '00:10'));
      expect(await avertirDesChallenges(le(matin))).toBe(1);
      expect(await avis('ana', matin)).toEqual(['challenge-depart']);
      for (const usagerId of ['bo', 'cam', 'dan']) expect(await ecrits(usagerId)).toBe(0);

      // Lu, il ne revient pas au tour suivant.
      await marquerAvisLus('ana', le(matin));
      expect(await avertirDesChallenges(le(a('2026-12-01', '00:25')))).toBe(0);
      expect(await avisDe('ana', le(matin))).toMatchObject([
        {
          type: 'challenge-depart',
          lu: true,
          club: null,
          sortie: null,
          challenge: { slug: SAISIE.slug, titreFr: SAISIE.titreFr, titreEn: SAISIE.titreEn, semaine: null },
        },
      ]);
    });

    it('ne s’annonce ni pour un brouillon, ni trois jours trop tard', async () => {
      await creerCampagne(EQUIPE, { ...SAISIE, slug: 'brouillon' }, le(AVANT));
      const id = await publier();
      await inscrire(id, ['ana']);
      expect(await avertirDesChallenges(le(a('2026-12-04', '12:00')))).toBe(0);
      expect(await avis('ana', a('2026-12-04', '12:00'))).toEqual([]);
    });
  });

  describe('une semaine', () => {
    it('validée, se dit à sa clôture ; manquée, elle se tait', async () => {
      const id = await publier();
      await inscrire(id, ['ana', 'bo', 'cam']);
      await regler('cam', { challenges: false });
      await courir('ana', '2026-12-03');
      await courir('bo', '2026-12-03', 999);
      await courir('cam', '2026-12-03');
      const cloture = a('2026-12-10', '08:00');
      await cloreSemainesEchues(le(cloture));
      expect(await avisDe('ana', le(cloture))).toMatchObject([
        { type: 'challenge-semaine', challenge: { semaine: { debut: '2026-12-01', fin: '2026-12-06' } } },
      ]);
      expect(await avis('bo', cloture)).toEqual([]);
      expect(await avis('cam', cloture)).toEqual([]);
      // Deux semaines validées sont deux nouvelles différentes.
      await courir('ana', '2026-12-09');
      await cloreSemainesEchues(le(a('2026-12-17', '08:00')));
      expect(await avis('ana', a('2026-12-17', '08:00'))).toEqual(['challenge-semaine', 'challenge-semaine']);
    });

    it('closes ensemble après un arrêt, la plus récente se lit d’abord', async () => {
      const id = await publier();
      await inscrire(id, ['ana']);
      for (const jour of ['2026-12-03', '2026-12-09']) await courir('ana', jour);
      const reprise = a('2026-12-17', '08:00');
      await cloreSemainesEchues(le(reprise));
      expect((await avisDe('ana', le(reprise))).map((x) => x.challenge?.semaine?.fin)).toEqual([
        '2026-12-13',
        '2026-12-06',
      ]);
    });

    it('le rappel ne part que si on l’a demandé, une fois, à qui n’a pas encore validé, jamais la nuit', async () => {
      const id = await publier();
      await inscrire(id, ['ana', 'bo', 'cam']);
      await regler('ana', { rappelsChallenge: true });
      await regler('bo', { rappelsChallenge: true });
      await courir('ana', '2026-12-08');
      await courir('bo', '2026-12-08', 999);
      const samedi = a('2026-12-12', '10:00');
      expect(await avertirDesChallenges(le(a('2026-12-11', '10:00')))).toBe(0);
      expect(await avertirDesChallenges(le(a('2026-12-12', '05:00')))).toBe(0);
      expect(await avertirDesChallenges(le(samedi))).toBe(1);
      expect(await avisDe('bo', le(samedi))).toMatchObject([
        { type: 'challenge-rappel', challenge: { semaine: { debut: '2026-12-07', fin: '2026-12-13' } } },
      ]);
      for (const usagerId of ['ana', 'cam']) expect(await avis(usagerId, samedi)).toEqual([]);
      await marquerAvisLus('bo', le(samedi));
      expect(await avertirDesChallenges(le(a('2026-12-13', '10:00')))).toBe(0);
      expect(await avis('bo', a('2026-12-13', '23:00'))).toEqual(['challenge-rappel']);
      // La semaine finie, un rappel n'a plus rien à rappeler.
      expect(await avis('bo', a('2026-12-14', '00:10'))).toEqual([]);
    });
  });

  it('un nouveau règlement se dit toujours, aux personnes inscrites ; le brouillon change sans rien dire', async () => {
    const brouillon = await creerCampagne(EQUIPE, { ...SAISIE, slug: 'brouillon' }, le(AVANT));
    await nouveauReglement(brouillon, AVANT);
    const id = await publier();
    await inscrire(id, ['ana', 'bo', 'cam']);
    await quitterCampagne('bo', id, le(AVANT));
    await regler('cam', { challenges: false, rappelsChallenge: false });
    const quand = a('2026-12-08', '09:00');
    await nouveauReglement(id, quand);
    expect(await avis('ana', quand)).toEqual(['challenge-reglement']);
    expect(await avis('cam', quand)).toEqual(['challenge-reglement']);
    for (const usagerId of ['bo', 'dan']) expect(await ecrits(usagerId)).toBe(0);
    // Deux versions de suite : un seul avis non lu, remis en tête.
    await nouveauReglement(id, a('2026-12-08', '10:00'), '2026-12-15');
    expect(await avis('ana', a('2026-12-08', '10:00'))).toEqual(['challenge-reglement']);
  });

  it('un courriel ne part que sur demande, pour un rappel ou un règlement ; décoché, lu ou quitté, il s’arrête', async () => {
    const id = await publier();
    await inscrire(id, ['ana', 'bo', 'cam', 'dan']);
    for (const usagerId of ['ana', 'bo', 'cam']) await regler(usagerId, { courriel: true, rappelsChallenge: true });
    await regler('dan', { rappelsChallenge: true });
    await avertirDesChallenges(le(a('2026-12-01', '09:00')));
    expect(await courriels('ana')).toEqual([]);

    const samedi = a('2026-12-05', '10:00');
    await avertirDesChallenges(le(samedi));
    for (const usagerId of ['ana', 'bo', 'cam']) expect(await courriels(usagerId)).toHaveLength(1);
    expect(await avis('dan', samedi)).toEqual(['challenge-rappel', 'challenge-depart']);
    expect(await courriels('dan')).toEqual([]);

    // Avant l'envoi : l'une ne veut plus de rappel, l'autre quitte le challenge. Seul le troisième courriel part.
    await regler('ana', { courriel: true, rappelsChallenge: false });
    await quitterCampagne('bo', id, le(samedi));
    expect(await avis('bo', samedi)).toEqual([]);
    const envoi = creerEnvoiMemoire();
    const bilan = await traiterFileCourriels({
      stockage,
      envoi,
      adresseSite: 'https://exemple.test',
      langues: ['fr', 'en'],
      horloge: () => samedi,
      journal: { info: () => undefined, warn: () => undefined },
    });
    expect(bilan).toMatchObject({ envoyes: 1, annules: 2 });
    expect(envoi.messages.map((message) => message.a)).toEqual([usagerDeTest('cam').courriel]);
    const lu = envoi.messages.map((message) => `${message.sujet}\n${message.texte}`).join('');
    expect(lu).toContain('https://exemple.test/mon-espace/notifications');
    for (const detail of [SAISIE.titreFr, SAISIE.slug, '6 décembre']) expect(lu).not.toContain(detail);
  });

  it('un avis écrit pendant que la personne quittait le challenge ne se montre pas', async () => {
    const id = await publier();
    await inscrire(id, ['ana']);
    await quitterCampagne('ana', id, le(AVANT));
    const sujet = { type: 'challenge-reglement', campagneId: id, periodeId: null } as const;
    await stockage.transaction((d) => prevenir(d, sujet, ['ana'], AVANT));
    expect(await ecrits('ana')).toBe(1);
    expect(await avis('ana', AVANT)).toEqual([]);
  });

  it('l’export dit de quel challenge et de quelle semaine parle chaque avis, et les réglages choisis', async () => {
    const id = await publier();
    await inscrire(id, ['ana']);
    await regler('ana', { rappelsChallenge: true });
    await courir('ana', '2026-12-03');
    const cloture = a('2026-12-10', '08:00');
    await cloreSemainesEchues(le(cloture));
    const exporte = (await exporterDonnees('ana', le(cloture))) as { notifications: Record<string, unknown> };
    expect(exporte.notifications).toMatchObject({
      recues: [
        {
          type: 'challenge-semaine',
          club: null,
          challenge: SAISIE.titreFr,
          semaine: { debut: '2026-12-01', fin: '2026-12-06' },
          luLe: null,
        },
      ],
      reglages: { challenges: true, rappelsChallenge: true, courriel: false },
    });
  });
}
