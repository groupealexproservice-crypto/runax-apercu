import { describe, expect, it } from 'vitest';
import { validerPseudo } from '@/lib/domain/comptes';
import { MOTIFS_SIGNALEMENT, libelleMotif } from '@/lib/domain/communaute';
import {
  CONTESTATION_MAX,
  CONTESTATION_MIN,
  DECISION_HUMAINE,
  DELAI_CONTESTATION_JOURS,
  EXPLICATION_MAX,
  IDS_REGLES,
  LIBELLES_CONTESTATION,
  PREFIXE_PSEUDO_NEUTRE,
  PSEUDO_NEUTRE_REGLE,
  REGLES_COMMUNAUTE,
  REGLES_COMMUNAUTE_EN,
  STATUTS_CONTESTATION,
  TYPES_CIBLE_DECISION,
  avisMesuresProfil,
  descriptionRegle,
  estRegle,
  finDelaiContestation,
  libelleRegle,
  peutContester,
  pseudoNeutre,
  statutPourSignaleur,
  validerContestation,
  validerDecision,
  validerMesuresProfil,
  validerReponse,
  type StatutSignalement,
} from '@/lib/domain/moderation';
import { locales, type Locale } from '@/lib/i18n/locales';
import { suiteModeration } from '../partages/moderation';
import { stockageJsonDeTest } from '../partages/stockages';

suiteModeration(stockageJsonDeTest);

const DECIDE_LE = '2026-06-01T10:00:00.000Z';

describe('règles de la communauté', () => {
  it('chaque règle a un identifiant unique, un libellé et une description', () => {
    expect(new Set(IDS_REGLES).size).toBe(REGLES_COMMUNAUTE.length);
    for (const regle of REGLES_COMMUNAUTE) {
      expect(regle.libelle.length).toBeGreaterThan(5);
      expect(regle.description.length).toBeGreaterThan(20);
      expect(estRegle(regle.id)).toBe(true);
      expect(libelleRegle(regle.id, 'fr')).toBe(regle.libelle);
      expect(descriptionRegle(regle.id, 'fr')).toBe(regle.description);
    }
  });

  it('en anglais, le libellé est celui des conditions publiées et la description devient une phrase complète', () => {
    for (const { id } of REGLES_COMMUNAUTE) {
      const { libelle, description } = REGLES_COMMUNAUTE_EN[id];
      expect(libelleRegle(id, 'en')).toBe(libelle);
      // Dans les conditions, la description suit deux-points et commence par une minuscule ; ici, elle suit un point.
      expect(description).toMatch(/^[a-z]/);
      expect(descriptionRegle(id, 'en')).toMatch(/^[A-Z]/);
      expect(descriptionRegle(id, 'en').slice(1)).toBe(description.slice(1));
    }
    expect(descriptionRegle('spam', 'en')).toBe('No repeated messages, commercial links or unsolicited promotion.');
  });

  it('un identifiant inconnu n’est pas une règle', () => {
    expect(estRegle('autre')).toBe(false);
    expect(estRegle('')).toBe(false);
    expect(libelleRegle('autre', 'fr')).toBe('Règle inconnue');
    expect(libelleRegle('autre', 'en')).toBe('Unknown rule');
    // Une propriété héritée de l'objet n'est pas une règle non plus.
    expect(libelleRegle('constructor', 'en')).toBe('Unknown rule');
    for (const langue of locales) expect(descriptionRegle('autre', langue), langue).toBe('');
  });

  it('la décision se dit humaine, sans outil automatisé, dans les deux langues', () => {
    expect(DECISION_HUMAINE).toEqual({
      fr: 'Décision prise par une personne de l’équipe BENEX ATHLETIC, sans outil automatisé.',
      en: 'Decision made by a person on the BENEX ATHLETIC team, without any automated tool.',
    });
  });
});

describe('validation de la décision, de la contestation et de la réponse', () => {
  it('la décision exige une règle connue et une explication de 10 à 1000 caractères', () => {
    expect(validerDecision('spam', '  Lien commercial répété.  ')).toEqual({
      ok: true,
      valeur: { regle: 'spam', explication: 'Lien commercial répété.' },
    });
    const sansRien = validerDecision('', '');
    expect(sansRien.ok).toBe(false);
    if (!sansRien.ok) expect(sansRien.erreurs.map((e) => e.champ)).toEqual(['regle', 'explication']);
    expect(validerDecision('spam', 'Trop bref').ok).toBe(false);
    expect(validerDecision('spam', 'Dix lettres').ok).toBe(true);
    expect(validerDecision('spam', 'x'.repeat(EXPLICATION_MAX)).ok).toBe(true);
    const tropLong = validerDecision('spam', 'x'.repeat(EXPLICATION_MAX + 1));
    expect(tropLong.ok).toBe(false);
    if (!tropLong.ok) expect(tropLong.erreurs[0]?.message).toContain(`${EXPLICATION_MAX} caractères`);
  });

  it('les caractères accentués comptent pour un, emoji compris', () => {
    expect(validerDecision('respect', 'é'.repeat(10)).ok).toBe(true);
    expect(validerDecision('respect', '🏃'.repeat(EXPLICATION_MAX)).ok).toBe(true);
  });

  it('la contestation et la réponse ont leurs propres champs et bornes', () => {
    const vide = validerContestation('   ');
    expect(vide.ok).toBe(false);
    if (!vide.ok) expect(vide.erreurs[0]).toEqual({ champ: 'texte', message: expect.stringContaining('contestez') });
    expect(validerContestation('x'.repeat(CONTESTATION_MIN)).ok).toBe(true);
    expect(validerContestation('x'.repeat(CONTESTATION_MAX)).ok).toBe(true);
    expect(validerContestation('x'.repeat(CONTESTATION_MAX + 1)).ok).toBe(false);
    const reponse = validerReponse('court');
    expect(reponse.ok).toBe(false);
    if (!reponse.ok) expect(reponse.erreurs[0]?.champ).toBe('reponse');
    expect(validerReponse('Réponse de test suffisante.').ok).toBe(true);
  });

  it('les refus d’une contestation se lisent dans la langue demandée ; sans langue, en français', () => {
    const refus = (texte: string, langue?: Locale) => {
      const resultat = validerContestation(texte, langue);
      return resultat.ok ? [] : resultat.erreurs;
    };
    const attendus: [string, string, string][] = [
      ['', 'Expliquez pourquoi vous contestez cette décision.', 'Explain why you are appealing this decision.'],
      [
        'x'.repeat(CONTESTATION_MIN - 1),
        'Votre explication doit compter au moins 10 caractères.',
        'Your explanation must contain at least 10 characters.',
      ],
      [
        'x'.repeat(CONTESTATION_MAX + 1),
        'Ce texte ne doit pas dépasser 2000 caractères.',
        'This text must not exceed 2000 characters.',
      ],
    ];
    for (const [texte, francais, anglais] of attendus) {
      expect(refus(texte)).toEqual([{ champ: 'texte', message: francais }]);
      expect(refus(texte, 'fr')).toEqual([{ champ: 'texte', message: francais }]);
      expect(refus(texte, 'en')).toEqual([{ champ: 'texte', message: anglais }]);
    }
  });
});

describe('délai de contestation', () => {
  it('court six mois au moins depuis la décision', () => {
    expect(DELAI_CONTESTATION_JOURS).toBeGreaterThanOrEqual(183);
    expect(finDelaiContestation(DECIDE_LE)).toBe('2026-12-01T10:00:00.000Z');
  });

  it('se conteste une fois, tant que la décision est en vigueur et jusqu’au terme compris', () => {
    const decision = { etat: 'en-vigueur' as const, contestation: 'aucune' as const, decideLe: DECIDE_LE };
    expect(peutContester(decision, new Date(DECIDE_LE))).toBe(true);
    expect(peutContester(decision, new Date('2026-12-01T10:00:00.000Z'))).toBe(true);
    expect(peutContester(decision, new Date('2026-12-01T10:00:00.001Z'))).toBe(false);
    expect(peutContester({ ...decision, etat: 'levee' }, new Date(DECIDE_LE))).toBe(false);
    for (const contestation of STATUTS_CONTESTATION.filter((s) => s !== 'aucune')) {
      expect(peutContester({ ...decision, contestation }, new Date(DECIDE_LE))).toBe(false);
    }
  });
});

describe('ce que voit la personne qui a contesté', () => {
  it('chaque statut de contestation a son libellé dans les deux langues', () => {
    expect(STATUTS_CONTESTATION.map((s) => [s, LIBELLES_CONTESTATION.fr[s], LIBELLES_CONTESTATION.en[s]])).toEqual([
      ['aucune', 'Pas de contestation', 'No appeal'],
      ['ouverte', 'Contestation en cours d’examen', 'Appeal under review'],
      ['acceptee', 'Contestation acceptée : décision levée', 'Appeal accepted: decision lifted'],
      ['rejetee', 'Contestation examinée : décision maintenue', 'Appeal reviewed: decision maintained'],
    ]);
  });
});

describe('ce que voit la personne qui a signalé', () => {
  const etat = (statut: StatutSignalement, reste: { cibleSupprimee?: boolean; retraitLeve?: boolean } = {}) => {
    const signalement = { statut, cibleSupprimee: false, ...reste };
    return [statutPourSignaleur(signalement, 'fr'), statutPourSignaleur(signalement, 'en')];
  };

  it('un libellé par état, dans chaque langue, sans rien sur la décision adressée à l’auteur', () => {
    expect(etat('ouvert')).toEqual(['En cours d’examen', 'Under review']);
    expect(etat('ouvert', { cibleSupprimee: true })).toEqual([
      'Contenu supprimé depuis le signalement',
      'Content deleted since the report',
    ]);
    const retire = ['Contenu retiré par l’équipe', 'Content removed by the team'];
    expect(etat('traite')).toEqual(retire);
    expect(etat('traite', { retraitLeve: true })).toEqual([
      'Contenu retiré, puis rétabli après réexamen',
      'Content removed, then restored after re-examination',
    ]);
    // Le contenu supprimé depuis n'a pas été rétabli, même si la décision a été levée.
    expect(etat('traite', { cibleSupprimee: true, retraitLeve: true })).toEqual(retire);
    expect(etat('classe')).toEqual(['Examiné : aucun retrait', 'Reviewed: no removal']);
  });

  it('chaque raison d’un signalement existe dans les deux langues ; inconnue, elle devient « autre raison »', () => {
    expect(MOTIFS_SIGNALEMENT.map(({ id }) => [id, libelleMotif(id, 'fr'), libelleMotif(id, 'en')])).toEqual([
      ['inapproprie', 'Contenu inapproprié ou offensant', 'Inappropriate or offensive content'],
      ['harcelement', 'Harcèlement ou menace', 'Harassment or threat'],
      ['donnees', 'Renseignements personnels publiés', 'Personal information published'],
      ['spam', 'Spam ou publicité', 'Spam or advertising'],
      ['autre', 'Autre raison', 'Other reason'],
    ]);
    for (const inconnue of ['', 'motif-retire', 'constructor']) {
      expect([libelleMotif(inconnue, 'fr'), libelleMotif(inconnue, 'en')]).toEqual(['Autre raison', 'Other reason']);
    }
  });
});

describe('mesures sur un profil', () => {
  it('une décision vise une sortie, un commentaire, un profil, un club, un challenge, un événement ou une nouvelle de club', () => {
    expect([...TYPES_CIBLE_DECISION]).toEqual([
      'sortie',
      'commentaire',
      'membre',
      'club',
      'challenge',
      'evenement',
      'publication',
    ]);
  });

  it('le pseudo neutre se forme de 3 octets et respecte la règle des pseudos', () => {
    expect(pseudoNeutre(Uint8Array.from([0, 0x0a, 0xff]))).toBe('membre-000aff');
    // Seuls les 3 premiers octets comptent.
    expect(pseudoNeutre(Uint8Array.from([0xab, 0xcd, 0xef, 0x12]))).toBe('membre-abcdef');
    for (const octets of [
      [0, 0, 0],
      [255, 255, 255],
      [1, 2, 3],
    ]) {
      const pseudo = pseudoNeutre(Uint8Array.from(octets));
      expect(pseudo).toMatch(PSEUDO_NEUTRE_REGLE);
      expect(pseudo.startsWith(PREFIXE_PSEUDO_NEUTRE)).toBe(true);
      expect(validerPseudo(pseudo)).toEqual({ ok: true, valeur: pseudo });
    }
  });

  it('il faut au moins une mesure, et une présentation pour la retirer', () => {
    const aucune = validerMesuresProfil({ pseudo: false, presentation: false }, 'Présentation de test.');
    expect(aucune.ok).toBe(false);
    if (!aucune.ok) {
      expect(aucune.erreurs).toEqual([{ champ: 'mesures', message: expect.stringContaining('au moins une mesure') }]);
    }
    const vide = validerMesuresProfil({ pseudo: true, presentation: true }, '');
    expect(vide.ok).toBe(false);
    if (!vide.ok)
      expect(vide.erreurs).toEqual([{ champ: 'mesures', message: 'Ce profil n’a pas de présentation à retirer.' }]);
    expect(validerMesuresProfil({ pseudo: true, presentation: false }, '')).toEqual({
      ok: true,
      valeur: { pseudo: true, presentation: false },
    });
    expect(validerMesuresProfil({ pseudo: false, presentation: true }, 'Présentation de test.')).toEqual({
      ok: true,
      valeur: { pseudo: false, presentation: true },
    });
  });

  it('l’avis dans Mon profil nomme les mesures prises, et ne parle du pseudo retiré que s’il a été remplacé', () => {
    const suite =
      ', après un signalement. Vous pouvez choisir un autre pseudo ou écrire une autre présentation, dans le respect des règles de la communauté';
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: true }, 'fr')).toBe(
      'L’équipe BENEX ATHLETIC a remplacé votre pseudo par un pseudo neutre et retiré votre présentation' +
        suite +
        ' ; le pseudo retiré ne peut pas être repris.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: false }, 'fr')).toBe(
      'L’équipe BENEX ATHLETIC a remplacé votre pseudo par un pseudo neutre' +
        suite +
        ' ; le pseudo retiré ne peut pas être repris.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: false, presentationRetiree: true }, 'fr')).toBe(
      'L’équipe BENEX ATHLETIC a retiré votre présentation' + suite + '.',
    );
  });

  it('l’avis dans Mon profil se lit aussi en anglais, dans les trois mêmes cas', () => {
    const suite =
      ', following a report. You can choose another username or write another bio, in line with the community rules';
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: true }, 'en')).toBe(
      'The BENEX ATHLETIC team replaced your username with a neutral username and removed your bio' +
        suite +
        '; the removed username cannot be used again.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: false }, 'en')).toBe(
      'The BENEX ATHLETIC team replaced your username with a neutral username' +
        suite +
        '; the removed username cannot be used again.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: false, presentationRetiree: true }, 'en')).toBe(
      'The BENEX ATHLETIC team removed your bio' + suite + '.',
    );
  });

  it('la personne qui a signalé un profil apprend qu’une mesure a été prise, sans savoir laquelle', () => {
    const etat = (statut: StatutSignalement, reste: { cibleSupprimee?: boolean; retraitLeve?: boolean } = {}) => {
      const signalement = { statut, cibleSupprimee: false, profil: true, ...reste };
      return [statutPourSignaleur(signalement, 'fr'), statutPourSignaleur(signalement, 'en')];
    };
    expect(etat('ouvert')).toEqual(['En cours d’examen', 'Under review']);
    expect(etat('ouvert', { cibleSupprimee: true })).toEqual([
      'Compte supprimé depuis le signalement',
      'Account deleted since the report',
    ]);
    const prise = ['Mesure prise sur le profil par l’équipe', 'Measure taken on the profile by the team'];
    expect(etat('traite')).toEqual(prise);
    expect(etat('traite', { retraitLeve: true })).toEqual([
      'Mesure prise sur le profil, puis levée après réexamen',
      'Measure taken on the profile, then lifted after re-examination',
    ]);
    expect(etat('traite', { cibleSupprimee: true, retraitLeve: true })).toEqual(prise);
    expect(etat('classe')).toEqual(['Examiné : aucun retrait', 'Reviewed: no removal']);
  });
});
