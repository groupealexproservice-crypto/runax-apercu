import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { syntheseCharge } from '@/lib/domain/performance';
import { semainesDe } from '@/lib/domain/fenetres';
import type { SortieValidee } from '@/lib/domain/sorties';
import { textesEspaces } from '@/lib/i18n/textes/espaces';
import { creerSortie, journalDe } from '@/lib/serveur/journal';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const JOUR = '2026-12-27';
const COURSE: SortieValidee = {
  date: JOUR,
  type: 'facile',
  sport: 'course',
  terrain: null,
  titre: 'Course actuelle',
  distanceM: 5000,
  dureeS: 1800,
  deniveleM: null,
  notes: '',
  ressenti: '',
  rpe: 5,
};
const MARCHE: SortieValidee = {
  ...COURSE,
  date: '2026-12-20',
  sport: 'marche',
  titre: 'Marche précédente',
  distanceM: 2500,
};
const normaliser = (s: string) => s.replace(/\s+/g, ' ');

export function suiteChargeActivites(fabrique: FabriqueStockage): void {
  describe('charge : activité et course ne sont pas synonymes', () => {
    let base: StockageDeTest;
    const options = () => ({ stockage: base.stockage, maintenant: new Date(JOUR + 'T15:00:00Z') });
    const lire = () => journalDe('ana', options());
    const ajouter = (s: SortieValidee, origine: 'saisie' | 'fichier' = 'saisie') =>
      creerSortie('ana', s, origine, options());
    beforeEach(async () => {
      base = await fabrique();
      await insererUsagers(base.stockage, usagerDeTest('ana'), usagerDeTest('bo'));
    });
    afterEach(async () => base.fermer());

    it('journal vide : aucun acte enregistré, libellé anglais exact', async () => {
      const synthese = syntheseCharge(await lire(), JOUR);
      expect(synthese).toEqual({
        sorties: 0,
        dureeS: 0,
        distanceM: 0,
        semaineM: 0,
        semainePrecedenteM: 0,
        semainePrecedenteMemeJourM: 0,
        charge: 'vide',
      });
      expect(normaliser(textesEspaces.en.totaux.lecture[synthese.charge])).toBe('No activities in the log yet.');
      expect(normaliser(textesEspaces.fr.totaux.lecture[synthese.charge])).toBe(
        'Aucune activité au journal pour le moment.',
      );
    });

    it('marche seule : une activité et 30 minutes, aucun kilomètre couru, pas de fausse absence', async () => {
      await ajouter(MARCHE);
      const synthese = syntheseCharge(await lire(), JOUR);
      expect(synthese).toEqual({
        sorties: 1,
        dureeS: 1800,
        distanceM: 0,
        semaineM: 0,
        semainePrecedenteM: 0,
        semainePrecedenteMemeJourM: 0,
        charge: 'stable',
      });
      expect(textesEspaces.en.totaux.sorties).toBe('Activities in the log');
      expect(textesEspaces.fr.totaux.sorties).toBe('Activités au journal');
    });

    it('marche, course et copie réelle : deux activités, 5 km, 60 minutes, reprise de course seulement', async () => {
      await ajouter(MARCHE);
      const idCourse = await ajouter(COURSE, 'fichier');
      const idCopie = await ajouter({ ...COURSE, titre: 'Copie de la course' });
      const journal = await lire();
      expect(journal).toHaveLength(3);
      expect(journal.find((s) => s.id === idCopie)?.doublonDe).toBe(idCourse);
      const synthese = syntheseCharge(journal, JOUR);
      expect(synthese).toEqual({
        sorties: 2,
        dureeS: 3600,
        distanceM: 5000,
        semaineM: 5000,
        semainePrecedenteM: 0,
        semainePrecedenteMemeJourM: 0,
        charge: 'reprise',
      });
      expect(semainesDe(journal, JOUR, 2)).toMatchObject([
        { seances: 1, distanceM: 0, dureeS: 1800, dureeCourseS: 0, charge: 150, chargeEtat: 'complete' },
        { seances: 1, distanceM: 5000, dureeS: 1800, dureeCourseS: 1800, charge: 150, chargeEtat: 'complete' },
      ]);
      expect(await journalDe('bo', options())).toEqual([]);
      expect(normaliser(textesEspaces.fr.totaux.lecture[synthese.charge])).toBe(
        'La course à pied reprend cette semaine, après une semaine sans kilomètres courus enregistrés.',
      );
      expect(normaliser(textesEspaces.en.totaux.lecture[synthese.charge])).toBe(
        'Running resumes this week, after a week with no logged running kilometres.',
      );
    });
  });
}
