/**
 * Verdict SEC-P0-A, courriels (docs/securite/acces-autrui.md) : chaque modèle, écrit par la vraie file sur le jeu marqué, en
 * français et en anglais. Il part à l'adresse de sa règle et ne contient du jeu que le pseudo de qui le reçoit : ni le club, ni
 * le contenu visé, ni une autre personne, ni une autre adresse.
 */
import { describe, expect, it } from 'vitest';
import { PRESSANTS } from '@/lib/domain/avis';
import type { MessageCourriel } from '@/lib/serveur/courriel';
import { traiterFileCourriels } from '@/lib/serveur/file-courriels';
import { MODELES_COURRIEL, type CourrielStocke, type Donnees } from '@/lib/serveur/modele';
import { donneesMarquees, LE, MARQUE } from './sec-p0a-jeu';
import type { BaseDeTest } from './sec-p0a-lectures';

const A_UNE_AUTRE_ADRESSE = ['adresse-modifiee', 'adresse-retablie'];

/** Un message de chaque modèle pour une personne qui lit le français et une autre qui lit l'anglais. */
function remplirLaFile(d: Donnees): void {
  const [ana, nouveau, , , ben, nouvelle] = d.usagers;
  Object.assign(nouveau!, { langue: 'fr', courrielVerifieLe: null });
  Object.assign(nouvelle!, { langue: 'en', courrielVerifieLe: null });
  const avis = d.avisIncidents!.find((a) => a.statut === 'envoye')!;
  const texte = avis.contenu.fr ?? avis.contenu.en;
  avis.contenu = { fr: texte, en: texte };
  const reglages = d.preferencesAvis![0]!;
  const notification = d.avis!.find((a) => PRESSANTS.includes(a.type))!;
  for (const [usager, langue] of [[ana!, 'fr'] as const, [ben!, 'en'] as const]) {
    Object.assign(usager, { langue, courrielEnAttente: 'future@example.test', courrielEnAttenteLe: LE.toISOString() });
    d.preferencesAvis = d.preferencesAvis!.filter((p) => p.usagerId !== usager.id);
    const oui = Object.fromEntries(Object.entries(reglages).map(([k, v]) => [k, typeof v === 'boolean' ? true : v]));
    d.preferencesAvis.push({ ...reglages, ...oui, usagerId: usager.id });
    const cle = `notification-de-${usager.id}`;
    d.avis!.push({ ...notification, id: cle, cle, usagerId: usager.id, luLe: null });
  }
  d.courriels = MODELES_COURRIEL.flatMap((modele, rang) =>
    (modele === 'verification' ? [nouveau!, nouvelle!] : [ana!, ben!]).map(({ id: usagerId }, i): CourrielStocke => ({
      id: `courriel-${modele}-${i}`,
      modele,
      usagerId,
      creeLe: new Date(LE.getTime() - 3_600_000).toISOString(),
      aEnvoyerLe: new Date(LE.getTime() - 3_600_000 + (2 * rang + i) * 1000).toISOString(),
      perimeLe: new Date(LE.getTime() + 86_400_000).toISOString(),
      statut: 'en-attente',
      tentatives: 0,
      verrouilleLe: null,
      traiteLe: null,
      erreur: null,
      destinataire: A_UNE_AUTRE_ADRESSE.includes(modele) ? 'ancienne@example.test' : null,
      avisId: modele === 'avis-incident' ? avis.id : null,
    })),
  );
}

export function suiteCourrielsDAutrui(ouvrir: (donnees: Donnees) => Promise<BaseDeTest>): void {
  describe('SEC-P0-A : les courriels', () => {
    it('chaque modèle part à son adresse et ne nomme que la personne qui le reçoit', async () => {
      const d = donneesMarquees(remplirLaFile);
      const base = await ouvrir(d);
      const recus: MessageCourriel[] = [];
      try {
        const bilan = await traiterFileCourriels({
          stockage: base.stockage,
          horloge: () => LE,
          limite: 100,
          adresseSite: 'https://runax.example',
          langues: ['fr', 'en'],
          contact: 'equipe@runax.example',
          journal: { info: () => undefined, warn: () => undefined },
          envoi: {
            mode: 'memoire',
            envoyer: (message) => {
              recus.push(message);
              return Promise.resolve({ identifiant: 'essai' });
            },
          },
        });
        const annules = (await base.brut()).courriels!.filter((c) => c.statut !== 'envoye').map((c) => c.id);
        expect(annules).toEqual([]);
        expect(bilan).toEqual({ envoyes: 2 * MODELES_COURRIEL.length, reportes: 0, echecs: 0, annules: 0 });
      } finally {
        await base.fermer();
      }
      for (const [rang, { modele, usagerId, destinataire }] of d.courriels!.entries()) {
        const usager = d.usagers.find((u) => u.id === usagerId)!;
        const { a, ...contenu } = recus[rang]!;
        const adresse = modele === 'changement-adresse' ? usager.courrielEnAttente : (destinataire ?? usager.courriel);
        expect(a, modele).toBe(adresse);
        const nommees = new Set(JSON.stringify(contenu).match(MARQUE));
        expect([...nommees], `${modele}, ${usager.langue}`).toEqual(usager.pseudo.match(MARQUE));
      }
    }, 60_000);
  });
}
