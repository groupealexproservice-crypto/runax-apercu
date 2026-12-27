/** Envoi d'un message pendant que le suivi se termine : données fictives, vraies transactions sur chaque stockage. */
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { retirerRoleCoach, terminerMonCoaching } from '@/lib/serveur/coaching';
import type { Stockage } from '@/lib/serveur/depots';
import { envoyerMessage, filPour } from '@/lib/serveur/suivi';
import { insererUsagers, usagerDeTest, type FabriqueStockage, type StockageDeTest } from './stockages';

const ATHLETE = 'fil-athlete';
const COACH = 'fil-coach';
const EQUIPE = 'fil-equipe';
const SUIVI = 'fil-suivi';
const DEBUT = '2026-12-20T15:00:00.000Z';

const FINS = {
  'fin par l’athlète': (options: { stockage: Stockage; maintenant: Date }) =>
    terminerMonCoaching(ATHLETE, SUIVI, options),
  'rôle coach retiré': (options: { stockage: Stockage; maintenant: Date }) =>
    retirerRoleCoach({ usagerId: EQUIPE, estAdmin: true }, COACH, options),
};

export function suiteMessagesFinDeSuivi(fabrique: FabriqueStockage, coursesReelles = false): void {
  describe('messages du coaching à la fin du suivi', () => {
    let base: StockageDeTest;
    let stockage: Stockage;
    const options = (heure: number, autre = stockage) => ({
      stockage: autre,
      maintenant: new Date(`2026-12-21T${heure}:00:00.000Z`),
    });
    const textes = async () =>
      (await stockage.lire((d) => d.messagesCoach.duFil(ATHLETE, COACH))).map((message) => message.texte);

    beforeEach(async () => {
      base = await fabrique();
      stockage = base.stockage;
      await insererUsagers(stockage, ...[ATHLETE, COACH, EQUIPE].map((id) => usagerDeTest(id)));
      await stockage.transaction(async (d) => {
        await d.coachs.inserer({ usagerId: COACH, accordeLe: DEBUT, accordeParId: EQUIPE });
        await d.affectations.inserer({
          id: SUIVI,
          coachId: COACH,
          athleteId: ATHLETE,
          statut: 'active',
          proposeeLe: DEBUT,
          proposeeParId: EQUIPE,
          repondueLe: DEBUT,
          termineeLe: null,
        });
      });
    });
    afterEach(() => base.fermer());

    for (const [nom, finir] of Object.entries(FINS)) {
      it(`${nom} : les deux écrivent pendant le suivi, plus personne ensuite, et le fil se lit encore`, async () => {
        await envoyerMessage(COACH, ATHLETE, 'Bonjour.', options(14));
        await envoyerMessage(ATHLETE, COACH, 'Merci.', options(15));
        await finir(options(16));
        for (const [de, a] of [
          [COACH, ATHLETE],
          [ATHLETE, COACH],
        ] as const) {
          await expect(envoyerMessage(de, a, 'Trop tard.', options(17))).rejects.toMatchObject({
            cle: 'coaching.thread.closed',
          });
        }
        expect((await filPour(ATHLETE, COACH, options(17)))?.messages.map((m) => m.texte)).toEqual([
          'Bonjour.',
          'Merci.',
        ]);
      });

      // Le fichier JSON traite une transaction à la fois : seule une vraie base laisse la fin du suivi passer entre les deux.
      if (coursesReelles) {
        it(`${nom} entre la lecture du suivi et l’écriture : le message est refusé`, async () => {
          let fini = false;
          const intercale: Stockage = {
            ...stockage,
            transaction: (travail) =>
              stockage.transaction((d) =>
                travail({
                  ...d,
                  affectations: {
                    ...d.affectations,
                    deAthlete: async (id) => {
                      const lues = await d.affectations.deAthlete(id);
                      if (id === ATHLETE && !fini) {
                        fini = true;
                        await finir(options(16));
                      }
                      return lues;
                    },
                  },
                }),
              ),
          };
          await expect(envoyerMessage(COACH, ATHLETE, 'Trop tard.', options(15, intercale))).rejects.toMatchObject({
            cle: 'coaching.thread.closed',
          });
          expect(fini).toBe(true);
          expect(await textes()).toEqual([]);
        });
      }
    }
  });
}
