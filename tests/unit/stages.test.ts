import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { initialiserInteret, modifierInteret } from '@/lib/domain/camps-interet';
import { CONSERVATION } from '@/lib/domain/conservation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import {
  ACCORD_INTERET,
  campDe,
  changeLEssentiel,
  champDuJour,
  finDeGarde,
  joursDuStage,
  joursIncomplets,
  manquesStage,
  mentionneUnPrix,
  phaseStage,
  TEXTES_STAGE,
  validerProgramme,
  validerStage,
  type EtatStage,
  type FicheStage,
  type JourStage,
  type SaisieStage,
} from '@/lib/domain/stages';

/** Règles des stages : la saisie, ce qui manque avant de publier, l'ouverture aux demandes. Exemples fictifs. */
const SAISIE: SaisieStage = {
  slug: '',
  titreFr: 'Stage d’essai : côtes',
  titreEn: 'Trial camp: hills',
  resumeFr: 'Trois jours fictifs.',
  resumeEn: 'Three fictional days.',
  lieuFr: 'Lieu fictif',
  lieuEn: 'Fictional place',
  descriptionFr: 'Première ligne.\nSeconde ligne.',
  descriptionEn: 'First line.\nSecond line.',
  encadrementFr: 'Encadrement fictif.',
  encadrementEn: 'Fictional coaching staff.',
  conditionsFr: 'Conditions fictives.',
  conditionsEn: 'Fictional conditions.',
  debut: '2027-05-14',
  fin: '2027-05-16',
  fuseau: 'America/Montreal',
  niveau: 'regulier',
  places: '12',
  demandesMax: '',
  contact: ' Equipe@Example.test ',
};

const valide = (champs: Partial<SaisieStage> = {}): FicheStage => {
  const validation = validerStage({ ...SAISIE, ...champs });
  if (!validation.ok) throw new Error(JSON.stringify(validation.erreurs));
  return validation.valeur;
};
const refuses = (champs: Partial<SaisieStage>) => {
  const validation = validerStage({ ...SAISIE, ...champs });
  return validation.ok ? [] : validation.erreurs.map((e) => e.champ);
};
const jour = (numero: number, champs: Partial<JourStage> = {}): JourStage => ({
  numero,
  titreFr: `Jour ${numero}`,
  titreEn: `Day ${numero}`,
  texteFr: 'Programme fictif.',
  texteEn: 'Fictional programme.',
  ...champs,
});
const PROGRAMME = [jour(1), jour(2), jour(3)];
const AVANT = new Date('2027-03-01T15:00:00.000Z');

describe('saisie d’un stage', () => {
  it('garde une fiche propre : adresse tirée du titre, nombres lus, vide gardé vide', () => {
    expect(valide()).toMatchObject({
      slug: 'stage-d-essai-cotes',
      descriptionFr: 'Première ligne.\nSeconde ligne.',
      places: 12,
      demandesMax: null,
      contact: 'equipe@example.test',
      niveau: 'regulier',
    });
    expect(valide({ places: '', contact: '', resumeEn: '' })).toMatchObject({
      places: null,
      contact: '',
      resumeEn: '',
    });
    expect(valide({ slug: 'cotes-2027', places: ' 1 0 ' })).toMatchObject({ slug: 'cotes-2027', places: 10 });
  });

  it('nomme chaque champ refusé', () => {
    expect(refuses({ titreFr: 'ab' })).toEqual(['titreFr']);
    expect(refuses({ slug: 'Adresse Invalide' })).toEqual(['slug']);
    expect(refuses({ debut: '2027-02-30' })).toEqual(['debut']);
    expect(refuses({ fin: '2027-05-13' })).toEqual(['fin']);
    expect(refuses({ fin: '2027-06-13' })).toEqual([]);
    expect(refuses({ fin: '2027-06-14' })).toEqual(['fin']);
    expect(refuses({ fuseau: '+05:00' })).toEqual(['fuseau']);
    expect(refuses({ niveau: 'elite' })).toEqual(['niveau']);
    expect(refuses({ contact: 'sans arobase' })).toEqual(['contact']);
    for (const places of ['0', '-3', '1,5', '501', 'douze']) expect(refuses({ places })).toEqual(['places']);
    expect(refuses({ demandesMax: '2001' })).toEqual(['demandesMax']);
    expect(refuses({ resumeFr: '🏃'.repeat(200) })).toEqual([]);
    expect(refuses({ resumeFr: '🏃'.repeat(201) })).toEqual(['resumeFr']);
  });

  it('refuse une somme d’argent dans un texte, sans se méprendre sur les autres nombres', () => {
    for (const texte of ['350 $', '$350', '1 250,50 $ CA', '200 euros', 'about 90 CAD.', '45€', '20 dollars'])
      expect(mentionneUnPrix(texte), texte).toBe(true);
    for (const texte of ['12 places', '3 jours', '10 km à 5 min 30', 'cadence 180', 'du 14 au 16 mai', '2 eurythmies'])
      expect(mentionneUnPrix(texte), texte).toBe(false);
    expect(refuses({ conditionsEn: 'Deposit: $50.' })).toEqual(['conditionsEn']);
  });
});

describe('programme par jour', () => {
  it('compte les jours, bornes comprises', () => {
    expect(joursDuStage(valide())).toEqual(['2027-05-14', '2027-05-15', '2027-05-16']);
    expect(joursDuStage({ debut: '2027-05-14', fin: '2027-05-14' })).toEqual(['2027-05-14']);
  });

  it('ne garde pas une journée vide, et nomme le champ refusé', () => {
    const champs: Record<string, string> = {
      [champDuJour(2, 'titreFr')]: ' Côtes ',
      [champDuJour(2, 'texteFr')]: 'Ligne 1\r\nLigne 2',
    };
    const lire = (champ: string) => champs[champ] ?? '';
    expect(validerProgramme(lire, 3)).toEqual({
      ok: true,
      valeur: [{ numero: 2, titreFr: 'Côtes', titreEn: '', texteFr: 'Ligne 1\nLigne 2', texteEn: '' }],
    });
    champs[champDuJour(3, 'titreEn')] = 'x'.repeat(81);
    champs[champDuJour(1, 'texteEn')] = 'Pay $10 on site';
    const refus = validerProgramme(lire, 3);
    expect(refus.ok ? [] : refus.erreurs.map((e) => e.champ)).toEqual(['jour-1-texteEn', 'jour-3-titreEn']);
  });

  it('une journée est complète quand ses quatre textes sont écrits', () => {
    expect(joursIncomplets(valide(), PROGRAMME)).toEqual([]);
    expect(joursIncomplets(valide(), [jour(1), jour(3, { texteEn: '' })])).toEqual([2, 3]);
  });
});

describe('ce qui manque avant de publier', () => {
  it('rien, sur une fiche entière et une date à venir', () => {
    expect(manquesStage(valide(), PROGRAMME, AVANT)).toEqual([]);
  });

  it('chaque texte dans chaque langue, les places, le contact, le programme et une date à venir', () => {
    for (const champ of TEXTES_STAGE) {
      if (champ === 'titreFr') continue;
      expect(manquesStage(valide({ [champ]: '' }), PROGRAMME, AVANT)).toEqual([champ]);
    }
    expect(manquesStage(valide({ places: '' }), PROGRAMME, AVANT)).toEqual(['places']);
    expect(manquesStage(valide({ contact: '' }), PROGRAMME, AVANT)).toEqual(['contact']);
    expect(manquesStage(valide(), PROGRAMME.slice(1), AVANT)).toEqual(['programme']);
    // Le 14 mai commence à 4 h UTC à Montréal.
    expect(manquesStage(valide(), PROGRAMME, new Date('2027-05-14T03:59:59.000Z'))).toEqual([]);
    expect(manquesStage(valide(), PROGRAMME, new Date('2027-05-14T04:00:00.000Z'))).toEqual(['dates']);
  });

  it('dit si un changement touche ce sur quoi une personne a décidé', () => {
    const avant = valide();
    expect(changeLEssentiel(avant, { ...avant, descriptionFr: 'Autre texte.', places: 20 })).toBe(false);
    for (const champs of [{ fin: '2027-05-17' }, { lieuEn: 'Elsewhere' }, { niveau: 'tous' as const }]) {
      expect(changeLEssentiel(avant, { ...avant, ...champs })).toBe(true);
    }
  });
});

describe('ouverture aux demandes', () => {
  const ETAT: EtatStage = {
    statut: 'publie',
    motifFermeture: null,
    debut: '2027-05-14',
    fin: '2027-05-16',
    fuseau: 'America/Montreal',
    demandesMax: 2,
  };
  const PENDANT = new Date('2027-05-15T15:00:00.000Z');
  const APRES = new Date('2027-05-17T04:00:00.000Z');

  it('suit le statut, les dates et le nombre de demandes', () => {
    expect(phaseStage(ETAT, 1, AVANT)).toBe('ouvert');
    expect(phaseStage(ETAT, 2, AVANT)).toBe('limite');
    expect(phaseStage({ ...ETAT, demandesMax: null }, 2000, AVANT)).toBe('ouvert');
    expect(phaseStage(ETAT, 0, PENDANT)).toBe('commence');
    expect(phaseStage(ETAT, 0, APRES)).toBe('termine');
    expect(phaseStage({ ...ETAT, statut: 'brouillon' }, 0, AVANT)).toBe('brouillon');
    expect(phaseStage({ ...ETAT, statut: 'archive' }, 0, AVANT)).toBe('archive');
    const ferme = (motifFermeture: EtatStage['motifFermeture'], maintenant: Date) =>
      phaseStage({ ...ETAT, statut: 'ferme', motifFermeture }, 0, maintenant);
    expect(ferme('closes', AVANT)).toBe('closes');
    expect(ferme('complet', AVANT)).toBe('complet');
    expect(ferme('complet', PENDANT)).toBe('commence');
    // Un stage annulé le reste, même à ses dates prévues.
    expect(ferme('annule', PENDANT)).toBe('annule');
    expect(ferme('annule', APRES)).toBe('annule');
  });

  it('l’écran et la règle de l’intérêt disent toujours la même chose', () => {
    const etats: Partial<EtatStage>[] = [
      {},
      { demandesMax: null },
      { statut: 'brouillon' },
      { statut: 'ferme', motifFermeture: 'closes' },
      { statut: 'ferme', motifFermeture: 'complet' },
      { statut: 'ferme', motifFermeture: 'annule' },
      { statut: 'archive' },
    ];
    for (const champs of etats) {
      for (const demandes of [0, 1, 2, 3]) {
        for (const maintenant of [AVANT, PENDANT, APRES]) {
          const stage = { id: 'stage-1', niveau: 'tous' as const, places: 10, ...ETAT, ...champs };
          const permis = modifierInteret(
            campDe(stage, demandes),
            initialiserInteret(stage.id),
            { revision: 1, action: 'exprimer' },
            maintenant.toISOString(),
          ).ok;
          const cas = `${JSON.stringify(champs)}, ${demandes} demandes, ${maintenant.toISOString()}`;
          expect(permis, cas).toBe(phaseStage(stage, demandes, maintenant) === 'ouvert');
        }
      }
    }
  });
});

describe('garde des demandes', () => {
  const stage = {
    fin: '2027-05-16',
    fuseau: 'America/Montreal',
    motifFermeture: null,
    fermeLe: null,
    archiveLe: null,
  } as const;

  it('finit 90 jours après le stage, son annulation ou son archivage, au premier des trois', () => {
    expect(CONSERVATION.demandesStage.jours).toBe(90);
    expect(finDeGarde(stage)).toBe('2027-08-15T04:00:00.000Z');
    const fermeLe = '2027-04-01T00:00:00.000Z';
    expect(finDeGarde({ ...stage, motifFermeture: 'complet', fermeLe })).toBe('2027-08-15T04:00:00.000Z');
    expect(finDeGarde({ ...stage, motifFermeture: 'annule', fermeLe })).toBe('2027-06-30T00:00:00.000Z');
    expect(finDeGarde({ ...stage, archiveLe: '2027-04-10T00:00:00.000Z' })).toBe('2027-07-09T00:00:00.000Z');
  });

  it('l’accord dit la durée, l’usage et le retrait, dans les deux langues', () => {
    expect(ACCORD_INTERET.version).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    for (const { accord, majorite } of Object.values(ACCORD_INTERET.textes)) {
      expect(accord).toContain('90');
      expect(majorite.length).toBeGreaterThan(20);
    }
    expect(ACCORD_INTERET.textes.fr.accord).toContain('retirer ma demande à tout moment');
    expect(ACCORD_INTERET.textes.en.accord).toContain('withdraw my request at any time');
  });

  it('le registre des traitements reprend l’accord mot pour mot', () => {
    const registres = { fr: 'registre-traitements.fr.md', en: 'record-of-processing.en.md' } as const;
    for (const langue of ['fr', 'en'] as const) {
      const registre = readFileSync(`docs/juridique/${registres[langue]}`, 'utf8');
      const { accord, majorite } = ACCORD_INTERET.textes[langue];
      expect(registre).toContain(`(version ${ACCORD_INTERET.version})\n\n> ${accord.replaceAll(MARQUE, 'RUNAX')}`);
      expect(registre).toContain(`> ${majorite}`);
    }
  });
});
