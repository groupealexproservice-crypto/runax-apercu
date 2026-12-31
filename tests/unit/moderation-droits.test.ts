import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Vue } from '@/lib/domain/communaute';
import type { SortieValidee } from '@/lib/domain/sorties';
import { signaler, traiterSignalement } from '@/lib/serveur/communaute';
import { creerSortie, definirPartage } from '@/lib/serveur/journal';
import { contesterDecision, decisionsPourAuteur, signalementsDe } from '@/lib/serveur/moderation';
import { textesModeration } from '@/lib/i18n/textes/moderation';
import { COURSE, insererUsagers, stockageJsonDeTest, usagerDeTest, type StockageDeTest } from '../partages/stockages';

const MAINTENANT = new Date('2026-12-31T15:00:00.000Z');
const EQUIPE: Vue = { usagerId: 'equipe', estAdmin: true };
const TEMOIN: Vue = { usagerId: 'temoin', estAdmin: false };
const EXPLICATION = 'Texte de test : lien commercial répété dans les notes de la sortie.';
const SORTIE: SortieValidee = {
  date: '2026-12-10',
  type: 'facile',
  ...COURSE,
  titre: 'Sortie fictive à modérer',
  distanceM: 8000,
  dureeS: 2700,
  deniveleM: 20,
  notes: 'Donnée de test, sans valeur réelle.',
  ressenti: '',
  rpe: null,
};

describe('droits de la modération', () => {
  let essai: StockageDeTest;

  beforeEach(async () => {
    essai = await stockageJsonDeTest();
    await insererUsagers(
      essai.stockage,
      usagerDeTest('autrice'),
      usagerDeTest('temoin'),
      usagerDeTest('equipe'),
      usagerDeTest('autre'),
    );
  });

  afterEach(async () => {
    await essai.fermer();
  });

  const options = () => ({ stockage: essai.stockage, maintenant: MAINTENANT });

  it('cache à l’auteur qui a signalé, et au signaleur l’explication adressée à l’auteur', async () => {
    const sortieId = await creerSortie('autrice', SORTIE, 'saisie', options());
    await definirPartage('autrice', sortieId, 'membres', true, options());
    await signaler(TEMOIN, { type: 'sortie', id: sortieId, sortieId: null }, 'spam', '', options());
    const signalementId =
      (await essai.stockage.lire((d) => d.signalements.envoyesPar('temoin'))).find((g) => g.cibleId === sortieId)?.id ??
      '';
    await traiterSignalement(EQUIPE, signalementId, 'masquer', { regle: 'spam', explication: EXPLICATION }, options());

    const decisions = await decisionsPourAuteur('autrice', 'fr', options());
    expect(decisions).toHaveLength(1);
    expect(decisions[0]?.explication).toBe(EXPLICATION);
    const vuParAuteur = JSON.stringify(decisions);
    for (const interdit of ['temoin', 'test-temoin', 'equipe', 'test-equipe', 'signalementId']) {
      expect(vuParAuteur).not.toContain(interdit);
    }

    const signalements = await signalementsDe('temoin', 'fr', options());
    expect(signalements).toHaveLength(1);
    const vuParSignaleur = JSON.stringify(signalements);
    expect(vuParSignaleur).not.toContain(EXPLICATION);
    expect(vuParSignaleur).not.toContain('autrice');
    expect(vuParSignaleur).not.toContain('test-autrice');

    expect(await decisionsPourAuteur('autre', 'fr', options())).toEqual([]);
    expect(await signalementsDe('autre', 'fr', options())).toEqual([]);
    const decisionId = decisions[0]?.id ?? '';
    await expect(
      contesterDecision('autre', decisionId, 'Texte de test : cette sortie n’est pas de la publicité.', options()),
    ).rejects.toThrow(/introuvable/);
  });

  it('dit à l’auteur qu’il ne voit jamais qui a signalé', () => {
    expect(textesModeration.fr.decisions.intro).toMatch(/jamais qui a signalé/);
    expect(textesModeration.en.decisions.intro).toMatch(/never see who reported/);
  });
});
