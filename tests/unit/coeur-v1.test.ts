import { describe, expect, it } from 'vitest';
import { alertesFatigue, chargeSeance } from '@/lib/domain/charge';
import { validerMessage } from '@/lib/domain/messages-coach';
import { validerOnboarding } from '@/lib/domain/onboarding';
import { lireEvenementStripe, paiementPret, statutApresEvenement } from '@/lib/domain/paiement';
import { appliquerEvenementPaiement } from '@/lib/serveur/abonnement';
import { reponseStripeDejaAnnulee } from '@/lib/serveur/stripe-http';
import { exporterDonnees } from '@/lib/serveur/comptes';
import { depotsSurDonnees } from '@/lib/serveur/depots/json';
import type { Stockage } from '@/lib/serveur/depots';
import { donneesVides, type AffectationStockee, type SortieStockee, type UsagerStocke } from '@/lib/serveur/modele';
import { envoyerMessage, filPour } from '@/lib/serveur/suivi';
import { SAISIE_MAIN } from '../partages/stockages';

function stockageMemoire(): Stockage {
  const donnees = donneesVides();
  return {
    type: 'json',
    lire: (action) => action(depotsSurDonnees(donnees)),
    transaction: (action) => action(depotsSurDonnees(donnees)),
    fermer: async () => {},
  };
}

const SAISIE = {
  discipline: 'route',
  objectif: 'Tenir 40 minutes',
  niveau: 'debut',
  volumeHebdoMin: '90',
  disponibilites: 'Mardi',
  historique: 'Début de course.',
};

describe('onboarding coureur', () => {
  it('accepte un profil complet', () => {
    const resultat = validerOnboarding(SAISIE);
    expect(resultat.ok && resultat.valeur.volumeHebdoMin).toBe(90);
  });

  it('refuse une discipline inconnue et un volume hors borne', () => {
    const resultat = validerOnboarding({ ...SAISIE, discipline: 'natation', volumeHebdoMin: '2000' });
    expect(resultat.ok).toBe(false);
  });
});

describe('charge et alertes', () => {
  it('calcule la charge RPE × minutes', () => {
    expect(chargeSeance(8, 3600)).toBe(480);
    expect(chargeSeance(null, 3600)).toBeNull();
    expect(chargeSeance(0, 3600)).toBeNull();
  });

  it('signale deux efforts élevés et une hausse de charge', () => {
    const seances = [
      { date: '2026-12-01', rpe: 5, dureeS: 3600, doublonDe: null },
      { date: '2026-12-02', rpe: 5, dureeS: 1800, doublonDe: null },
      { date: '2026-12-10', rpe: 8, dureeS: 3600, doublonDe: null },
      { date: '2026-12-11', rpe: 9, dureeS: 3600, doublonDe: null },
    ];
    const alertes = alertesFatigue(seances, '2026-12-12');
    expect(alertes.map((a) => a.code)).toEqual(['rpe-eleve', 'charge-hausse']);
  });

  it('écrit une charge de quatre chiffres comme le reste du site, avec son espace', () => {
    const seances = [
      { date: '2026-12-01', rpe: 5, dureeS: 3600, doublonDe: null },
      { date: '2026-12-02', rpe: 5, dureeS: 3600, doublonDe: null },
      { date: '2026-12-10', rpe: 8, dureeS: 5400, doublonDe: null },
      { date: '2026-12-11', rpe: 7, dureeS: 5400, doublonDe: null },
    ];
    expect(alertesFatigue(seances, '2026-12-12').map((a) => a.message)).toEqual([
      'Charge des 7 derniers jours (1\u00a0350) au-dessus de la semaine précédente (600).',
    ]);
  });

  it('reste silencieux sans RPE', () => {
    expect(alertesFatigue([{ date: '2026-12-11', rpe: null, dureeS: 3600, doublonDe: null }], '2026-12-12')).toEqual(
      [],
    );
  });

  it('ne compare pas une charge dont une séance n’a pas d’effort ressenti', () => {
    const alertes = alertesFatigue(
      [
        { date: '2026-12-01', rpe: 5, dureeS: 3600, doublonDe: null },
        { date: '2026-12-02', rpe: 5, dureeS: 1800, doublonDe: null },
        { date: '2026-12-10', rpe: 8, dureeS: 3600, doublonDe: null },
        { date: '2026-12-11', rpe: null, dureeS: 3600, doublonDe: null },
      ],
      '2026-12-12',
    );
    expect(alertes.map((a) => a.code)).not.toContain('charge-hausse');
  });
});

describe('messagerie', () => {
  it('refuse un message vide', () => {
    expect(validerMessage('   ').ok).toBe(false);
  });
});

describe('abonnement', () => {
  it('ne propose pas le paiement sans le drapeau', () => {
    expect(paiementPret({})).toBe(false);
    expect(paiementPret({ STRIPE_PAYMENTS_ENABLED: 'true' })).toBe(false);
  });

  it('traduit les événements Stripe', () => {
    expect(statutApresEvenement('checkout.session.completed', 'paid')).toBe('actif');
    expect(statutApresEvenement('checkout.session.completed', 'unpaid')).toBe('incomplet');
    expect(statutApresEvenement('invoice.payment_failed', null)).toBe('impaye');
    expect(statutApresEvenement('customer.subscription.deleted', 'canceled')).toBe('resilie');
    expect(statutApresEvenement('customer.subscription.updated', 'past_due')).toBe('impaye');
  });

  it('lit le compte porté par la session', () => {
    const lu = lireEvenementStripe({
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: { metadata: { usagerId: 'u1' }, customer: 'cus_1', subscription: 'sub_1', payment_status: 'paid' },
      },
    });
    expect(lu).toMatchObject({ id: 'evt_1', usagerId: 'u1', statutObjet: 'paid' });
  });

  it('applique une fois le même événement', async () => {
    const stockage = stockageMemoire();
    const usager: UsagerStocke = {
      id: 'u1',
      pseudo: 'test-coureur',
      pseudoNormalise: 'test-coureur',
      courriel: 'test-coureur@example.test',
      motDePasse: 'x',
      profilPublic: false,
      biographie: '',
      creeLe: '2026-12-01T00:00:00.000Z',
      politiqueVersion: '1',
      consentementLe: '2026-12-01T00:00:00.000Z',
      courrielVerifieLe: '2026-12-01T00:00:00.000Z',
      langue: 'fr',
      pays: 'CA-QC',
      ageMinimum: 14,
      courrielEnAttente: null,
      courrielEnAttenteLe: null,
      secondFacteurSecret: null,
      secondFacteurCodes: null,
      secondFacteurActiveLe: null,
      secondFacteurDernierPas: null,
    };
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usager);
    });
    const evenement = {
      id: 'evt_1',
      type: 'checkout.session.completed',
      data: {
        object: { metadata: { usagerId: 'u1' }, customer: 'cus_1', subscription: 'sub_1', payment_status: 'paid' },
      },
    };
    const options = { stockage, maintenant: new Date('2026-12-12T15:00:00.000Z') };
    expect(await appliquerEvenementPaiement(evenement, options)).toBe('applique');
    expect(await appliquerEvenementPaiement(evenement, options)).toBe('deja-vu');
    const lu = await stockage.lire((d) => d.abonnements.de('u1'));
    expect(lu?.statut).toBe('actif');
    const depots = depotsSurDonnees(donneesVides());
    expect(
      await depots.evenementsPaiement.noter({ id: 'evt_x', typeEvenement: 'x', recuLe: '2026-12-12T00:00:00.000Z' }),
    ).toBe(true);
  });

  it('un avis de paiement en retard ne rouvre pas un abonnement déjà résilié', async () => {
    const stockage = stockageMemoire();
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usagerDeTest('u1'));
    });
    const options = { stockage, maintenant: new Date('2026-12-12T15:00:00.000Z') };
    const resilie = {
      id: 'evt_resilie',
      type: 'customer.subscription.deleted',
      created: 1_700_000_200,
      data: { object: { id: 'sub_1', customer: 'cus_1', metadata: { usagerId: 'u1' }, status: 'canceled' } },
    };
    const tardif = {
      id: 'evt_tardif',
      type: 'checkout.session.completed',
      created: 1_700_000_100,
      data: {
        object: { metadata: { usagerId: 'u1' }, customer: 'cus_1', subscription: 'sub_1', payment_status: 'paid' },
      },
    };
    expect(await appliquerEvenementPaiement(resilie, options)).toBe('applique');
    expect(await appliquerEvenementPaiement(tardif, options)).toBe('ignore');
    expect((await stockage.lire((d) => d.abonnements.de('u1')))?.statut).toBe('resilie');
  });

  it('n’écarte pas un avis Stripe parce que l’état précédent n’a que l’heure de réception', async () => {
    const stockage = stockageMemoire();
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usagerDeTest('u1'));
    });
    const options = { stockage, maintenant: new Date('2026-12-12T15:00:00.000Z') };
    const sansHorloge = {
      id: 'evt_sans_horloge',
      type: 'invoice.payment_failed',
      data: { object: { customer: 'cus_1', subscription: 'sub_1', metadata: { usagerId: 'u1' } } },
    };
    const suivant = {
      id: 'evt_suivant',
      type: 'customer.subscription.updated',
      created: 1_700_000_300,
      data: { object: { id: 'sub_1', customer: 'cus_1', metadata: { usagerId: 'u1' }, status: 'active' } },
    };
    expect(await appliquerEvenementPaiement(sansHorloge, options)).toBe('applique');
    expect(await appliquerEvenementPaiement(suivant, options)).toBe('applique');
    expect((await stockage.lire((d) => d.abonnements.de('u1')))?.statut).toBe('actif');
  });
});

describe('annulation Stripe déjà faite', () => {
  it('accepte un abonnement déjà annulé ou introuvable', () => {
    expect(reponseStripeDejaAnnulee(404, { error: { code: 'resource_missing' } })).toBe(true);
    expect(
      reponseStripeDejaAnnulee(400, {
        error: { message: 'You cannot cancel a subscription that is already canceled.' },
      }),
    ).toBe(true);
    expect(reponseStripeDejaAnnulee(200, { status: 'canceled' })).toBe(true);
    expect(reponseStripeDejaAnnulee(200, { status: 'active' })).toBe(false);
    expect(reponseStripeDejaAnnulee(500, { error: { message: 'unavailable' } })).toBe(false);
  });
});

function usagerDeTest(id: string): UsagerStocke {
  return {
    id,
    pseudo: id,
    pseudoNormalise: id,
    courriel: `${id}@example.test`,
    motDePasse: 'x',
    profilPublic: false,
    biographie: '',
    creeLe: '2026-12-01T00:00:00.000Z',
    politiqueVersion: '1',
    consentementLe: '2026-12-01T00:00:00.000Z',
    courrielVerifieLe: '2026-12-01T00:00:00.000Z',
    langue: 'fr',
    pays: 'CA-QC',
    ageMinimum: 14,
    courrielEnAttente: null,
    courrielEnAttenteLe: null,
    secondFacteurSecret: null,
    secondFacteurCodes: null,
    secondFacteurActiveLe: null,
    secondFacteurDernierPas: null,
  };
}

function affectation(id: string, statut: AffectationStockee['statut']): AffectationStockee {
  return {
    id,
    coachId: 'coach',
    athleteId: 'athlete',
    statut,
    proposeeLe: '2026-12-01T00:00:00.000Z',
    proposeeParId: 'equipe',
    repondueLe: null,
    termineeLe: null,
  };
}

describe('fil athlète et coach', () => {
  it('reste fermé tant que l’affectation n’est pas acceptée, puis suit l’affectation active', async () => {
    const stockage = stockageMemoire();
    const options = { stockage };
    await stockage.transaction(async (d) => {
      await d.affectations.inserer(affectation('proposee', 'proposee'));
    });
    expect(await filPour('coach', 'athlete', options)).toBeNull();
    expect(await filPour('athlete', 'coach', options)).toBeNull();

    // Arrêtée par l'équipe sans réponse de l'athlète : terminée elle aussi, mais jamais acceptée.
    await stockage.transaction(async (d) => {
      await d.affectations.modifier('proposee', { statut: 'terminee', termineeLe: '2026-12-02T00:00:00.000Z' });
    });
    expect(await filPour('coach', 'athlete', options)).toBeNull();
    expect(await filPour('athlete', 'coach', options)).toBeNull();

    // Acceptée, puis finie : le fil se lit encore.
    await stockage.transaction(async (d) => {
      await d.affectations.modifier('proposee', { repondueLe: '2026-12-01T12:00:00.000Z' });
    });
    expect(await filPour('coach', 'athlete', options)).toMatchObject({ ecriture: false });

    await stockage.transaction(async (d) => {
      await d.affectations.inserer(affectation('ouverte', 'active'));
    });
    expect(await filPour('coach', 'athlete', options)).toMatchObject({ ecriture: true });
    await envoyerMessage('athlete', 'coach', 'On allège dimanche.', options);
    const fil = await filPour('coach', 'athlete', options);
    expect(fil?.messages.map((m) => m.texte)).toEqual(['On allège dimanche.']);
  });
});

describe('export du compte', () => {
  it('inclut le ressenti, l’effort, le profil, le statut et les messages', async () => {
    const stockage = stockageMemoire();
    const options = { stockage, maintenant: new Date('2026-12-12T15:00:00.000Z') };
    const sortie: SortieStockee = {
      id: 's1',
      auteurId: 'athlete',
      date: '2026-12-18',
      type: 'facile',
      ...SAISIE_MAIN,
      titre: 'Endurance',
      distanceM: 8000,
      dureeS: 2700,
      deniveleM: null,
      notes: '',
      fcMoyenne: null,
      fcMax: null,
      ressenti: 'Jambes lourdes.',
      rpe: 9,
      origine: 'saisie',
      partage: 'prive',
      partageLe: null,
      bravos: [],
      commentaires: [],
      masquee: false,
      creeLe: '2026-12-18T12:00:00.000Z',
      modifieLe: '2026-12-18T12:00:00.000Z',
    };
    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usagerDeTest('athlete'));
      await d.usagers.inserer(usagerDeTest('coach'));
      await d.sorties.inserer(sortie);
      await d.profils.enregistrer({
        usagerId: 'athlete',
        discipline: 'route',
        objectif: '10 km',
        niveau: 'regulier',
        volumeHebdoMin: 180,
        disponibilites: 'Mardi',
        historique: 'Trois sorties.',
        misAJourLe: '2026-12-12T15:00:00.000Z',
        modulesTermines: '',
      });
      await d.abonnements.enregistrer({
        usagerId: 'athlete',
        statut: 'actif',
        clientStripe: 'cus_secret',
        abonnementStripe: 'sub_secret',
        misAJourLe: '2026-12-12T15:00:00.000Z',
        evenementLe: null,
      });
      await d.affectations.inserer(affectation('ouverte', 'active'));
      await d.messagesCoach.inserer({
        id: 'm1',
        athleteId: 'athlete',
        coachId: 'coach',
        auteurId: 'athlete',
        texte: 'On allège dimanche.',
        creeLe: '2026-12-18T18:00:00.000Z',
        alerteCode: null,
      });
    });
    const exporte = await exporterDonnees('athlete', options);
    expect(JSON.stringify(exporte)).not.toMatch(/cus_secret|sub_secret/);
    expect(exporte.profilCoureur).toMatchObject({ discipline: 'route', volumeHebdoMin: 180 });
    expect(exporte.abonnement).toEqual({ statut: 'actif', misAJourLe: '2026-12-12T15:00:00.000Z' });
    expect(exporte.sorties).toMatchObject([{ ressenti: 'Jambes lourdes.', rpe: 9 }]);
    expect(exporte.messagesCoach).toMatchObject([{ messages: [{ texte: 'On allège dimanche.', ecritParMoi: true }] }]);

    await stockage.transaction(async (d) => {
      await d.usagers.inserer(usagerDeTest('admin'));
      await d.messagesCoach.inserer({
        id: 'm-admin',
        athleteId: 'athlete',
        coachId: 'coach',
        auteurId: 'admin',
        texte: 'Je note l’allègement.',
        creeLe: '2026-12-18T19:00:00.000Z',
        alerteCode: null,
      });
    });
    const exportAdmin = await exporterDonnees('admin', options);
    // L'équipe n'est pas partie du fil : son export ne garde que ses propres messages (migration 0019).
    expect(exportAdmin.messagesCoach).toEqual([
      {
        role: 'equipe',
        messages: [
          {
            texte: 'Je note l’allègement.',
            creeLe: '2026-12-18T19:00:00.000Z',
            ecritParMoi: true,
            automatique: false,
          },
        ],
      },
    ]);
  });
});
