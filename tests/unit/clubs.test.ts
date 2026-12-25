import { describe, expect, it } from 'vitest';
import {
  adresseDeClub,
  adressesReservees,
  debutSortie,
  departEnClair,
  encadre,
  estAccesClub,
  estJetonInvitation,
  etatInvitation,
  peutChangerRole,
  peutPublier,
  peutRetirerMembre,
  peutSupprimerPublication,
  presentationCourte,
  rangDans,
  regulariteClub,
  repereDuJour,
  validerHeure,
  validerInvitation,
  validerPublication,
} from '@/lib/domain/clubs';
import { estSlug } from '@/lib/domain/campagnes';
import type { SortieClassement } from '@/lib/domain/social';
import { nouveauJeton } from '@/lib/serveur/sessions';

describe('adresse d’un club', () => {
  it('se tire du nom, sans accent ni ponctuation', () => {
    expect(adresseDeClub('Les Foulées de l’Île', new Set())).toBe('les-foulees-de-l-ile');
  });

  it('prend un numéro quand elle est prise, ou réservée par une page du site', () => {
    expect(adresseDeClub('Club du parc', new Set(['club-du-parc']))).toBe('club-du-parc-2');
    expect(adresseDeClub('Club du parc', new Set(['club-du-parc', 'club-du-parc-2']))).toBe('club-du-parc-3');
    expect(adressesReservees).toContain('invitation');
    expect(adresseDeClub('Invitation', new Set())).toBe('invitation-2');
  });

  it('reste une adresse valable pour un nom très long, court, ou d’un autre alphabet', () => {
    const long = adresseDeClub('a'.repeat(80), new Set([adresseDeClub('a'.repeat(80), new Set())]));
    expect(estSlug(long)).toBe(true);
    expect(long.endsWith('-2')).toBe(true);
    for (const nom of ['نادي الجري', '東京ランナーズ', 'A !']) {
      expect(estSlug(adresseDeClub(nom, new Set()))).toBe(true);
    }
    expect(adresseDeClub('نادي الجري', new Set())).toBe('club');
    expect(adresseDeClub('نادي الجري', new Set(['club']))).toBe('club-2');
  });
});

describe('rangs dans un club', () => {
  const club = { createurId: 'ana' };
  const rang = (usagerId: string, role: 'admin' | 'animateur' | 'membre') => rangDans(club, { usagerId, role });

  it('le créateur passe avant un administrateur, un animateur, puis un membre', () => {
    expect([rang('ana', 'admin'), rang('bo', 'admin'), rang('bo', 'animateur'), rang('bo', 'membre')]).toEqual([
      3, 2, 1, 0,
    ]);
    expect(rangDans(club, null)).toBe(-1);
    expect([3, 2, 1, 0, -1].map(encadre)).toEqual([true, true, true, false, false]);
  });

  it('on ne change que le rôle d’un rang inférieur, et jamais pour un rang égal au sien', () => {
    // Le créateur nomme un administrateur ; un administrateur, non.
    expect(peutChangerRole(3, 0, 'admin')).toBe(true);
    expect(peutChangerRole(2, 0, 'admin')).toBe(false);
    expect(peutChangerRole(2, 0, 'animateur')).toBe(true);
    expect(peutChangerRole(2, 1, 'membre')).toBe(true);
    // Un administrateur ne touche ni un autre administrateur, ni le créateur.
    expect(peutChangerRole(2, 2, 'membre')).toBe(false);
    expect(peutChangerRole(2, 3, 'membre')).toBe(false);
    // Un animateur ne nomme personne ; une personne hors du club n'a pas de rôle.
    expect(peutChangerRole(1, 0, 'animateur')).toBe(false);
    expect(peutChangerRole(3, -1, 'membre')).toBe(false);
  });

  it('retirer un membre demande d’administrer le club et un rang supérieur au sien', () => {
    expect(peutRetirerMembre(3, 2)).toBe(true);
    expect(peutRetirerMembre(2, 1)).toBe(true);
    expect(peutRetirerMembre(2, 2)).toBe(false);
    expect(peutRetirerMembre(2, 3)).toBe(false);
    expect(peutRetirerMembre(1, 0)).toBe(false);
    expect(peutRetirerMembre(3, -1)).toBe(false);
  });

  it('publier suit le réglage du club ; l’encadrement publie toujours', () => {
    expect([1, 2, 3].every((r) => peutPublier(r, 'equipe'))).toBe(true);
    expect(peutPublier(0, 'equipe')).toBe(false);
    expect(peutPublier(0, 'membres')).toBe(true);
    expect(peutPublier(-1, 'membres')).toBe(false);
  });

  it('une publication se supprime par son auteur, ou par l’encadrement d’un rang supérieur', () => {
    expect(peutSupprimerPublication({ moi: 0, auteur: 0, estAuteur: true })).toBe(true);
    expect(peutSupprimerPublication({ moi: 0, auteur: 0, estAuteur: false })).toBe(false);
    expect(peutSupprimerPublication({ moi: 1, auteur: 0, estAuteur: false })).toBe(true);
    expect(peutSupprimerPublication({ moi: 1, auteur: 2, estAuteur: false })).toBe(false);
    expect(peutSupprimerPublication({ moi: 1, auteur: 1, estAuteur: false })).toBe(false);
    // Hors du club, même son auteur n'agit plus ici.
    expect(peutSupprimerPublication({ moi: -1, auteur: 0, estAuteur: true })).toBe(false);
  });
});

describe('réglages et saisies', () => {
  it('l’accès est public, réservé aux membres du site ou privé, rien d’autre', () => {
    expect(['public', 'membres', 'prive'].every(estAccesClub)).toBe(true);
    expect(['', 'Public', 'secret', 'toString'].some(estAccesClub)).toBe(false);
  });

  it('une invitation dure 1, 7 ou 30 jours, pour 1 à 100 personnes', () => {
    expect(validerInvitation('7', '10')).toEqual({ ok: true, valeur: { jours: 7, places: 10 } });
    expect(validerInvitation('30', '1')).toEqual({ ok: true, valeur: { jours: 30, places: 1 } });
    for (const [jours, places] of [
      ['0', '10'],
      ['8', '10'],
      ['31', '10'],
      ['7', '0'],
      ['7', '101'],
      ['7', '1.5'],
      ['7', ''],
      ['', '10'],
      ['7', '1e1'],
    ] as const) {
      expect(validerInvitation(jours, places).ok).toBe(false);
    }
  });

  it('une invitation s’arrête à son échéance, ou quand ses places sont prises', () => {
    const invitation = { expireLe: '2026-12-31T12:00:00.000Z', places: 2, utilisees: 1 };
    expect(etatInvitation(invitation, new Date('2026-12-31T11:59:59.999Z'))).toBe('valable');
    expect(etatInvitation(invitation, new Date('2026-12-31T12:00:00.000Z'))).toBe('expiree');
    expect(etatInvitation({ ...invitation, utilisees: 2 }, new Date('2026-12-30T12:00:00.000Z'))).toBe('complete');
  });

  it('une publication garde ses lignes, sans espace autour, en 1 000 caractères au plus', () => {
    expect(validerPublication('  Rendez-vous dimanche.\nDépart à 9 h.  ')).toEqual({
      ok: true,
      valeur: 'Rendez-vous dimanche.\nDépart à 9 h.',
    });
    expect(validerPublication('a'.repeat(1000)).ok).toBe(true);
    expect(validerPublication('a'.repeat(1001)).ok).toBe(false);
    expect(validerPublication(' \n ').ok).toBe(false);
  });

  it('une heure s’écrit HH:MM ; vide, elle est absente', () => {
    expect(validerHeure('09:05')).toEqual({ ok: true, valeur: '09:05' });
    expect(validerHeure('23:59')).toEqual({ ok: true, valeur: '23:59' });
    expect(validerHeure('')).toEqual({ ok: true, valeur: null });
    for (const heure of ['9:05', '24:00', '12:60', '12h30', '12:30:00']) expect(validerHeure(heure).ok).toBe(false);
  });
});

describe('début d’une sortie de club', () => {
  it('suit l’heure de son fuseau, l’hiver comme l’été', () => {
    const debut = (debutLe: string, heure: string | null, fuseau: string) => debutSortie({ debutLe, heure, fuseau });
    expect(debut('2027-01-10', '09:00', 'America/Montreal')).toBe('2027-01-10T14:00:00.000Z');
    expect(debut('2027-07-10', '09:00', 'America/Montreal')).toBe('2027-07-10T13:00:00.000Z');
    expect(debut('2027-07-10', '00:15', 'Asia/Tokyo')).toBe('2027-07-09T15:15:00.000Z');
    expect(debut('2027-07-10', '23:45', 'Pacific/Honolulu')).toBe('2027-07-11T09:45:00.000Z');
  });

  it('au changement d’heure : l’heure sautée devient la suivante, l’heure répétée est la première', () => {
    // 14 mars 2027 à Montréal : 2 h devient 3 h. 7 novembre 2027 : 2 h redevient 1 h.
    expect(debutSortie({ debutLe: '2027-03-14', heure: '02:30', fuseau: 'America/Montreal' })).toBe(
      '2027-03-14T07:30:00.000Z',
    );
    expect(debutSortie({ debutLe: '2027-03-14', heure: '03:30', fuseau: 'America/Montreal' })).toBe(
      '2027-03-14T07:30:00.000Z',
    );
    expect(debutSortie({ debutLe: '2027-11-07', heure: '01:30', fuseau: 'America/Montreal' })).toBe(
      '2027-11-07T05:30:00.000Z',
    );
    expect(debutSortie({ debutLe: '2027-11-07', heure: '02:30', fuseau: 'America/Montreal' })).toBe(
      '2027-11-07T07:30:00.000Z',
    );
  });

  it('sans heure, la sortie commence avec sa journée', () => {
    expect(debutSortie({ debutLe: '2027-01-10', heure: null, fuseau: 'America/Montreal' })).toBe(
      '2027-01-10T05:00:00.000Z',
    );
  });
});

describe('ce que la page d’un club écrit', () => {
  it('le départ se lit en toutes lettres, à l’heure écrite par le club ; sans heure, le jour seul', () => {
    const sortie = { debutLe: '2027-01-01', heure: '09:00' };
    expect(departEnClair(sortie, 'fr')).toBe('vendredi 1er janvier 2027 à 09\u00a0h\u00a000');
    // En anglais, l'espace avant « a.m. » est celui du serveur.
    expect(departEnClair(sortie, 'en').replace(/\s/g, ' ')).toBe('Friday, January 1, 2027 at 9:00 a.m.');
    expect(departEnClair({ ...sortie, heure: null }, 'fr')).toBe('vendredi 1er janvier 2027');
    expect(departEnClair({ ...sortie, heure: null }, 'en')).toBe('Friday, January 1, 2027');
    // Tard le soir ou à minuit, le jour reste celui du club.
    expect(departEnClair({ debutLe: '2026-12-31', heure: '23:45' }, 'fr')).toBe(
      'jeudi 31 décembre 2026 à 23\u00a0h\u00a045',
    );
    expect(departEnClair({ debutLe: '2027-03-14', heure: '00:00' }, 'fr')).toBe(
      'dimanche 14 mars 2027 à 00\u00a0h\u00a000',
    );
  });

  it('le repère d’une sortie donne son jour en trois morceaux', () => {
    expect(repereDuJour('2026-12-27', 'fr')).toEqual({ semaine: 'dim.', jour: '27', mois: 'déc.' });
    expect(repereDuJour('2026-12-27', 'en')).toEqual({ semaine: 'Sun', jour: '27', mois: 'Dec' });
  });

  it('une longue présentation s’arrête entre deux mots dans le catalogue ; une courte reste entière', () => {
    const juste = 'a'.repeat(160);
    expect(presentationCourte(juste)).toBe(juste);
    expect(presentationCourte('')).toBe('');
    const phrase = `${'mot '.repeat(39)}finale longue`;
    expect(phrase.length).toBeGreaterThan(160);
    expect(presentationCourte(phrase)).toBe(`${'mot '.repeat(39).trimEnd()}…`);
    // Un mot plus long que la carte se coupe ; un émoji, jamais en deux.
    expect(presentationCourte('a'.repeat(161))).toBe(`${'a'.repeat(160)}…`);
    expect(presentationCourte('🏃'.repeat(161))).toBe(`${'🏃'.repeat(160)}…`);
  });

  it('un jeton d’invitation a la forme de ceux que le serveur tire, et aucune autre', () => {
    expect(estJetonInvitation(nouveauJeton())).toBe(true);
    for (const faux of ['', 'a'.repeat(42), 'a'.repeat(44), `${'a'.repeat(42)}/`, `${'a'.repeat(43)}\n`]) {
      expect(estJetonInvitation(faux), JSON.stringify(faux)).toBe(false);
    }
  });
});

describe('régularité d’un club', () => {
  const sortie = (
    auteurId: string,
    date: string,
    distanceM = 5_000,
    plus: Partial<SortieClassement> = {},
  ): SortieClassement => ({
    id: `${auteurId}-${date}-${distanceM}`,
    auteurId,
    date,
    distanceM,
    dureeS: 1800,
    origine: 'saisie',
    creeLe: `${date}T12:00:00.000Z`,
    sport: 'course',
    partage: 'membres',
    masquee: false,
    ...plus,
  });
  // Quatre semaines de sept jours qui finissent le 24 décembre 2026 : du 27 novembre au 24 décembre.
  const fin = '2026-12-24';

  it('compte les semaines courues, pas les kilomètres : une course par semaine suffit', () => {
    const rangs = regulariteClub(
      ['ana', 'bo'],
      [
        // Bo : 200 km, tous la même semaine. Ana : 4 fois 3 km, une par semaine.
        ...['2026-12-20', '2026-12-21', '2026-12-22', '2026-12-23'].map((jour) => sortie('bo', jour, 50_000)),
        ...['2026-11-27', '2026-12-04', '2026-12-11', '2026-12-24'].map((jour) => sortie('ana', jour, 3_000)),
      ],
      fin,
    );
    expect(rangs).toEqual([
      { usagerId: 'ana', semaines: 4, sorties: 4 },
      { usagerId: 'bo', semaines: 1, sorties: 4 },
    ]);
  });

  it('ne lit que les courses partagées des membres, chacune une fois, dans les 28 jours', () => {
    const rangs = regulariteClub(
      ['ana'],
      [
        sortie('ana', '2026-11-26'),
        sortie('ana', '2026-12-25'),
        sortie('ana', '2026-12-24', 5_000, { partage: 'prive' }),
        sortie('ana', '2026-12-24', 5_000, { masquee: true }),
        sortie('ana', '2026-12-24', 5_000, { sport: 'marche' }),
        sortie('autre', '2026-12-24'),
      ],
      fin,
    );
    expect(rangs).toEqual([]);
  });

  it('à égalité de semaines, personne ne passe devant pour en avoir fait plus', () => {
    const rangs = regulariteClub(
      ['bo', 'ana'],
      [sortie('bo', '2026-12-24'), sortie('bo', '2026-12-23', 6_000), sortie('ana', '2026-12-24')],
      fin,
    );
    expect(rangs.map((r) => [r.semaines, r.usagerId])).toEqual([
      [1, 'ana'],
      [1, 'bo'],
    ]);
  });
});
