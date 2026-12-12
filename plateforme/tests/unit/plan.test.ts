import { describe, expect, it } from 'vitest';
import { ajouterJours, distanceCirculaire, jourSemaine, lundiDe, type Jour } from '@/domain/dates';
import { erreursDefinition } from '@/domain/intervalles';
import { planVersIcs, plierLigne, echapperTexte } from '@/domain/plan/ics';
import {
  chargeSemaine,
  erreursReponses,
  genererPlan,
  joursDeReport,
  marquer,
  modifierReponses,
  placer,
  recalculer,
  reporter,
} from '@/domain/plan/moteur';
import { objectifParId, objectifs, phases } from '@/domain/plan/objectifs';
import type { NiveauPlan, Plan, Reponses } from '@/domain/plan/types';

const base: Reponses = {
  discipline: 'route',
  objectif: '10km',
  niveau: 'progresser',
  seancesParSemaine: 4,
  joursDisponibles: [1, 2, 3, 4, 5, 6],
  jourSortieLongue: 6,
  reprise: false,
  sansPiste: false,
  debut: '2027-01-04',
};
const meta = { id: 'test', creeLe: '2027-01-01' };
const niveaux: NiveauPlan[] = ['debuter', 'progresser', 'performer'];
const ensemblesJours: Jour[][] = [
  [0, 1, 2, 3, 4, 5, 6],
  [1, 3, 5, 6],
  [0, 2, 6],
  [5, 6],
  [0, 1, 2, 3],
];

function* configurations(): Generator<Reponses> {
  for (const o of objectifs)
    for (const niveau of niveaux)
      for (const jours of ensemblesJours)
        for (let n = 2; n <= Math.min(6, jours.length); n++)
          yield {
            ...base,
            discipline: o.discipline,
            objectif: o.id,
            niveau,
            joursDisponibles: jours,
            jourSortieLongue: jours[jours.length - 1] as Jour,
            seancesParSemaine: n,
          };
}

const toutes = (p: Plan) => p.semaines.flatMap((s) => s.seances);

describe('validation des réponses', () => {
  it('accepte une réponse complète', () => {
    expect(erreursReponses(base)).toEqual([]);
  });
  it('refuse les incohérences', () => {
    expect(erreursReponses({ ...base, objectif: 'trail-long' })).not.toEqual([]);
    expect(erreursReponses({ ...base, seancesParSemaine: 7 })).not.toEqual([]);
    expect(
      erreursReponses({ ...base, joursDisponibles: [1, 2], seancesParSemaine: 3 }),
    ).not.toEqual([]);
    expect(erreursReponses({ ...base, jourSortieLongue: 0 })).not.toEqual([]);
    expect(erreursReponses({ ...base, debut: '2027-01-05' })).not.toEqual([]);
    expect(
      erreursReponses({ ...base, tempsRecent: { distanceM: 5000, secondes: 300 } }),
    ).not.toEqual([]);
  });
});

describe('phases', () => {
  it('se suivent dans l’ordre et finissent par l’affûtage', () => {
    for (const n of [8, 10, 12, 16]) {
      const p = phases(n);
      expect(p).toHaveLength(n);
      expect(p.at(-1)).toBe('affutage');
      const ordre = ['fondation', 'developpement', 'specifique', 'affutage'];
      for (let i = 1; i < n; i++)
        expect(ordre.indexOf(p[i]!)).toBeGreaterThanOrEqual(ordre.indexOf(p[i - 1]!));
    }
    expect(phases(16).filter((x) => x === 'affutage')).toHaveLength(2);
  });
});

describe('placement', () => {
  it('éloigne la séance clé de la sortie longue quand les jours le permettent', () => {
    const e = placer(base);
    const cle = e.find((x) => x.role === 'cle1')!;
    expect(distanceCirculaire(cle.jour, 6)).toBeGreaterThanOrEqual(2);
    expect(new Set(e.map((x) => x.jour)).size).toBe(e.length);
  });
});

describe('génération : propriétés sur toutes les combinaisons', () => {
  it('respecte les règles du moteur', () => {
    let nb = 0;
    for (const r of configurations()) {
      nb++;
      const plan = genererPlan(r, meta);
      const objectif = objectifParId(r.objectif);
      expect(plan.semaines).toHaveLength(objectif.semaines[r.niveau]);
      expect(plan.exemple).toBe(true);
      let max = 0;
      for (const s of plan.semaines) {
        expect(s.seances).toHaveLength(r.seancesParSemaine);
        expect(s.allegee).toBe(s.phase !== 'affutage' && (s.index + 1) % 4 === 0);
        const total = chargeSemaine(s);
        if (max > 0) expect(total).toBeLessThanOrEqual(max * 1.1 + 0.001);
        max = Math.max(max, total);
        const longue = s.seances.find((x) => x.role === 'longue')!;
        expect(longue.dureeMin).toBeLessThanOrEqual(objectif.longueMax[r.niveau]);
        for (const x of s.seances) {
          expect(lundiDe(x.date)).toBe(s.debut);
          expect(r.joursDisponibles).toContain(jourSemaine(x.date));
          expect(x.pourquoi.length).toBeGreaterThanOrEqual(2);
          expect(x.dureeMin).toBeGreaterThan(0);
          if (x.minuteur) expect(erreursDefinition(x.minuteur)).toEqual([]);
        }
        const qualites = s.seances.filter((x) => x.minuteur);
        if (r.niveau === 'debuter' || (r.niveau === 'progresser' && r.seancesParSemaine < 5))
          expect(qualites.length).toBeLessThanOrEqual(1);
        expect(qualites.length).toBeLessThanOrEqual(2);
        // Séance clé pas la veille ni le lendemain de la sortie longue quand c'est possible.
        const cle = s.seances.find((x) => x.role === 'cle1');
        const possible = r.joursDisponibles.some(
          (j) => distanceCirculaire(j, r.jourSortieLongue) >= 2,
        );
        // Deux séances de qualité ne se suivent pas quand c'est possible.
        const cle2 = s.seances.find((x) => x.role === 'cle2' && x.minuteur);
        if (cle && cle2 && r.joursDisponibles.length >= 5)
          expect(
            distanceCirculaire(jourSemaine(cle.date), jourSemaine(cle2.date)),
          ).toBeGreaterThanOrEqual(2);
        if (cle && possible)
          expect(
            distanceCirculaire(jourSemaine(cle.date), jourSemaine(longue.date)),
          ).toBeGreaterThanOrEqual(2);
      }
    }
    expect(nb).toBeGreaterThan(300);
  });

  it('sans intensité pendant deux semaines en reprise', () => {
    const plan = genererPlan({ ...base, reprise: true }, meta);
    for (const s of plan.semaines.slice(0, 2))
      expect(s.seances.some((x) => x.minuteur)).toBe(false);
    expect(plan.semaines[2]!.seances.some((x) => x.minuteur)).toBe(true);
  });

  it('donne des repères d’allure si un temps récent est connu, jamais en trail', () => {
    const avec = genererPlan({ ...base, tempsRecent: { distanceM: 5000, secondes: 1500 } }, meta);
    expect(toutes(avec).some((x) => x.intensite.includes('Repère'))).toBe(true);
    const trail = genererPlan(
      {
        ...base,
        discipline: 'trail',
        objectif: 'trail-court',
        tempsRecent: { distanceM: 10000, secondes: 3000 },
      },
      meta,
    );
    expect(toutes(trail).some((x) => x.intensite.includes('Repère'))).toBe(false);
  });
});

describe('adaptation', () => {
  const plan = genererPlan(base, meta);
  const semaine2 = plan.semaines[1]!;
  const jeudi = ajouterJours(semaine2.debut, 3);

  it('une séance clé manquée gèle la progression, sans rattrapage', () => {
    const cle = semaine2.seances.find((x) => x.role === 'cle1')!;
    const adapte = marquer(plan, cle.id, 'manquee', jeudi);
    expect(adapte.ajustements.length).toBeGreaterThan(0);
    const avant = plan.semaines[2]!.seances.find((x) => x.role === 'cle1')!;
    const apres = adapte.semaines[2]!.seances.find((x) => x.role === 'cle1')!;
    expect(apres.minuteur!.repetitions).toBeLessThanOrEqual(avant.minuteur!.repetitions);
    expect(apres.pourquoi.some((p) => p.startsWith('Ajusté'))).toBe(true);
    expect(chargeSemaine(adapte.semaines[2]!)).toBeLessThanOrEqual(
      chargeSemaine(plan.semaines[2]!),
    );
    // Recalculer encore ne change rien.
    expect(recalculer(adapte, jeudi)).toEqual(adapte);
    // Les semaines passées ne bougent pas.
    expect(adapte.semaines[0]).toEqual(plan.semaines[0]);
  });

  it('la moitié des séances manquées allège la semaine suivante', () => {
    let p = plan;
    const fin = ajouterJours(semaine2.debut, 6);
    for (const x of semaine2.seances.slice(0, 2)) p = marquer(p, x.id, 'manquee', fin);
    expect(p.semaines[2]!.allegee).toBe(true);
    expect(p.semaines[2]!.seances[0]!.pourquoi.join(' ')).toContain('repartir en douceur');
  });

  it('une séance faite ne change pas le plan à venir', () => {
    const x = semaine2.seances[0]!;
    const p = marquer(plan, x.id, 'faite', jeudi);
    expect(p.semaines.slice(2)).toEqual(plan.semaines.slice(2));
    expect(p.ajustements).toEqual([]);
  });

  it('reporte une séance sur un jour libre de la même semaine', () => {
    const lundi = semaine2.debut;
    const x = semaine2.seances.find((y) => y.role === 'cle1')!;
    const libres = joursDeReport(plan, x.id, lundi);
    expect(libres.length).toBeGreaterThan(0);
    const cible = libres.at(-1)!;
    const res = reporter(plan, x.id, cible, lundi);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    const deplacee = res.plan.semaines[1]!.seances.find((y) => y.id === x.id)!;
    expect(deplacee.date).toBe(cible);
    expect(deplacee.etat).toBe('reportee');
    expect(deplacee.pourquoi.join(' ')).toContain('Reportée');
  });

  it('refuse un report dans le passé, sur un jour pris ou hors de la semaine', () => {
    const x = semaine2.seances[1]!;
    const prise = semaine2.seances[0]!.date;
    expect(reporter(plan, x.id, prise, semaine2.debut).ok).toBe(false);
    expect(reporter(plan, x.id, ajouterJours(semaine2.debut, 9), semaine2.debut).ok).toBe(false);
    expect(reporter(plan, x.id, semaine2.debut, jeudi).ok).toBe(false);
  });

  it('un nouvel objectif démarre un nouveau plan et garde l’historique', () => {
    const fait = marquer(plan, semaine2.seances[0]!.id, 'faite', jeudi);
    const res = modifierReponses(fait, { ...base, objectif: 'semi' }, jeudi, { id: 'nouveau' });
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.plan.reponses.debut).toBe(ajouterJours(semaine2.debut, 7));
    expect(res.plan.semaines).toHaveLength(12);
    expect(res.plan.historique.some((x) => x.etat === 'faite')).toBe(true);
    expect(res.plan.journal.at(-1)!.texte).toContain('Semi-marathon');
  });

  it('de nouveaux jours recalculent seulement les semaines à venir', () => {
    const res = modifierReponses(
      plan,
      { ...base, joursDisponibles: [0, 2, 4, 5], jourSortieLongue: 5 },
      jeudi,
      { id: 'x' },
    );
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.plan.semaines[1]).toEqual(plan.semaines[1]);
    expect(jourSemaine(res.plan.semaines[2]!.seances.find((x) => x.role === 'longue')!.date)).toBe(
      5,
    );
  });
});

describe('export .ics', () => {
  const plan = genererPlan(base, meta);
  const ics = planVersIcs(plan, new Date(Date.UTC(2027, 0, 1, 12, 0, 0)));

  it('produit un calendrier valide', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(toutes(plan).length);
    expect(ics).toContain('DTSTAMP:20270101T120000Z');
    expect(ics).toContain(`DTSTART;VALUE=DATE:${toutes(plan)[0]!.date.replace(/-/g, '')}`);
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
  });

  it('échappe et plie le texte', () => {
    expect(echapperTexte('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const plie = plierLigne(`DESCRIPTION:${'é'.repeat(100)}`);
    expect(plie.length).toBeGreaterThan(1);
    expect(plie.slice(1).every((l) => l.startsWith(' '))).toBe(true);
    expect(plie.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(
      `DESCRIPTION:${'é'.repeat(100)}`,
    );
  });
});
