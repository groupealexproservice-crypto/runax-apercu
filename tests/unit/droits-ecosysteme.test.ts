import { describe, expect, it } from 'vitest';
import { estOuvert } from '@/lib/serveur/social';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import { textesSocial } from '@/lib/i18n/textes/social';

const ouvert = { masque: false, createurId: 'createur' };

describe('droits des contenus de la communauté', () => {
  it('ferme un contenu masqué, même à la personne déjà inscrite', () => {
    expect(estOuvert({ ...ouvert, masque: true }, { bloques: new Set(), participe: true, club: null })).toBe(false);
  });

  it('cache le contenu d’une personne bloquée, sauf si le lecteur y est déjà inscrit', () => {
    const bloques = new Set(['createur']);
    expect(estOuvert(ouvert, { bloques, participe: false, club: null })).toBe(false);
    expect(estOuvert(ouvert, { bloques, participe: true, club: null })).toBe(true);
  });

  it('réserve le contenu d’un club à ses membres, et le ferme si le club est masqué', () => {
    const club = { ...ouvert, clubId: 'club-1' };
    expect(estOuvert(club, { bloques: new Set(), participe: false, club: null })).toBe(false);
    expect(estOuvert(club, { bloques: new Set(), participe: false, club: { masque: false, membre: false } })).toBe(
      false,
    );
    expect(estOuvert(club, { bloques: new Set(), participe: false, club: { masque: true, membre: true } })).toBe(false);
    expect(estOuvert(club, { bloques: new Set(), participe: false, club: { masque: false, membre: true } })).toBe(true);
  });

  it('ferme un contenu privé à qui n’y participe pas', () => {
    expect(estOuvert({ ...ouvert, acces: 'prive' }, { bloques: new Set(), participe: false, club: null })).toBe(false);
    expect(estOuvert({ ...ouvert, acces: 'prive' }, { bloques: new Set(), participe: true, club: null })).toBe(true);
  });
});

describe('textes honnêtes de l’Académie et des événements', () => {
  it('dit que les quiz restent à la personne, en français et en anglais', () => {
    expect(textesAcademie.fr.vitrine.limites.join(' ')).toMatch(/ni le coach/);
    expect(textesAcademie.en.vitrine.limites.join(' ')).toMatch(/neither the coach/);
    expect(textesAcademie.fr.quiz.prive).toMatch(/ni un coach, ni l’équipe/);
    expect(textesAcademie.en.quiz.prive).toMatch(/not a coach, not the team/);
  });

  it('dit que les sorties de club ne sont pas sur la liste des événements, sans paiement ni course officielle', () => {
    expect(textesSocial.fr.evenements.lead).toMatch(/sorties d’un club/);
    expect(textesSocial.fr.evenements.lead).toMatch(/droit d’entrée/);
    expect(textesSocial.fr.evenements.lead).toMatch(/calendrier officiel/);
    expect(textesSocial.fr.evenements.lead).toMatch(/inscription à une course/);
    expect(textesSocial.en.evenements.lead).toMatch(/club outing/);
    expect(textesSocial.en.evenements.lead).toMatch(/entry fee/);
    expect(textesSocial.en.evenements.lead).toMatch(/official race calendar/);
    expect(textesSocial.en.evenements.lead).toMatch(/race registration/);
  });
});
