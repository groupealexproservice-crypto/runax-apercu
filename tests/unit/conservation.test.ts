/**
 * Durées de conservation (C3) : une seule source, cohérente avec les durées techniques et reprise telle quelle dans la
 * politique de confidentialité. La purge et la réapplication des suppressions sont jouées sur le fichier JSON ici, et
 * sur PostgreSQL dans tests/postgres/conservation.test.ts.
 */
import { describe, expect, it } from 'vitest';
import { legal } from '@/lib/contenu/runax';
import { VALIDITE_BROUILLON_JOURS } from '@/lib/domain/avis-incident';
import {
  CATEGORIES_CONSERVATION,
  CONSERVATION,
  JOUR_MS,
  lignesConservation,
  limiteConservation,
} from '@/lib/domain/conservation';
import { DELAI_CONTESTATION_JOURS } from '@/lib/domain/moderation';
import { DUREE_CHOIX_MOIS } from '@/lib/domain/temoins';
import { VALIDITE_LIEN_MINUTES } from '@/lib/serveur/courriel/gabarits';
import { GARDER_AU_MOINS, RETENTION_JOURS_PAR_DEFAUT } from '@/lib/serveur/sauvegarde/manifeste';
import { DUREE_JETON_MS, PEREMPTION_MS } from '@/lib/serveur/securite-compte';
import { DUREE_SESSION_MS } from '@/lib/serveur/sessions';
import { suiteConservation } from '../partages/conservation';
import { stockageJsonDeTest } from '../partages/stockages';

suiteConservation(stockageJsonDeTest);

describe('durées de conservation', () => {
  it('une durée chiffrée pour chaque purge et pour la rotation ; aucune pour ce qui suit le compte ou reste dans le navigateur', () => {
    for (const categorie of CATEGORIES_CONSERVATION) {
      const regle: { jours: number | null; application: string } = CONSERVATION[categorie];
      if (regle.application === 'purge-planifiee' || regle.application === 'rotation-des-sauvegardes') {
        expect(Number.isInteger(regle.jours) && (regle.jours ?? 0) > 0, categorie).toBe(true);
      } else {
        expect(regle.jours, categorie).toBeNull();
      }
    }
  });

  it('reste cohérente avec les durées techniques : session, liens, sauvegardes, témoins', () => {
    expect(CONSERVATION.sessions.jours * JOUR_MS).toBe(DUREE_SESSION_MS);
    expect(Math.max(...Object.values(DUREE_JETON_MS))).toBeLessThanOrEqual(CONSERVATION.liens.jours * JOUR_MS);
    expect(CONSERVATION.liens.duree).toContain(`${VALIDITE_LIEN_MINUTES.reinitialisation} minutes`);
    expect(CONSERVATION.liens.duree).toContain(`${VALIDITE_LIEN_MINUTES.verification / 60} heures`);
    expect(CONSERVATION.liens.duree).toContain(`${VALIDITE_LIEN_MINUTES['changement-adresse'] / 60} heures`);
    expect(CONSERVATION.liens.duree).toContain(`${VALIDITE_LIEN_MINUTES['retablissement-adresse'] / (24 * 60)} jours`);
    // L'adresse quittée vit aussi longtemps que le lien qui la rétablit, et la durée affichée est la sienne.
    expect(DUREE_JETON_MS['retablissement-adresse']).toBeLessThanOrEqual(CONSERVATION.adresseQuittee.jours * JOUR_MS);
    expect(CONSERVATION.adresseQuittee.duree).toContain(`${CONSERVATION.adresseQuittee.jours} jours`);
    // Une nouvelle adresse n'attend pas plus longtemps qu'un lien peut encore partir (péremption du message), puis servir.
    expect(PEREMPTION_MS['changement-adresse'] + DUREE_JETON_MS['changement-adresse']).toBeLessThanOrEqual(
      CONSERVATION.adresseEnAttente.jours * JOUR_MS,
    );
    expect(CONSERVATION.adresseEnAttente.duree).toContain(`${CONSERVATION.adresseEnAttente.jours} jours`);
    expect(CONSERVATION.sauvegardes.jours).toBe(RETENTION_JOURS_PAR_DEFAUT);
    expect(CONSERVATION.sauvegardes.duree).toContain(`les ${GARDER_AU_MOINS} plus récentes`);
    expect(CONSERVATION.temoins.duree).toContain(`${DUREE_CHOIX_MOIS} mois`);
  });

  it('le texte d’un avis d’incident survit à ses messages, et la version préparée a la durée affichée', () => {
    // Un message peut partir jusqu'à sa péremption, puis sa trace reste le temps des courriels traités : le texte de
    // l'avis reste au moins jusque-là, pour l'export des données et le suivi de l'équipe.
    expect(PEREMPTION_MS['avis-incident'] + CONSERVATION.courriels.jours * JOUR_MS).toBeLessThanOrEqual(
      CONSERVATION.avisIncidents.jours * JOUR_MS,
    );
    expect(CONSERVATION.avisIncidents.duree).toContain(`${CONSERVATION.avisIncidents.jours} jours après l’envoi`);
    expect(CONSERVATION.avisIncidents.duree).toContain(`jamais envoyée, ${VALIDITE_BROUILLON_JOURS} jours`);
    expect(CONSERVATION.avisIncidents.en.duree).toContain(`never sent, ${VALIDITE_BROUILLON_JOURS} days`);
  });

  it('la présentation retirée d’un profil reste le temps de la contestation : six mois, comme le délai', () => {
    // Le texte est gardé jusqu'au terme du délai de contestation affiché à la personne, ni plus ni moins.
    expect(CONSERVATION.profilRetire.jours).toBe(DELAI_CONTESTATION_JOURS);
    expect(CONSERVATION.profilRetire.duree).toContain('6 mois sans contestation');
    expect(CONSERVATION.profilRetire.en.duree).toContain('6 months without an appeal');
  });

  it('le journal de l’équipe survit aux sauvegardes : une restauration peut toujours être corrigée', () => {
    expect(CONSERVATION.journal.jours).toBeGreaterThan(CONSERVATION.sauvegardes.jours);
  });

  it('calcule l’instant limite au jour près', () => {
    const maintenant = new Date('2026-12-13T15:00:00.000Z');
    expect(limiteConservation(30, maintenant).toISOString()).toBe('2026-11-13T15:00:00.000Z');
    expect(limiteConservation(CONSERVATION.journal.jours, maintenant).toISOString()).toBe('2024-12-13T15:00:00.000Z');
  });

  it('la politique de confidentialité reprend une ligne par catégorie, dans l’ordre du module', () => {
    const lignes = lignesConservation();
    expect(lignes).toHaveLength(CATEGORIES_CONSERVATION.length);
    for (const ligne of lignes) expect(ligne).toMatch(/^[^:]+ : .+\.$/);
    const politique = legal.find((page) => page.href === '/legal/confidentialite');
    const section = politique?.sections.find((s) => s.titre === 'Conservation');
    expect(section?.liste).toEqual(lignes);
  });

  it('la version anglaise dit les mêmes durées, catégorie par catégorie', () => {
    const lignes = lignesConservation('en');
    expect(lignes).toHaveLength(CATEGORIES_CONSERVATION.length);
    for (const ligne of lignes) expect(ligne).toMatch(/^[^:]+: .+\.$/);
    const en = (c: (typeof CATEGORIES_CONSERVATION)[number]) => CONSERVATION[c].en.duree;
    expect(en('sessions')).toContain(`${CONSERVATION.sessions.jours} days`);
    expect(en('liens')).toContain(`${VALIDITE_LIEN_MINUTES.reinitialisation} minutes`);
    expect(en('liens')).toContain(`${VALIDITE_LIEN_MINUTES.verification / 60} hours`);
    expect(en('liens')).toContain(`${VALIDITE_LIEN_MINUTES['changement-adresse'] / 60} hours`);
    expect(en('adresseEnAttente')).toContain(`${CONSERVATION.adresseEnAttente.jours} days`);
    expect(en('liens')).toContain(`${VALIDITE_LIEN_MINUTES['retablissement-adresse'] / (24 * 60)} days`);
    expect(en('adresseQuittee')).toContain(`${CONSERVATION.adresseQuittee.jours} more days`);
    expect(en('courriels')).toContain(`${CONSERVATION.courriels.jours} days`);
    expect(en('signalements')).toContain(`${CONSERVATION.signalements.jours / 365} year`);
    expect(en('decisionsLevees')).toContain(`${CONSERVATION.decisionsLevees.jours / 365} year`);
    expect(en('journal')).toContain(`${CONSERVATION.journal.jours / 365} years`);
    expect(en('temoins')).toContain(`${DUREE_CHOIX_MOIS} months`);
    expect(en('sauvegardes')).toContain(`${RETENTION_JOURS_PAR_DEFAUT} days`);
    expect(en('sauvegardes')).toContain(`the ${GARDER_AU_MOINS} most recent`);
    // Les mêmes nombres en français : une durée changée d'un côté seulement fait échouer l'un des deux tests.
    expect(CONSERVATION.signalements.duree).toContain(`${CONSERVATION.signalements.jours / 365} an`);
    expect(CONSERVATION.journal.duree).toContain(`${CONSERVATION.journal.jours / 365} ans`);
    expect(CONSERVATION.courriels.duree).toContain(`${CONSERVATION.courriels.jours} jours`);
  });
});
