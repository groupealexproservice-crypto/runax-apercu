import { describe, expect, it } from 'vitest';
import { validerPseudo } from '@/lib/domain/comptes';
import {
  CONTESTATION_MAX,
  DECISION_HUMAINE,
  DELAI_CONTESTATION_JOURS,
  EXPLICATION_MAX,
  IDS_REGLES,
  LIBELLES_CONTESTATION,
  PREFIXE_PSEUDO_NEUTRE,
  PSEUDO_NEUTRE_REGLE,
  REGLES_COMMUNAUTE,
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
} from '@/lib/domain/moderation';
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
      expect(libelleRegle(regle.id)).toBe(regle.libelle);
      expect(descriptionRegle(regle.id)).toBe(regle.description);
    }
  });

  it('un identifiant inconnu n’est pas une règle', () => {
    expect(estRegle('autre')).toBe(false);
    expect(estRegle('')).toBe(false);
    expect(libelleRegle('autre')).toBe('Règle inconnue');
    expect(descriptionRegle('autre')).toBe('');
  });

  it('la décision se dit humaine, sans outil automatisé', () => {
    expect(DECISION_HUMAINE).toContain('personne de l’équipe RUNAX');
    expect(DECISION_HUMAINE).toContain('sans outil automatisé');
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
    expect(validerContestation('x'.repeat(CONTESTATION_MAX)).ok).toBe(true);
    expect(validerContestation('x'.repeat(CONTESTATION_MAX + 1)).ok).toBe(false);
    const reponse = validerReponse('court');
    expect(reponse.ok).toBe(false);
    if (!reponse.ok) expect(reponse.erreurs[0]?.champ).toBe('reponse');
    expect(validerReponse('Réponse de test suffisante.').ok).toBe(true);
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

describe('ce que voit la personne qui a signalé', () => {
  it('un libellé par état, sans rien sur la décision adressée à l’auteur', () => {
    expect(statutPourSignaleur('ouvert', false)).toBe('En cours d’examen');
    expect(statutPourSignaleur('ouvert', true)).toBe('Contenu supprimé depuis le signalement');
    expect(statutPourSignaleur('traite', false)).toBe('Contenu retiré par l’équipe');
    expect(statutPourSignaleur('traite', false, true)).toBe('Contenu retiré, puis rétabli après réexamen');
    expect(statutPourSignaleur('traite', true, true)).toBe('Contenu retiré par l’équipe');
    expect(statutPourSignaleur('classe', false)).toBe('Examiné : aucun retrait');
  });

  it('chaque statut de contestation a son libellé', () => {
    for (const statut of STATUTS_CONTESTATION) expect(LIBELLES_CONTESTATION[statut].length).toBeGreaterThan(5);
  });
});

describe('mesures sur un profil', () => {
  it('une décision vise une sortie, un commentaire ou un profil', () => {
    expect([...TYPES_CIBLE_DECISION]).toEqual(['sortie', 'commentaire', 'membre']);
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
      'L’équipe RUNAX a remplacé votre pseudo par un pseudo neutre et retiré votre présentation' +
        suite +
        ' ; le pseudo retiré ne peut pas être repris.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: false }, 'fr')).toBe(
      'L’équipe RUNAX a remplacé votre pseudo par un pseudo neutre' +
        suite +
        ' ; le pseudo retiré ne peut pas être repris.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: false, presentationRetiree: true }, 'fr')).toBe(
      'L’équipe RUNAX a retiré votre présentation' + suite + '.',
    );
  });

  it('l’avis dans Mon profil se lit aussi en anglais, dans les trois mêmes cas', () => {
    const suite =
      ', following a report. You can choose another username or write another bio, in line with the community rules';
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: true }, 'en')).toBe(
      'The RUNAX team replaced your username with a neutral username and removed your bio' +
        suite +
        '; the removed username cannot be used again.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: true, presentationRetiree: false }, 'en')).toBe(
      'The RUNAX team replaced your username with a neutral username' +
        suite +
        '; the removed username cannot be used again.',
    );
    expect(avisMesuresProfil({ pseudoRemplace: false, presentationRetiree: true }, 'en')).toBe(
      'The RUNAX team removed your bio' + suite + '.',
    );
  });

  it('la personne qui a signalé un profil apprend qu’une mesure a été prise, sans savoir laquelle', () => {
    expect(statutPourSignaleur('ouvert', false, false, true)).toBe('En cours d’examen');
    expect(statutPourSignaleur('ouvert', true, false, true)).toBe('Compte supprimé depuis le signalement');
    expect(statutPourSignaleur('traite', false, false, true)).toBe('Mesure prise sur le profil par l’équipe');
    expect(statutPourSignaleur('traite', false, true, true)).toBe(
      'Mesure prise sur le profil, puis levée après réexamen',
    );
    expect(statutPourSignaleur('traite', true, true, true)).toBe('Mesure prise sur le profil par l’équipe');
    expect(statutPourSignaleur('classe', false, false, true)).toBe('Examiné : aucun retrait');
  });
});
