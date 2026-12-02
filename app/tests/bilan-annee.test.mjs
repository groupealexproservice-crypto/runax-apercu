// Bilan de l'année : chiffres tirés uniquement des sorties enregistrées, rien d'estimé.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { bilanAnnee, anneesDisponibles, anneeTerminee } from '../shared/bilan-annee.mjs';

// Heure locale de départ : le « moment préféré » se lit dans le fuseau de l'appareil.
const sortie = (jour, { h = 7, km = 8, min = 45, sport = 'course', effort = null, ...extra } = {}) => {
  const [a, m, j] = jour.split('-').map(Number);
  return {
    id: `${jour}-${h}-${sport}`, titre: `Sortie du ${jour}`, jour, sport, complet: true,
    debut: new Date(a, m - 1, j, h, 0).getTime(), distanceM: km == null ? null : km * 1000, dureeMs: min * 60000, effort, ...extra,
  };
};

test('bilan de l’année : totaux, mois, régularité, habitudes', () => {
  const acts = [
    sortie('2026-01-05', { km: 10, effort: 5 }), // lundi
    sortie('2026-01-12', { km: 12 }), // lundi, semaine suivante
    sortie('2026-01-19', { km: 21.1, min: 110, effort: 8, efforts: { 5000: 1500000, 10000: 3100000 } }), // lundi
    sortie('2026-03-04', { h: 19, km: 6 }), // mercredi soir
    sortie('2026-03-05', { h: 12, km: null, min: 60, sport: 'renforcement' }), // sans distance
    sortie('2026-06-13', { km: 30, min: 200 }), // samedi
    sortie('2026-06-14', { km: 99, aVerifier: true }), // doublon possible : ignoré
    sortie('2025-12-31', { km: 15 }), // autre année
  ];
  const b = bilanAnnee(acts, 2026);
  assert.equal(b.annee, 2026);
  assert.equal(b.nb, 6, 'la sortie « à vérifier » et celle de 2025 ne comptent pas');
  assert.equal(b.distanceM, 79100);
  assert.equal(b.distanceCourseM, 79100);
  assert.equal(b.dureeMs, (45 * 3 + 110 + 60 + 200) * 60000);
  assert.equal(b.joursActifs, 6);
  assert.equal(b.semainesActives, 5);
  assert.equal(b.serieSemaines, 3, 'trois lundis de janvier d’affilée');
  assert.equal(b.parMois.length, 12);
  assert.equal(b.parMois[0].nb, 3);
  assert.equal(b.parMois[2].distanceM, 6000, 'une sortie sans distance n’ajoute rien');
  assert.equal(b.meilleurMois.nom, 'janvier');
  assert.equal(b.moisLePlusActif.nom, 'janvier');
  assert.equal(b.jourPrefere.nom, 'lundi');
  assert.equal(b.jourPrefere.nb, 3);
  assert.deepEqual(b.jourPrefere.noms, ['lundi']);
  assert.equal(b.momentPrefere.nom, 'matin');
  assert.equal(b.momentPrefere.nb, 4);
  assert.deepEqual(b.parSport.map((s) => [s.sport, s.nb]), [['course', 5], ['renforcement', 1]]);
  assert.equal(b.plusLongue.distanceM, 30000);
  assert.equal(b.plusDuree.dureeMs, 200 * 60000);
  assert.equal(b.premiere.jour, '2026-01-05');
  assert.equal(b.meilleursEfforts.find((e) => e.distanceM === 5000)?.dureeMs, 1500000);
  assert.equal(b.effortMoyen, 6.5, 'moyenne des seules sorties notées');
  assert.equal(b.effortsNotes, 2);
});

test('bilan de l’année : rien d’inventé quand il manque des données', () => {
  assert.equal(bilanAnnee([], 2026), null);
  assert.equal(bilanAnnee([sortie('2026-02-01', { aVerifier: true })], 2026), null);
  const b = bilanAnnee([sortie('2026-02-01', { km: null, sport: 'renforcement' })], 2026);
  assert.equal(b.distanceM, null, 'aucune distance mesurée : pas de total');
  assert.equal(b.distanceCourseM, null);
  assert.equal(b.meilleurMois, null);
  assert.equal(b.effortMoyen, null);
  assert.equal(b.meilleursEfforts.length, 0);
});

test('bilan de l’année : égalités gardées, sans préférence inventée', () => {
  const b = bilanAnnee([sortie('2026-02-02', { h: 7 }), sortie('2026-02-04', { h: 19 }), sortie('2026-02-06', { h: 12 })], 2026);
  assert.deepEqual(b.jourPrefere.noms, ['lundi', 'mercredi', 'vendredi']);
  assert.deepEqual(b.momentPrefere.noms, ['matin', 'midi', 'soir']);
  assert.equal(b.jourPrefere.nb, 1);
});

test('années disponibles et année en cours', () => {
  const acts = [sortie('2024-05-01'), sortie('2026-01-02'), sortie('2026-04-02'), sortie('2025-07-08', { aVerifier: true })];
  assert.deepEqual(anneesDisponibles(acts), [2026, 2024]);
  assert.equal(anneeTerminee(2026, '2026-12-02'), false);
  assert.equal(anneeTerminee(2025, '2026-01-03'), true);
});
