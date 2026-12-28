/**
 * Objectifs d'une personne, sur chaque stockage : ajout et corrections, une seule propriétaire, course visée du
 * laboratoire reprise sans double saisie, ce qu'un coach peut lire, résultat relié au journal, envois simultanés, export
 * et effacement. Données fictives.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { OBJECTIFS_MAX, type ChampsObjectif } from '@/lib/domain/objectifs';
import { typographier } from '@/lib/i18n/typographie';
import { definirPartagesSuivi } from '@/lib/serveur/coaching';
import { exporterDonnees, supprimerCompte } from '@/lib/serveur/comptes';
import type { Stockage } from '@/lib/serveur/depots';
import { creerSortie, supprimerSortie } from '@/lib/serveur/journal';
import {
  ajouterObjectif,
  changerEtat,
  modifierObjectif,
  noterResultat,
  objectifDe,
  objectifsDe,
  objectifsDeLaSortie,
  supprimerObjectif,
} from '@/lib/serveur/objectifs';
import { coursePourCoach, enregistrerCourseLab } from '@/lib/serveur/performance-lab';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const [A, B, COACH] = ['objectif-a', 'objectif-b', 'objectif-coach'] as const;
const SEMI = 21_097.5;

const champs = (change: Partial<ChampsObjectif> = {}): ChampsObjectif => ({
  nature: 'course',
  titre: '',
  date: '2027-05-02',
  fuseau: 'America/Montreal',
  distanceM: 10_000,
  priorite: 'A',
  objectifS: 2700,
  terrain: null,
  note: '',
  ...change,
});

export function suiteObjectifs(fabrique: FabriqueStockage): void {
  describe('objectifs d’une personne', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    let maintenant = new Date('2027-03-01T15:00:00.000Z');
    const options = () => ({ stockage, maintenant });
    const liste = async (qui: string) => (await objectifsDe(qui, options())).objectifs;
    const lab = (qui: string) => stockage.lire((d) => d.labCourses.trouver({ usagerId: qui }));
    const version = async (qui: string, id: string) => (await liste(qui)).find((o) => o.id === id)?.version ?? '';
    const resume = async (qui: string) =>
      (await liste(qui)).map((o) => [o.date, o.distanceM, o.priorite, o.objectifS, o.etat, o.resultatS]);
    const courir = (
      qui: string,
      date: string,
      distanceM = 10_050,
      dureeS = 2712,
      sport: 'course' | 'autre' = 'course',
    ) =>
      creerSortie(
        qui,
        {
          ...{ date, type: 'course', sport, terrain: null, titre: `Sortie du ${date}`, distanceM, dureeS },
          ...{ deniveleM: null, rpe: null, notes: '', ressenti: '' },
        },
        'saisie',
        options(),
      );
    const suivre = () =>
      stockage.transaction(async (d) => {
        const debut = '2027-02-10T10:00:00.000Z';
        await d.coachs.inserer({ usagerId: COACH, accordeLe: debut, accordeParId: COACH });
        await d.affectations.inserer({
          ...{ id: 'suivi-a', coachId: COACH, athleteId: A, statut: 'active' },
          ...{ proposeeLe: debut, proposeeParId: COACH, repondueLe: debut, termineeLe: null },
        });
      });

    beforeEach(async () => {
      maintenant = new Date('2027-03-01T15:00:00.000Z');
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, usagerDeTest(A), usagerDeTest(B), usagerDeTest(COACH));
    });
    afterEach(() => base.fermer());

    it('ajoute, corrige, abandonne, reprend et supprime', async () => {
      expect(await liste(A)).toEqual([]);
      const id = await ajouterObjectif(A, champs({ titre: 'Course du parc', note: 'Dossard à retirer' }), options());
      expect((await liste(A))[0]).toMatchObject({
        id,
        titre: 'Course du parc',
        etat: 'prevu',
        note: 'Dossard à retirer',
      });
      await modifierObjectif(
        A,
        id,
        await version(A, id),
        champs({ titre: 'Course du lac', objectifS: null }),
        options(),
      );
      expect((await liste(A))[0]).toMatchObject({ id, titre: 'Course du lac', note: '', objectifS: null });
      await changerEtat(A, id, 'abandonner', options());
      await changerEtat(A, id, 'abandonner', options());
      expect((await liste(A))[0]?.etat).toBe('abandonne');
      await changerEtat(A, id, 'reprendre', options());
      expect((await liste(A))[0]?.etat).toBe('prevu');
      await supprimerObjectif(A, id, options());
      expect(await liste(A)).toEqual([]);
      await expect(supprimerObjectif(A, id, options())).rejects.toThrow('introuvable');
    });

    it('un identifiant d’une autre personne se comporte comme un identifiant inconnu', async () => {
      const id = await ajouterObjectif(A, champs({ date: '2027-02-28' }), options());
      const sienne = await courir(B, '2027-02-28');
      const v = await version(A, id);
      expect(await liste(B)).toEqual([]);
      expect(await objectifDe(B, id, options())).toBeNull();
      for (const inconnu of [id, 'inconnu']) {
        const essais = [
          () => modifierObjectif(B, inconnu, v, champs(), options()),
          () => noterResultat(B, inconnu, v, { resultatS: 2700, sortieId: null }, options()),
          () => changerEtat(B, inconnu, 'abandonner', options()),
          () => supprimerObjectif(B, inconnu, options()),
        ];
        for (const essai of essais) await expect(essai()).rejects.toThrow('Objectif introuvable.');
      }
      // La sortie d'une autre personne non plus ne se relie pas, et ne se devine pas.
      for (const sortieId of [sienne, 'inconnue']) {
        await expect(noterResultat(A, id, v, { resultatS: null, sortieId }, options())).rejects.toThrow(
          'Sortie introuvable dans votre journal.',
        );
      }
      expect((await objectifDe(A, id, options()))?.candidates).toEqual([]);
      expect(await objectifsDeLaSortie(A, sienne, options())).toEqual({ conclus: [], possibles: [] });
      expect((await liste(A))[0]).toMatchObject({ id, etat: 'prevu', sortieId: null });
    });

    it('un envoi reçu deux fois ne crée qu’un objectif, et une correction périmée est refusée', async () => {
      const [un, deux] = await Promise.all([
        ajouterObjectif(A, champs({ titre: 'Course du parc' }), options()),
        ajouterObjectif(A, champs({ titre: 'Course du parc' }), options()),
      ]);
      expect(deux).toBe(un);
      expect(await liste(A)).toHaveLength(1);
      await expect(ajouterObjectif(A, champs({ titre: 'COURSE DU PARC', priorite: 'B' }), options())).rejects.toThrow(
        'déjà dans vos objectifs',
      );
      // Deux courses du même jour ont chacune leur nom : c'est un conflit à montrer, pas une saisie à refuser.
      const autre = await ajouterObjectif(A, champs({ titre: 'Course du lac', priorite: 'B' }), options());
      const v = await version(A, autre);
      await modifierObjectif(A, autre, v, champs({ titre: 'Course du lac', note: 'premier onglet' }), options());
      await expect(
        modifierObjectif(A, autre, v, champs({ titre: 'Course du lac', note: 'second onglet' }), options()),
      ).rejects.toThrow('a changé depuis');
      // Le même envoi, reçu une seconde fois, a déjà ce qu'il demande.
      await modifierObjectif(A, autre, v, champs({ titre: 'Course du lac', note: 'premier onglet' }), options());
      expect((await liste(A)).map((o) => o.note)).toEqual(['', 'premier onglet']);
    });

    it('borne le nombre d’objectifs', async () => {
      await stockage.transaction(async (d) => {
        for (let n = 0; n < OBJECTIFS_MAX; n += 1) {
          await d.objectifsCourse.inserer({
            ...champs({ nature: 'personnel', titre: `But ${n}`, distanceM: null, objectifS: null }),
            ...{ id: `but-${n}`, usagerId: A, etat: 'prevu', resultatS: null, sortieId: null },
            ...{ creeLe: maintenant.toISOString(), modifieLe: maintenant.toISOString() },
          });
        }
      });
      await expect(ajouterObjectif(A, champs(), options())).rejects.toThrow(String(OBJECTIFS_MAX));
      expect(await ajouterObjectif(B, champs(), options())).toBeTruthy();
    });

    describe('course visée du laboratoire', () => {
      const visee = { date: '2027-04-11', distanceM: SEMI, objectifS: 6300, resultatS: null };

      it('une course visée d’avant se montre sans rien écrire, sous une adresse qui ne change plus', async () => {
        await enregistrerCourseLab(A, visee, options());
        const [vu] = await liste(A);
        expect(vu).toMatchObject({ nature: 'course', titre: '', ...visee, priorite: 'A', etat: 'prevu' });
        expect(await liste(A)).toEqual([vu]);
        expect(await stockage.lire((d) => d.objectifsCourse.compter())).toBe(0);
        const id = vu?.id ?? '';
        expect((await objectifDe(A, id, options()))?.suiviParLeLaboratoire).toBe(true);
        const saisi = champs({ date: visee.date, distanceM: SEMI, titre: 'Semi du fleuve' });
        await modifierObjectif(A, id, vu?.version ?? '', { ...saisi, objectifS: 6240 }, options());
        expect(await liste(A)).toHaveLength(1);
        expect((await liste(A))[0]).toMatchObject({ id, titre: 'Semi du fleuve', objectifS: 6240 });
        expect(await lab(A)).toMatchObject({ date: '2027-04-11', distanceM: SEMI, objectifS: 6240 });
      });

      it('la course posée depuis un objectif est celle que le laboratoire aurait écrite', async () => {
        await ajouterObjectif(A, { ...champs(), date: visee.date, distanceM: SEMI, objectifS: 6300 }, options());
        await enregistrerCourseLab(B, visee, options());
        expect(await lab(A)).toEqual({ ...(await lab(B)), usagerId: A });
      });

      it('la course A la plus proche l’alimente ; ni une B, ni un but, ni une distance qu’il ne connaît pas', async () => {
        const loin = await ajouterObjectif(
          A,
          champs({ date: '2027-10-10', distanceM: 42_195, objectifS: 14_400 }),
          options(),
        );
        await ajouterObjectif(A, champs({ date: '2027-04-01', priorite: 'B' }), options());
        await ajouterObjectif(A, champs({ date: '2027-04-02', distanceM: 5000, objectifS: 1300 }), options());
        const but = { nature: 'personnel' as const, titre: 'Dix kilomètres sans marcher', date: '2027-04-03' };
        await ajouterObjectif(A, champs(but), options());
        expect(await lab(A)).toMatchObject({ date: '2027-10-10', distanceM: 42_195 });
        const proche = await ajouterObjectif(A, champs({ date: '2027-05-02' }), options());
        expect(await lab(A)).toMatchObject({ date: '2027-05-02', distanceM: 10_000, objectifS: 2700 });
        await changerEtat(A, proche, 'abandonner', options());
        expect(await lab(A)).toMatchObject({ date: '2027-10-10' });
        await supprimerObjectif(A, loin, options());
        expect(await lab(A)).toBeNull();
        expect(await liste(A)).toHaveLength(4);
      });

      it('passée la course, la suivante prend sa place dès qu’un résultat est noté', async () => {
        const premiere = await ajouterObjectif(A, champs({ date: '2027-03-07' }), options());
        await ajouterObjectif(A, champs({ date: '2027-10-10', distanceM: 42_195, objectifS: null }), options());
        maintenant = new Date('2027-03-08T15:00:00.000Z');
        await noterResultat(A, premiere, await version(A, premiere), { resultatS: 2650, sortieId: null }, options());
        expect(await lab(A)).toMatchObject({ date: '2027-10-10', resultatS: null });
        expect((await liste(A)).find((o) => o.id === premiere)).toMatchObject({ etat: 'couru', resultatS: 2650 });
      });

      it('une saisie faite ensuite dans le laboratoire est reprise, sans perdre ni doubler la course', async () => {
        const id = await ajouterObjectif(A, champs({ titre: 'Course du parc', date: '2027-02-28' }), options());
        // Même course : le temps et le résultat écrits au laboratoire, plus récents, l'emportent.
        await enregistrerCourseLab(
          A,
          { date: '2027-02-28', distanceM: 10_000, objectifS: 2640, resultatS: 2650 },
          options(),
        );
        expect(await liste(A)).toHaveLength(1);
        expect((await liste(A))[0]).toMatchObject({
          id,
          titre: 'Course du parc',
          objectifS: 2640,
          resultatS: 2650,
          etat: 'couru',
        });
        // Résultat retiré au laboratoire : la course est à conclure de nouveau.
        await enregistrerCourseLab(
          A,
          { date: '2027-02-28', distanceM: 10_000, objectifS: 2640, resultatS: null },
          options(),
        );
        expect((await liste(A))[0]).toMatchObject({ id, etat: 'prevu', resultatS: null });
        // Une autre course : elle s'ajoute, la première reste.
        await enregistrerCourseLab(A, visee, options());
        await ajouterObjectif(A, champs({ date: '2027-09-01', priorite: 'C' }), options());
        expect(await resume(A)).toEqual([
          ['2027-02-28', 10_000, 'A', 2700, 'prevu', null],
          ['2027-04-11', SEMI, 'A', 6300, 'prevu', null],
          ['2027-09-01', 10_000, 'C', 2700, 'prevu', null],
        ]);
      });

      it('deux écritures au même moment, l’une au laboratoire, l’autre ici : les deux courses restent', async () => {
        await Promise.all([
          ajouterObjectif(A, champs({ date: '2027-05-02' }), options()),
          enregistrerCourseLab(A, visee, options()),
          ajouterObjectif(A, champs({ date: '2027-06-06' }), options()),
        ]);
        await ajouterObjectif(A, champs({ date: '2027-12-01', priorite: 'C' }), options());
        expect((await resume(A)).map(([date]) => date).sort()).toEqual([
          '2027-04-11',
          '2027-05-02',
          '2027-06-06',
          '2027-12-01',
        ]);
        expect(await lab(A)).toMatchObject({ date: '2027-04-11' });
      });
    });

    it('un coach ne voit aucun objectif sans l’accord de l’athlète, et n’en voit jamais ni le nom ni la note', async () => {
      await suivre();
      const id = await ajouterObjectif(A, champs({ titre: 'Nom-secret', note: 'Note-secrète' }), options());
      expect(await coursePourCoach(COACH, A, options())).toBeNull();
      expect((await objectifsDe(A, options())).coach).toEqual({ voitLaCourse: false });
      await definirPartagesSuivi(A, 'suivi-a', ['objectif'], options());
      const montree = await coursePourCoach(COACH, A, options());
      expect(montree).toMatchObject({ date: '2027-05-02', distanceM: 10_000, objectifS: 2700 });
      expect(JSON.stringify(montree)).not.toContain('secr');
      expect((await objectifsDe(A, options())).coach).toEqual({ voitLaCourse: true });
      maintenant = new Date('2027-03-01T15:01:00.000Z');
      await definirPartagesSuivi(A, 'suivi-a', [], options());
      expect(await coursePourCoach(COACH, A, options())).toBeNull();
      await supprimerObjectif(A, id, options());
    });

    it('une course écrite au laboratoire pendant le suivi reste montrée au coach ; la suivante ne l’est pas', async () => {
      await suivre();
      await enregistrerCourseLab(
        A,
        { date: '2027-04-11', distanceM: SEMI, objectifS: 6300, resultatS: null },
        options(),
      );
      const [vu] = await liste(A);
      if (!vu) throw new Error('Course visée absente de la liste.');
      const { id, version: v } = vu;
      await modifierObjectif(A, id, v, champs({ date: '2027-04-18', distanceM: SEMI, objectifS: 6200 }), options());
      expect(await coursePourCoach(COACH, A, options())).toMatchObject({ date: '2027-04-18', objectifS: 6200 });
      await ajouterObjectif(A, champs({ date: '2027-04-04' }), options());
      expect(await lab(A)).toMatchObject({ date: '2027-04-04', affectationId: null });
      expect(await coursePourCoach(COACH, A, options())).toBeNull();
    });

    describe('résultat', () => {
      it('se note à partir du jour de la course, à l’heure du lieu', async () => {
        const paris = await ajouterObjectif(A, champs({ date: '2027-03-02', fuseau: 'Europe/Paris' }), options());
        const montreal = await ajouterObjectif(
          A,
          champs({ date: '2027-03-02', distanceM: 5000, objectifS: null }),
          options(),
        );
        // 23 h 30 UTC le 1er mars : déjà le 2 à Paris, encore le 1er à Montréal.
        maintenant = new Date('2027-03-01T23:30:00.000Z');
        const rien = { resultatS: null, sortieId: null };
        await noterResultat(A, paris, await version(A, paris), rien, options());
        await expect(noterResultat(A, montreal, await version(A, montreal), rien, options())).rejects.toThrow(
          'pas encore eu lieu',
        );
        expect((await liste(A)).map((o) => o.etat)).toEqual(['couru', 'prevu']);
      });

      it('se relie à une course à pied du journal, une seule fois, et survit à sa suppression', async () => {
        maintenant = new Date('2027-05-03T15:00:00.000Z');
        const id = await ajouterObjectif(A, champs({ titre: 'Course du parc' }), options());
        const bonne = await courir(A, '2027-05-02');
        const tropTot = await courir(A, '2027-04-30');
        const velo = await courir(A, '2027-05-02', 30_000, 3600, 'autre');
        expect((await objectifDe(A, id, options()))?.candidates.map((s) => s.id)).toEqual([bonne]);
        expect((await objectifsDeLaSortie(A, bonne, options())).possibles.map((o) => o.id)).toEqual([id]);
        expect((await objectifsDeLaSortie(A, velo, options())).possibles).toEqual([]);
        for (const sortieId of [tropTot, velo]) {
          await expect(
            noterResultat(A, id, await version(A, id), { resultatS: null, sortieId }, options()),
          ).rejects.toThrow('même jour');
        }
        await noterResultat(A, id, await version(A, id), { resultatS: null, sortieId: bonne }, options());
        expect((await objectifDe(A, id, options()))?.sortie).toMatchObject({ id: bonne, dureeS: 2712 });
        expect(await objectifsDeLaSortie(A, bonne, options())).toMatchObject({ conclus: [{ id }], possibles: [] });

        const autre = await ajouterObjectif(A, champs({ titre: 'Course du lac', priorite: 'C' }), options());
        await expect(
          noterResultat(A, autre, await version(A, autre), { resultatS: null, sortieId: bonne }, options()),
        ).rejects.toThrow(typographier('« Course du parc »'));
        // Corriger la date de la course ne peut pas la détacher en silence de sa sortie.
        await expect(
          modifierObjectif(
            A,
            id,
            await version(A, id),
            champs({ titre: 'Course du parc', date: '2027-04-20' }),
            options(),
          ),
        ).rejects.toThrow('même jour');

        await supprimerSortie(A, bonne, options());
        expect((await liste(A)).find((o) => o.id === id)).toMatchObject({ etat: 'couru', sortieId: null });
      });

      it('retiré, il rend l’objectif prévu ; un objectif terminé ne s’abandonne pas par mégarde', async () => {
        const id = await ajouterObjectif(A, champs({ date: '2027-02-28' }), options());
        await noterResultat(A, id, await version(A, id), { resultatS: 2650, sortieId: null }, options());
        await expect(changerEtat(A, id, 'abandonner', options())).rejects.toThrow('déjà un résultat');
        await expect(changerEtat(A, id, 'rouvrir', options())).resolves.toBeUndefined();
        expect((await liste(A))[0]).toMatchObject({ etat: 'prevu', resultatS: null });
        expect(await lab(A)).toMatchObject({ date: '2027-02-28', resultatS: null });
      });

      it('une sortie supprimée pendant qu’on la relie ne laisse jamais un lien mort', async () => {
        const id = await ajouterObjectif(A, champs({ date: '2027-02-28' }), options());
        const sortie = await courir(A, '2027-02-28');
        const v = await version(A, id);
        await Promise.allSettled([
          noterResultat(A, id, v, { resultatS: null, sortieId: sortie }, options()),
          supprimerSortie(A, sortie, options()),
          modifierObjectif(A, id, v, champs({ date: '2027-02-28', note: 'au même moment' }), options()),
        ]);
        expect(await stockage.lire((d) => d.sorties.parId(sortie))).toBeNull();
        expect((await liste(A))[0]?.sortieId).toBeNull();
      });
    });

    it('l’export contient les objectifs de la personne seule ; la suppression du compte les efface', async () => {
      await ajouterObjectif(A, champs({ titre: 'Course-de-A' }), options());
      await ajouterObjectif(B, champs({ titre: 'Course-de-B' }), options());
      const exporte = await exporterDonnees(A, options());
      expect(exporte.objectifs).toEqual([expect.objectContaining({ titre: 'Course-de-A', etat: 'prevu' })]);
      expect(JSON.stringify(exporte)).not.toContain('Course-de-B');
      await supprimerCompte(A, options());
      expect((await stockage.lire((d) => d.objectifsCourse.liste())).map((o) => o.titre)).toEqual(['Course-de-B']);
      await expect(ajouterObjectif(A, champs(), options())).rejects.toThrow();
    });
  });
}
