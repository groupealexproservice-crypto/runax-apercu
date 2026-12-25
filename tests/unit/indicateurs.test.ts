/**
 * Indicateurs de l'équipe : ce que chacun compte, sur qui, et à partir de quand. Une part sans personne à compter n'est
 * pas un zéro, et un pourcentage attend assez de monde pour vouloir dire quelque chose.
 */
import { describe, expect, it } from 'vitest';
import {
  activation,
  cohortes,
  DEFINITIONS,
  partDeMessages,
  partDePersonnes,
  premierMoisSuivi,
  type Inscrit,
  type JourActif,
} from '@/lib/domain/indicateurs';

const inscrit = (id: string, jour: string): Inscrit => ({ id, jour, confirme: true });
const jour = (auteurId: string, date: string, courseM = 5000): JourActif => ({ auteurId, date, courseM });

describe('activation', () => {
  it('une course d’au moins 1 km dans les sept premiers jours, celui de l’inscription compris', () => {
    const inscrits = ['jour-un', 'jour-sept', 'jour-huit', 'court', 'marche', 'avant', 'rien'].map((id) =>
      inscrit(id, '2026-12-01'),
    );
    const jours = [
      jour('jour-un', '2026-12-01', 1000),
      jour('jour-sept', '2026-12-07'),
      jour('jour-huit', '2026-12-08'),
      jour('court', '2026-12-02', 999),
      jour('marche', '2026-12-02', 0),
      jour('avant', '2026-11-30'),
      jour('autre-compte', '2026-12-02'),
    ];
    expect(activation(inscrits, jours, '2026-12-25')).toEqual({ nombre: 2, sur: 7 });
  });

  it('un compte dont la semaine n’est pas finie attend, même s’il a déjà couru', () => {
    const inscrits = [inscrit('finie', '2026-12-18'), inscrit('en-cours', '2026-12-19')];
    const jours = [jour('finie', '2026-12-18'), jour('en-cours', '2026-12-19')];
    expect(activation(inscrits, jours, '2026-12-25')).toEqual({ nombre: 1, sur: 1 });
    expect(activation([inscrit('en-cours', '2026-12-19')], jours, '2026-12-25')).toEqual({ nombre: 0, sur: 0 });
  });
});

describe('retour, mois d’inscription par mois', () => {
  it('compte une activité, quelle qu’elle soit, du 7e au 13e jour, puis du 28e au 34e', () => {
    const inscrits = ['un', 'deux', 'trois', 'quatre'].map((id) => inscrit(id, '2026-11-02'));
    const jours = [
      jour('un', '2026-11-08'), // sixième jour : trop tôt
      jour('deux', '2026-11-09', 0), // septième jour, à pied ou à vélo
      jour('trois', '2026-11-15'), // treizième
      jour('trois', '2026-11-30'), // vingt-huitième
      jour('quatre', '2026-11-16'), // quatorzième : entre les deux
      jour('quatre', '2026-12-06'), // trente-quatrième
      jour('un', '2026-12-07'), // trente-cinquième : trop tard
    ];
    expect(cohortes(inscrits, jours, '2026-12-25')).toEqual([
      { mois: '2026-11', comptes: 4, j7: { nombre: 2, sur: 4 }, j28: { nombre: 2, sur: 4 } },
    ]);
  });

  it('un compte n’entre dans la part qu’une fois sa fenêtre passée ; les mois les plus récents d’abord', () => {
    const inscrits = [
      inscrit('novembre', '2026-11-20'),
      inscrit('tot', '2026-12-02'),
      inscrit('tard', '2026-12-20'),
      inscrit('juste', '2026-12-11'),
    ];
    // Treizième jour de « juste » : le 24, donc passé le 25.
    expect(cohortes(inscrits, [jour('tot', '2026-12-10')], '2026-12-25')).toEqual([
      { mois: '2026-12', comptes: 3, j7: { nombre: 1, sur: 2 }, j28: { nombre: 0, sur: 0 } },
      { mois: '2026-11', comptes: 1, j7: { nombre: 0, sur: 1 }, j28: { nombre: 0, sur: 1 } },
    ]);
    expect(cohortes([], [], '2026-12-25')).toEqual([]);
  });

  it('suit les six derniers mois, celui en cours compris', () => {
    expect(premierMoisSuivi('2026-12-25')).toBe('2026-07-01');
    expect(premierMoisSuivi('2026-03-31')).toBe('2025-10-01');
  });
});

describe('ce que l’équipe lit', () => {
  const lire = (texte: string) => texte.replace(/[\u00a0\u202f]/g, ' ');

  it('rien sous cinq comptes : un nombre si petit en dirait trop sur chacun', () => {
    expect(partDePersonnes({ nombre: 0, sur: 0 })).toBe('Aucun compte à compter encore');
    expect(partDePersonnes({ nombre: 1, sur: 1 })).toBe('Moins de 5 comptes');
    expect(partDePersonnes({ nombre: 0, sur: 4 })).toBe('Moins de 5 comptes');
    expect(partDePersonnes({ nombre: 2, sur: 5 })).toBe('2 sur 5');
  });

  it('un pourcentage à partir de vingt : sous ce nombre, une seule personne le ferait bondir', () => {
    expect(partDePersonnes({ nombre: 19, sur: 19 })).toBe('19 sur 19');
    expect(lire(partDePersonnes({ nombre: 5, sur: 20 }))).toBe('25 % (5 sur 20)');
    expect(lire(partDePersonnes({ nombre: 400, sur: 1200 }))).toBe('33 % (400 sur 1 200)');
    // Presque tout le monde n'est pas tout le monde, et une personne n'est pas zéro.
    expect(lire(partDePersonnes({ nombre: 999, sur: 1000 }))).toBe('99 % (999 sur 1 000)');
    expect(lire(partDePersonnes({ nombre: 1, sur: 1000 }))).toBe('1 % (1 sur 1 000)');
    expect(lire(partDePersonnes({ nombre: 1000, sur: 1000 }))).toBe('100 % (1 000 sur 1 000)');
    expect(lire(partDePersonnes({ nombre: 0, sur: 1000 }))).toBe('0 % (0 sur 1 000)');
  });

  it('un message n’est pas une personne : il se compte dès le premier', () => {
    expect(partDeMessages({ nombre: 0, sur: 0 })).toBe('Aucun message');
    expect(partDeMessages({ nombre: 2, sur: 3 })).toBe('2 sur 3');
    expect(lire(partDeMessages({ nombre: 30, sur: 40 }))).toBe('75 % (30 sur 40)');
  });
});

describe('définitions', () => {
  it('chaque indicateur demandé en a une ; trois ne sont mesurés par rien', () => {
    expect(Object.keys(DEFINITIONS).sort()).toEqual(
      [
        'actifs',
        'activation',
        'adresses',
        'codes',
        'conversion',
        'cout',
        'doublons',
        'imports',
        'partage',
        'retour',
        'semaine',
      ].sort(),
    );
    const nonMesures = Object.values(DEFINITIONS).filter(({ mesure }) => !mesure);
    expect(nonMesures.map(({ nom }) => nom)).toEqual([
      'Visiteurs qui s’inscrivent',
      'Récaps partagés',
      'Coût par membre actif',
    ]);
    for (const { nom, texte } of Object.values(DEFINITIONS)) expect(texte, nom).toMatch(/^[A-Z].*\.$/);
  });
});
