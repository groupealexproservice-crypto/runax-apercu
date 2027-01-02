import { describe, expect, it } from 'vitest';
import { ErreurApi } from '../src/api/client';
import { etatAujourdhui, etatCalendrier, etatDepuisErreur, etatJournal } from '../src/ecrans/etats';
import { textesDe } from '../src/i18n/textes';
import { ONGLETS } from '../src/navigation/onglets';

describe('états vides honnêtes', () => {
  const t = textesDe('fr');

  it('dit qu’il n’y a aucune sortie, sans en inventer', () => {
    expect(etatJournal([], t)).toEqual({ statut: 'vide', message: t.journal.vide });
  });

  it('dit que le calendrier est vide', () => {
    expect(etatCalendrier([], t)).toEqual({ statut: 'vide', message: t.calendrier.vide });
  });

  it('dit qu’aucune séance n’est datée aujourd’hui', () => {
    expect(etatAujourdhui({ seanceDuJour: null, volume7j: null }, t).statut).toBe('vide');
  });

  it('montre le contrat manquant plutôt qu’un tableau fictif', () => {
    const etat = etatDepuisErreur(new ErreurApi('contrat-manquant', 404, 'contrat-manquant'), t);
    expect(etat).toMatchObject({ statut: 'erreur', cause: 'contrat-manquant' });
    if (etat.statut === 'erreur') expect(etat.message).toContain('n’existe pas encore');
  });

  it('garde trois onglets de lecture', () => {
    expect(ONGLETS).toEqual(['aujourdhui', 'journal', 'calendrier']);
  });
});
