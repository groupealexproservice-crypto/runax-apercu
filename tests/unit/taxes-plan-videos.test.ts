import { describe, expect, it } from 'vitest';
import {
  PRIX_ABONNEMENT_HT_CENTS,
  TAUX_TPS,
  TAUX_TVQ,
  calculerTaxesQuebec,
  formaterMontant,
  formaterTaux,
} from '@/lib/domain/taxes';
import {
  genererPlan,
  jourDeSortieLongue,
  seancesDuresAdjacentes,
  validerParametres,
  type ParametresPlan,
} from '@/lib/domain/plan';
import { filtrerVideos, trierVideos, type ItemVideo } from '@/lib/domain/videotheque';

describe('taxes du Québec', () => {
  it('abonnement à 35 $ HT : TPS 1,75 $, TVQ 3,49 $, TTC 40,24 $', () => {
    expect(PRIX_ABONNEMENT_HT_CENTS).toBe(3500);
    const d = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);
    expect(d).toEqual({ htCents: 3500, tpsCents: 175, tvqCents: 349, ttcCents: 4024 });
    expect(formaterMontant(d.ttcCents)).toBe('40,24 $');
  });

  it('calcule la TVQ sur le prix HT, sans la TPS', () => {
    const d = calculerTaxesQuebec(10000);
    expect(d.tvqCents).toBe(997.5 > 0 ? 998 : 0);
    expect(d.tpsCents + d.tvqCents + d.htCents).toBe(d.ttcCents);
  });

  it('refuse les montants non entiers ou négatifs', () => {
    expect(() => calculerTaxesQuebec(-1)).toThrow(RangeError);
    expect(() => calculerTaxesQuebec(35.5)).toThrow(RangeError);
  });

  it('écrit les montants et les taux à la manière de chaque langue', () => {
    const d = calculerTaxesQuebec(PRIX_ABONNEMENT_HT_CENTS);
    const montants = [d.htCents, d.tpsCents, d.tvqCents, d.ttcCents];
    expect(montants.map((c) => formaterMontant(c, 'en'))).toEqual(['CA$35.00', 'CA$1.75', 'CA$3.49', 'CA$40.24']);
    expect(montants.map((c) => formaterMontant(c, 'fr'))).toEqual(montants.map((c) => formaterMontant(c)));
    expect(formaterMontant(350000, 'en')).toBe('CA$3,500.00');
    expect(formaterMontant(-500, 'en')).toBe('-CA$5.00');
    // Espace insécable avant le signe de pourcentage en français, comme avant le dollar.
    expect(formaterTaux(TAUX_TPS)).toBe('5 %');
    expect(formaterTaux(TAUX_TVQ, 'fr')).toBe('9,975 %');
    expect(formaterTaux(TAUX_TPS, 'en')).toBe('5%');
    expect(formaterTaux(TAUX_TVQ, 'en')).toBe('9.975%');
  });

  it('formate les grands montants avec espaces insécables', () => {
    expect(formaterMontant(350000)).toBe('3 500,00 $');
  });
});

describe('générateur de plan (exemple)', () => {
  const base: ParametresPlan = {
    discipline: 'route',
    objectif: '10km',
    niveau: 'intermediaire',
    semaines: 8,
    joursDisponibles: [0, 2, 4, 6],
  };

  it('produit le nombre de semaines et de séances demandé, marqué comme exemple', () => {
    const plan = genererPlan(base);
    expect(plan.exemple).toBe(true);
    expect(plan.semaines).toHaveLength(8);
    for (const semaine of plan.semaines) expect(semaine.seances).toHaveLength(4);
  });

  it('place la sortie longue le dernier jour choisi et la séance clé sans la coller', () => {
    const plan = genererPlan(base);
    const premiere = plan.semaines[0];
    expect(premiere?.seances.find((s) => s.type === 'sortie-longue')?.jour).toBe(6);
    expect(premiere?.seances.find((s) => s.type === 'seuil')?.jour).toBe(0);
    expect(seancesDuresAdjacentes(plan)).toBe(0);
  });

  it('place la sortie longue le jour choisi, le lundi (jour 0) compris', () => {
    for (const choisi of [0, 2, 4, 6] as const) {
      const plan = genererPlan({ ...base, sortieLongueJour: choisi });
      expect(plan.parametres.sortieLongueJour).toBe(choisi);
      for (const semaine of plan.semaines) {
        expect(semaine.seances.filter((s) => s.type === 'sortie-longue').map((s) => s.jour)).toEqual([choisi]);
      }
      expect(seancesDuresAdjacentes(plan)).toBe(0);
    }
  });

  it('prend le dernier jour disponible quand le jour choisi ne l’est pas', () => {
    expect(jourDeSortieLongue([1, 3, 5], 0)).toBe(5);
    expect(jourDeSortieLongue([5, 1, 3], undefined)).toBe(5);
    expect(jourDeSortieLongue([3, 0], 0)).toBe(0);
    expect(jourDeSortieLongue([], 2)).toBeUndefined();
    const plan = genererPlan({ ...base, joursDisponibles: [1, 3, 5], sortieLongueJour: 0 });
    expect(plan.parametres.sortieLongueJour).toBe(5);
    expect(plan.semaines[0]?.seances.find((s) => s.type === 'sortie-longue')?.jour).toBe(5);
  });

  it('allège une semaine sur quatre, avec moins de volume que la précédente', () => {
    const plan = genererPlan(base);
    const troisieme = plan.semaines[2];
    const quatrieme = plan.semaines[3];
    expect(quatrieme?.allegee).toBe(true);
    expect(troisieme?.allegee).toBe(false);
    expect(quatrieme?.dureeTotaleMin ?? 0).toBeLessThan(troisieme?.dureeTotaleMin ?? 0);
  });

  it('adapte la séance clé à la discipline', () => {
    const piste = genererPlan({ ...base, discipline: 'piste', objectif: '3000m', joursDisponibles: [1, 3, 5] });
    expect(piste.semaines[0]?.seances.some((s) => s.type === 'fractionne')).toBe(true);
    const trail = genererPlan({ ...base, discipline: 'trail', objectif: 'trail', joursDisponibles: [1, 3, 5] });
    expect(trail.semaines[0]?.seances.some((s) => s.type === 'cotes')).toBe(true);
  });

  it('refuse les paramètres hors bornes ou incohérents', () => {
    expect(validerParametres({ ...base, semaines: 2 })).toMatch(/semaines/);
    expect(validerParametres({ ...base, joursDisponibles: [1] })).toMatch(/jours/);
    expect(validerParametres({ ...base, objectif: '3000m' })).toMatch(/discipline/);
    expect(() => genererPlan({ ...base, semaines: 99 })).toThrow(RangeError);
  });
});

describe('vidéothèque', () => {
  const items: ItemVideo[] = [
    {
      id: 'a',
      titre: 'Le steeple : technique des haies',
      resume: 'Appuis et franchissements.',
      discipline: 'piste',
      theme: 'steeple-piste',
      niveau: 'debutant',
      dureeMin: 12,
      statut: 'video-a-produire',
      publieLe: '2026-03-01',
      tags: ['haies'],
      fiche: '/apprendre/cours/fractionne-sur-piste',
    },
    {
      id: 'b',
      titre: 'Mobilité des hanches',
      resume: 'Cinq minutes avant de courir.',
      discipline: 'general',
      theme: 'mobilite',
      niveau: 'tous',
      dureeMin: 8,
      statut: 'exemple',
      publieLe: '2026-02-01',
      tags: [],
      fiche: '/sante/mobilite',
    },
    {
      id: 'c',
      titre: 'Récupération après la sortie longue',
      resume: 'Sommeil, eau, marche.',
      discipline: 'route',
      theme: 'recuperation',
      niveau: 'avance',
      dureeMin: 25,
      statut: 'video-a-produire',
      publieLe: '2026-04-01',
      tags: [],
      fiche: '/apprendre/cours/sortie-longue',
    },
  ];

  it('filtre par discipline en gardant les contenus communs', () => {
    expect(filtrerVideos(items, { discipline: 'piste' }).map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('filtre par niveau, en gardant les contenus pour tous', () => {
    expect(filtrerVideos(items, { niveau: 'debutant' }).map((i) => i.id)).toEqual(['a', 'b']);
  });

  it('cherche sans tenir compte des accents', () => {
    expect(filtrerVideos(items, { q: 'recuperation' }).map((i) => i.id)).toEqual(['c']);
    expect(filtrerVideos(items, { q: 'STEEPLE haies' }).map((i) => i.id)).toEqual(['a']);
  });

  it('combine les filtres et trie par durée', () => {
    expect(filtrerVideos(items, { dureeMax: 10 }).map((i) => i.id)).toEqual(['b']);
    expect(trierVideos(items, 'duree-croissante').map((i) => i.id)).toEqual(['b', 'a', 'c']);
    expect(trierVideos(items, 'recent')[0]?.id).toBe('c');
  });
});
