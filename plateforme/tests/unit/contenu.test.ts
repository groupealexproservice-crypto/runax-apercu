import { describe, expect, it } from 'vitest';
import { athlete } from '@/contenu/athlete';
import { disciplines } from '@/contenu/disciplines';
import { faq, toutesLesQuestions } from '@/contenu/faq';
import { principes } from '@/contenu/methode';

describe('athlète et coach', () => {
  it('reprend le palmarès du brief mot pour mot, sans ajout', () => {
    expect(athlete.palmares).toEqual([
      'Deux participations aux Championnats du monde, dont une finale',
      '5 fois champion de France',
      '12 fois champion de Tunisie',
      "Finaliste aux championnats d'Afrique",
      'Record personnel de 8:33.23 au 3000 m steeple (Montbéliard, 1er juin 2016)',
    ]);
    expect(athlete.nom).toBe('Alexandre Ben Amor');
    expect(athlete.titre).toBe('Athlète et coach');
    expect(athlete.disciplines).toEqual(['3000 m steeple', '1500 m', '10 km']);
  });

  it('ne contient aucune mention interdite', () => {
    const texte = JSON.stringify(athlete).toLowerCase();
    for (const interdit of ['olympi', 'méditerran', 'malek', 'fondateur', 'ceo', 'créateur']) {
      expect(texte).not.toContain(interdit);
    }
  });
});

describe('disciplines', () => {
  it('couvre piste, route et trail, chacune avec une semaine de 7 jours', () => {
    expect(disciplines.map((d) => d.id)).toEqual(['piste', 'route', 'trail']);
    for (const d of disciplines) expect(d.semaine).toHaveLength(7);
  });

  it('ne place jamais la séance clé la veille de la sortie longue', () => {
    for (const d of disciplines) {
      d.semaine.forEach((jour, i) => {
        const suivant = d.semaine[(i + 1) % 7];
        if (jour.type === 'cle') expect(suivant?.type).not.toBe('longue');
        if (jour.type === 'longue') expect(suivant?.type).not.toBe('cle');
      });
    }
  });

  it('garde au moins un jour de repos par semaine', () => {
    for (const d of disciplines) {
      expect(d.semaine.some((j) => j.type === 'repos')).toBe(true);
    }
  });
});

describe('FAQ', () => {
  it('annonce le prix calculé, HT et TTC', () => {
    const prix = toutesLesQuestions.find((q) => q.question.startsWith('Combien'));
    expect(prix?.reponse.replace(/\s/g, ' ')).toMatch(/35 \$ CA par mois avant taxes/);
    expect(prix?.reponse.replace(/\s/g, ' ')).toMatch(/40,24 \$/);
  });

  it('couvre offre, disciplines, course gratuite, données, santé et résiliation', () => {
    const tout = JSON.stringify(faq).toLowerCase();
    for (const sujet of [
      'abonnement',
      'discipline',
      'course gratuite',
      'données',
      'santé',
      'résilier',
    ]) {
      expect(tout).toContain(sujet);
    }
  });

  it('présente Alex comme un assistant automatique, jamais comme un coach', () => {
    const alex = toutesLesQuestions.find((q) => q.question.includes('Alex'));
    expect(alex?.reponse).toContain('assistant automatique');
    expect(alex?.reponse).toContain('ne remplace pas un coach');
  });
});

describe('méthode', () => {
  it('couvre les cinq thèmes du brief', () => {
    const ids = principes.map((p) => p.id);
    for (const id of ['progressivite', 'regularite', 'technique', 'recuperation', 'ecoute']) {
      expect(ids).toContain(id);
    }
  });
});
