import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lireFichierDonnees } from '@/lib/serveur/migration/transfert';
import { completerDonnees, type Donnees } from '@/lib/serveur/modele';
import { suiteProtectionDonnees } from '../partages/protection-donnees';
import { stockageJsonDeTest } from '../partages/stockages';

suiteProtectionDonnees(stockageJsonDeTest);

describe('fichier écrit avant la migration 0019', () => {
  const ancien = () => ({
    version: 1,
    usagers: [],
    sessions: [],
    sorties: [],
    blocages: [],
    signalements: [],
    clubs: [{ id: 'club-1' }],
    signalementsSocial: [
      {
        id: 'g1',
        signaleParId: 'membre',
        cibleType: 'club',
        cibleId: 'club-1',
        motif: 'spam',
        precision: '',
        creeLe: '2026-12-20T10:00:00.000Z',
        statut: 'ouvert',
      },
      {
        id: 'g2',
        signaleParId: null,
        cibleType: 'evenement',
        cibleId: 'disparu',
        motif: 'spam',
        precision: 'Précision.',
        creeLe: '2026-12-21T10:00:00.000Z',
        statut: 'classe',
      },
    ],
  });
  const attendus = [
    { id: 'g1', cibleType: 'club', sortieId: null, statut: 'ouvert', cibleSupprimee: false, fermeLe: null },
    {
      id: 'g2',
      cibleType: 'evenement',
      sortieId: null,
      statut: 'classe',
      cibleSupprimee: true,
      fermeLe: '2026-12-21T10:00:00.000Z',
    },
  ];

  /** Une personne qui a donné l'accord « recuperation », une qui l'a retiré, une qui ne l'a jamais donné. */
  const avecSante = () => {
    const instant = '2026-12-12T15:00:00.000Z';
    const personnes = ['avec', 'retire', 'sans'];
    const accord = (usagerId: string, retireLe: string | null) => ({
      id: `k-${usagerId}`,
      usagerId,
      type: 'recuperation',
      version: '2026-12-23',
      langue: 'fr',
      accordeLe: instant,
      retireLe,
    });
    const alerte = (athleteId: string, code: string) => ({
      id: `${athleteId}-${code}`,
      athleteId,
      code,
      statut: 'validee_envoyee',
      fenetreFin: '2026-12-12',
      detail: `Détail ${code}.`,
      detecteeLe: instant,
      decideeLe: instant,
    });
    // Tel qu'un fichier d'avant la 0019 gardait un message : sans dire s'il était automatique.
    const message = (athleteId: string, nom: string, texte: string, auteurId = 'coach') => ({
      id: `${athleteId}-${nom}`,
      athleteId,
      coachId: 'coach',
      auteurId,
      texte,
      creeLe: instant,
    });
    const suite = 'Le coach confirme l’alerte. Le programme n’est pas modifié.';
    return {
      ...ancien(),
      consentements: [accord('avec', null), accord('retire', '2026-12-14T15:00:00.000Z')],
      bilansRecuperation: personnes.map((athleteId) => ({ athleteId, dateBilan: '2026-12-12', fatigue: 3 })),
      alertesSuivi: personnes.flatMap((id) => [alerte(id, 'mots-cles'), alerte(id, 'charge-hausse')]),
      messagesCoach: personnes.flatMap((id) => [
        message(id, 'sante', `Détail mots-cles. ${suite}`),
        message(id, 'charge', `Détail charge-hausse. ${suite}`),
        message(id, 'coach', 'Bravo pour la semaine.'),
        // Le même texte, écrit par l'athlète : ce n'est pas un message automatique.
        message(id, 'athlete', `Détail mots-cles. ${suite}`, id),
      ]),
      clubMembres: [{ clubId: 'club-1', usagerId: 'avec', role: 'membre', rejointLe: instant }],
      challenges: [
        { id: 'reserve', clubId: 'club-1' },
        { id: 'libre', clubId: null },
      ],
      challengeParticipants: [
        { challengeId: 'reserve', usagerId: 'avec', rejointLe: instant },
        { challengeId: 'reserve', usagerId: 'sans', rejointLe: instant },
        { challengeId: 'libre', usagerId: 'sans', rejointLe: instant },
      ],
    };
  };

  function verifierSante(d: Donnees): void {
    expect(d.bilansRecuperation?.map((b) => b.athleteId)).toEqual(['avec']);
    expect(d.alertesSuivi?.map((a) => a.id)).toEqual([
      'avec-mots-cles',
      'avec-charge-hausse',
      'retire-charge-hausse',
      'sans-charge-hausse',
    ]);
    const ecrits = (id: string) => [
      [`${id}-charge`, 'charge-hausse'],
      [`${id}-coach`, null],
      [`${id}-athlete`, null],
    ];
    expect(d.messagesCoach?.map((m) => [m.id, m.alerteCode])).toEqual([
      ['avec-sante', 'mots-cles'],
      ...ecrits('avec'),
      ...ecrits('retire'),
      ...ecrits('sans'),
    ]);
    expect(d.challengeParticipants?.map((p) => `${p.challengeId} ${p.usagerId}`)).toEqual([
      'reserve avec',
      'libre sans',
    ]);
  }

  it('l’application marque ses messages automatiques et retire ce que la migration 0020 retire de la base', () => {
    const donnees = completerDonnees(avecSante() as unknown as Donnees);
    verifierSante(donnees);
    verifierSante(completerDonnees(donnees));
  });

  it('l’application range ses signalements sociaux avec les autres, une seule fois', () => {
    const donnees = completerDonnees(ancien() as unknown as Donnees);
    expect(donnees.signalements).toMatchObject(attendus);
    expect('signalementsSocial' in donnees).toBe(false);
    expect(completerDonnees(donnees).signalements).toHaveLength(2);
  });

  it('l’outil de migration lit le même fichier de la même façon', async () => {
    const dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-0019-'));
    try {
      await writeFile(path.join(dossier, 'donnees.json'), JSON.stringify(avecSante()));
      const lu = (await lireFichierDonnees(dossier)) as Donnees;
      expect(lu.signalements).toMatchObject(attendus);
      expect('signalementsSocial' in lu).toBe(false);
      verifierSante(lu);
    } finally {
      await rm(dossier, { recursive: true, force: true });
    }
  });
});
