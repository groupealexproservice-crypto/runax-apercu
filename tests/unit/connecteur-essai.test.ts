/** Commande « npm run connecteur:essai » : elle compose des messages que le serveur sait lire, et ne parle qu'à cette machine. */
import { describe, expect, it } from 'vitest';
import { lireEvenement, sortieDeSource } from '@/lib/domain/connecteurs';
import { composer, lireDemande } from '../../scripts/message-essai';

const MAINTENANT = new Date('2026-12-24T15:00:00Z');
const demander = (...options: string[]) => lireDemande(['--compte', 'essai-0a1b2c3d4e5f', ...options], MAINTENANT);

describe('commande d’envoi au connecteur d’essai', () => {
  it('sans rien préciser : 5 km en 30 minutes, il y a deux heures, envoyés une fois au serveur local', () => {
    const demande = demander();
    expect(demande).toMatchObject({ adresse: 'http://localhost:3000/api/integrations/essai/webhook', repeter: 1 });
    const evenement = lireEvenement(composer(demande, MAINTENANT), MAINTENANT);
    if (evenement?.geste !== 'activite') throw new Error('Message illisible.');
    expect(sortieDeSource(evenement.activite, MAINTENANT)).toMatchObject({
      valeur: { date: '2026-12-24', sport: 'course', distanceM: 5000, dureeS: 1800, titre: 'Sortie fictive' },
      depart: { debutLe: '2026-12-24T13:00:00.000Z', fuseau: 'America/Montreal' },
    });
  });

  it('corrige, supprime ou retire : la même activité, un autre message', () => {
    const corrige = demander('--activite', 'a-1', '--km', '5,25', '--minutes', '26', '--sport', 'trail_running');
    const messages = [
      composer(corrige, MAINTENANT),
      composer(demander('--geste', 'suppression', '--activite', 'a-1'), MAINTENANT),
      composer(demander('--geste', 'retrait'), MAINTENANT),
    ].map((message) => lireEvenement(message, MAINTENANT));
    expect(messages).toMatchObject([
      { geste: 'activite', activite: { id: 'a-1', distanceM: 5250, dureeS: 1560, sport: 'trail_running' } },
      { geste: 'suppression', activite: { id: 'a-1' } },
      { geste: 'retrait', activite: null },
    ]);
    expect(new Set(messages.map((message) => message?.id)).size).toBe(3);
  });

  it('refuse une autre machine, un compte absent, un nombre ou un geste qui n’a pas de sens', () => {
    expect(demander('--serveur', 'http://127.0.0.1:3300').adresse).toMatch(/^http:\/\/127\.0\.0\.1:3300\//);
    for (const serveur of ['https://exemple.test', 'http://localhost.exemple.test:3000', 'pas une adresse']) {
      expect(() => demander('--serveur', serveur)).toThrow(/cette machine/);
    }
    expect(() => lireDemande([], MAINTENANT)).toThrow(/--compte/);
    for (const options of [['--km', 'abc'], ['--minutes=-3'], ['--repeter', '0'], ['--repeter', '500']]) {
      expect(() => demander(...options), options.join(' ')).toThrow(/nombre/);
    }
    expect(() => demander('--geste', 'danser')).toThrow(/geste/);
  });
});
