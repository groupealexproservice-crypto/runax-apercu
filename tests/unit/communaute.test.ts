import { describe, expect, it } from 'vitest';
import {
  commentaireVisible,
  estDansLeFil,
  paginer,
  peutBloquer,
  peutBravo,
  peutCommenter,
  peutSignaler,
  peutSupprimerCommentaire,
  profilVisible,
  sortieVisible,
  validerCommentaire,
  validerSignalement,
  type Blocage,
  type Vue,
} from '@/lib/domain/communaute';

const AUTEUR = 'auteur-1';
const AUTRE = 'membre-2';
const TIERS = 'membre-3';

const membre = (id: string): Vue => ({ usagerId: id, estAdmin: false });
const anonyme: Vue = { usagerId: null, estAdmin: false };
const admin: Vue = { usagerId: 'admin-1', estAdmin: true };

const partagee = { auteurId: AUTEUR, partage: 'membres' as const, masquee: false };
const privee = { auteurId: AUTEUR, partage: 'prive' as const, masquee: false };
const aucunBlocage: Blocage[] = [];

describe('fil communautaire', () => {
  it('montre une sortie partagée aux membres connectés', () => {
    expect(estDansLeFil(partagee, membre(AUTRE), aucunBlocage)).toBe(true);
  });

  it('ne montre rien aux personnes anonymes', () => {
    expect(estDansLeFil(partagee, anonyme, aucunBlocage)).toBe(false);
  });

  it('ne montre jamais une sortie privée à une autre personne', () => {
    expect(estDansLeFil(privee, membre(AUTRE), aucunBlocage)).toBe(false);
  });

  it('retire une sortie masquée par RUNAX', () => {
    expect(estDansLeFil({ ...partagee, masquee: true }, membre(AUTRE), aucunBlocage)).toBe(false);
  });

  it('cache une sortie dans les deux sens d’un blocage', () => {
    const bloque: Blocage[] = [{ auteurId: AUTRE, cibleId: AUTEUR }];
    expect(estDansLeFil(partagee, membre(AUTRE), bloque)).toBe(false);
    expect(estDansLeFil(partagee, membre(AUTEUR), bloque)).toBe(true);
    const inverse: Blocage[] = [{ auteurId: AUTEUR, cibleId: AUTRE }];
    expect(estDansLeFil(partagee, membre(AUTRE), inverse)).toBe(false);
  });
});

describe('page d’une sortie', () => {
  it('reste accessible à son auteur même en privé', () => {
    expect(sortieVisible(privee, membre(AUTEUR), aucunBlocage)).toBe(true);
  });

  it('reste fermée aux autres quand elle est privée', () => {
    expect(sortieVisible(privee, membre(AUTRE), aucunBlocage)).toBe(false);
    expect(sortieVisible(privee, anonyme, aucunBlocage)).toBe(false);
  });

  it("reste ouverte à l'administration pour la modération", () => {
    expect(sortieVisible({ ...partagee, masquee: true }, admin, aucunBlocage)).toBe(true);
  });

  it("reste fermée à l'administration quand elle est privée et non signalée", () => {
    expect(sortieVisible(privee, admin, aucunBlocage)).toBe(false);
  });

  it("s'ouvre à l'administration seulement si elle fait l'objet d'un signalement", () => {
    expect(sortieVisible({ ...privee, signalee: true }, admin, aucunBlocage)).toBe(true);
  });
});

describe('commentaires', () => {
  const normal = { auteurId: AUTRE, masque: false, suspenduLe: null };
  const masque = { auteurId: AUTRE, masque: true, suspenduLe: null };

  it('affiche un commentaire normal aux membres', () => {
    expect(commentaireVisible(normal, membre(TIERS), aucunBlocage)).toBe(true);
  });

  it('cache un commentaire masqué aux autres, mais pas à son auteur', () => {
    expect(commentaireVisible(masque, membre(TIERS), aucunBlocage)).toBe(false);
    expect(commentaireVisible(masque, membre(AUTRE), aucunBlocage)).toBe(true);
  });

  it("n'affiche pas un commentaire d'une personne bloquée", () => {
    const bloque: Blocage[] = [{ auteurId: TIERS, cibleId: AUTRE }];
    expect(commentaireVisible(normal, membre(TIERS), bloque)).toBe(false);
  });

  it('autorise la suppression par son auteur ou par l’administration seulement', () => {
    expect(peutSupprimerCommentaire(membre(AUTRE), normal)).toBe(true);
    expect(peutSupprimerCommentaire(membre(TIERS), normal)).toBe(false);
    expect(peutSupprimerCommentaire(admin, normal)).toBe(true);
    expect(peutSupprimerCommentaire(anonyme, normal)).toBe(false);
  });

  it("n'accepte un commentaire que d'un membre sur une sortie visible et non masquée", () => {
    expect(peutCommenter(membre(TIERS), partagee, aucunBlocage)).toBe(true);
    expect(peutCommenter(anonyme, partagee, aucunBlocage)).toBe(false);
    expect(peutCommenter(membre(AUTEUR), { ...partagee, masquee: true }, aucunBlocage)).toBe(false);
  });

  it('nettoie le texte et refuse le vide ou le trop long', () => {
    const propre = validerCommentaire('  Bravo\u0007 pour la sortie !  ');
    expect(propre.ok && propre.valeur).toBe('Bravo pour la sortie !');
    expect(validerCommentaire('   ').ok).toBe(false);
    expect(validerCommentaire('a'.repeat(500)).ok).toBe(true);
    expect(validerCommentaire('a'.repeat(501)).ok).toBe(false);
  });

  it('dit ce qui manque dans la langue demandée, le français par défaut', () => {
    const vide = { champ: 'texte', message: 'Écrivez un commentaire avant de l’envoyer.' };
    expect(validerCommentaire(' ')).toEqual({ ok: false, erreurs: [vide] });
    expect(validerCommentaire(' ', 'fr')).toEqual({ ok: false, erreurs: [vide] });
    expect(validerCommentaire(' ', 'en')).toEqual({
      ok: false,
      erreurs: [{ champ: 'texte', message: 'Write a comment before sending it.' }],
    });
    expect(validerCommentaire('a'.repeat(501), 'fr')).toEqual({
      ok: false,
      erreurs: [{ champ: 'texte', message: 'Le commentaire ne doit pas dépasser 500 caractères.' }],
    });
    expect(validerCommentaire('a'.repeat(501), 'en')).toEqual({
      ok: false,
      erreurs: [{ champ: 'texte', message: 'The comment must not exceed 500 characters.' }],
    });
    // Le texte n'est jamais traduit : il est rendu tel qu'écrit, dans chaque langue.
    expect(validerCommentaire('Bravo !', 'en')).toEqual({ ok: true, valeur: 'Bravo !' });
  });
});

describe('bravos, signalements et blocages', () => {
  it('ne permet pas de donner un bravo à sa propre sortie', () => {
    expect(peutBravo(membre(AUTEUR), partagee, aucunBlocage)).toBe(false);
    expect(peutBravo(membre(AUTRE), partagee, aucunBlocage)).toBe(true);
    expect(peutBravo(anonyme, partagee, aucunBlocage)).toBe(false);
  });

  it('ne permet pas de se signaler ni de se bloquer soi-même', () => {
    expect(peutSignaler(membre(AUTEUR), AUTEUR)).toBe(false);
    expect(peutSignaler(membre(AUTRE), AUTEUR)).toBe(true);
    expect(peutSignaler(anonyme, AUTEUR)).toBe(false);
    expect(peutBloquer(membre(AUTEUR), AUTEUR)).toBe(false);
    expect(peutBloquer(membre(AUTRE), AUTEUR)).toBe(true);
  });

  it('exige une précision quand le motif est « Autre raison »', () => {
    expect(validerSignalement('autre', '').ok).toBe(false);
    expect(validerSignalement('autre', 'Propos déplacés').ok).toBe(true);
    expect(validerSignalement('spam', '').ok).toBe(true);
    expect(validerSignalement('inconnu', '').ok).toBe(false);
  });

  it('range chaque refus d’un signalement sous son champ, dans la langue demandée', () => {
    const LONG = 'a'.repeat(501);
    for (const [langue, raison, precision, tropLong] of [
      [
        'fr',
        'Choisissez la raison du signalement.',
        'Précisez la raison du signalement, en quelques mots.',
        'Le détail ne doit pas dépasser 500 caractères.',
      ],
      [
        'en',
        'Choose the reason for the report.',
        'Explain the reason for the report, in a few words.',
        'The details must not exceed 500 characters.',
      ],
    ] as const) {
      const erreurs = (motif: string, texte: string) => {
        const resultat = validerSignalement(motif, texte, langue);
        return resultat.ok ? [] : resultat.erreurs.map((e) => [e.champ, e.message]);
      };
      // Aucune raison choisie : la liste s'ouvre sur « Choisissez une raison », sans valeur.
      expect(erreurs('', ''), langue).toEqual([['motif', raison]]);
      expect(erreurs('inconnu', LONG), langue).toEqual([
        ['motif', raison],
        ['precision', tropLong],
      ]);
      expect(erreurs('autre', ''), langue).toEqual([['precision', precision]]);
      expect(erreurs('autre', '    abc '), langue).toEqual([['precision', precision]]);
      expect(erreurs('spam', LONG), langue).toEqual([['precision', tropLong]]);
      expect(erreurs('spam', 'a'.repeat(500)), langue).toEqual([]);
    }
    // Sans langue demandée, le français.
    expect(validerSignalement('', '')).toEqual({
      ok: false,
      erreurs: [{ champ: 'motif', message: 'Choisissez la raison du signalement.' }],
    });
  });
});

describe('profils', () => {
  const public_ = { id: AUTEUR, profilPublic: true };
  const prive = { id: AUTEUR, profilPublic: false };

  it('montre un profil public aux membres, et jamais aux personnes anonymes', () => {
    expect(profilVisible(public_, membre(AUTRE), aucunBlocage)).toBe(true);
    expect(profilVisible(public_, anonyme, aucunBlocage)).toBe(false);
  });

  it('garde un profil privé pour son titulaire uniquement', () => {
    expect(profilVisible(prive, membre(AUTEUR), aucunBlocage)).toBe(true);
    expect(profilVisible(prive, membre(AUTRE), aucunBlocage)).toBe(false);
    expect(profilVisible(prive, admin, aucunBlocage)).toBe(false);
  });

  it('cache un profil public à une personne bloquée', () => {
    expect(profilVisible(public_, membre(AUTRE), [{ auteurId: AUTRE, cibleId: AUTEUR }])).toBe(false);
  });
});

describe('pagination', () => {
  const liste = Array.from({ length: 45 }, (_, i) => i + 1);

  it('découpe en pages de 20 éléments', () => {
    const page2 = paginer(liste, 2);
    expect(page2.elements[0]).toBe(21);
    expect(page2.elements).toHaveLength(20);
    expect(page2.pages).toBe(3);
  });

  it('ramène une page hors limite à la dernière page existante', () => {
    expect(paginer(liste, 99).page).toBe(3);
    expect(paginer(liste, -4).page).toBe(1);
  });

  it('garde une page unique même vide', () => {
    expect(paginer([], 1)).toEqual({ elements: [], page: 1, pages: 1 });
  });
});
