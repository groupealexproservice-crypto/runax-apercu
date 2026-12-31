import http from 'node:http';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { reinitialiserDisponibilitePourTests, traiterSignalArret } from '@/lib/serveur/arret';
import {
  attendreDrainage,
  cesserDAccepterNouvellesRequetes,
  installerDrainageHttp,
  reinitialiserDrainagePourTests,
  requetesEnCours,
} from '@/lib/serveur/drainage';

vi.mock('server-only', () => ({}));

function attendre(ms: number): Promise<void> {
  return new Promise((resoudre) => setTimeout(resoudre, ms));
}

async function lire(url: string): Promise<{ statut: number; corps: string }> {
  const reponse = await fetch(url);
  return { statut: reponse.status, corps: await reponse.text() };
}

describe('drainage des requêtes HTTP', () => {
  let serveur: http.Server | undefined;
  let liberer: () => void = () => undefined;

  afterEach(async () => {
    liberer();
    reinitialiserDrainagePourTests();
    reinitialiserDisponibilitePourTests();
    if (!serveur) return;
    await new Promise<void>((resoudre, rejeter) => {
      serveur?.close((erreur) => (erreur ? rejeter(erreur) : resoudre()));
    });
    serveur = undefined;
  });

  async function demarrer(): Promise<string> {
    installerDrainageHttp();
    let libererLocale: () => void = () => undefined;
    const barriere = new Promise<void>((resoudre) => {
      libererLocale = () => {
        resoudre();
      };
    });
    liberer = libererLocale;
    serveur = http.createServer((req, res) => {
      if (req.url === '/lent') {
        void barriere.then(() => {
          res.end('termine');
        });
        return;
      }
      if (req.url === '/api/sante') {
        res.statusCode = 503;
        res.end('{"etat":"indisponible"}');
        return;
      }
      res.end('ok');
    });
    await new Promise<void>((resoudre) => {
      serveur?.listen(0, '127.0.0.1', () => resoudre());
    });
    const adresse = serveur.address();
    if (!adresse || typeof adresse === 'string') throw new Error('adresse manquante');
    return `http://127.0.0.1:${adresse.port}`;
  }

  it('laisse finir une requête déjà commencée et refuse les suivantes', async () => {
    const origine = await demarrer();
    const lente = lire(`${origine}/lent`);
    await vi.waitFor(() => {
      expect(requetesEnCours()).toBe(1);
    });
    cesserDAccepterNouvellesRequetes();
    const refusee = await lire(`${origine}/`);
    expect(refusee).toEqual({ statut: 503, corps: 'indisponible' });
    const sante = await lire(`${origine}/api/sante`);
    expect(sante.statut).toBe(503);
    expect(requetesEnCours()).toBe(1);
    let drainFini = false;
    const drain = attendreDrainage(500).then((ok) => {
      drainFini = ok;
      return ok;
    });
    await attendre(30);
    expect(drainFini).toBe(false);
    liberer();
    expect(await lente).toEqual({ statut: 200, corps: 'termine' });
    expect(await drain).toBe(true);
    expect(requetesEnCours()).toBe(0);
  });

  it('borne l’attente si une requête ne se termine pas', async () => {
    const origine = await demarrer();
    const lente = lire(`${origine}/lent`);
    await vi.waitFor(() => {
      expect(requetesEnCours()).toBe(1);
    });
    cesserDAccepterNouvellesRequetes();
    expect(await attendreDrainage(40)).toBe(false);
    expect(requetesEnCours()).toBe(1);
    liberer();
    expect(await lente).toEqual({ statut: 200, corps: 'termine' });
  });

  it('à l’arrêt, attend le drainage puis le tour de tâches avant de quitter', async () => {
    const origine = await demarrer();
    const lente = lire(`${origine}/lent`);
    await vi.waitFor(() => {
      expect(requetesEnCours()).toBe(1);
    });
    let finirTaches: () => void = () => undefined;
    const arreterTaches = vi.fn(
      () =>
        new Promise<void>((resoudre) => {
          finirTaches = () => {
            resoudre();
          };
        }),
    );
    const sortir = vi.fn();
    traiterSignalArret('SIGTERM', {
      arreterTaches,
      sortir,
      delaiMs: 5,
      delaiRequetesMs: 400,
      delaiTachesMs: 400,
      journal: { info: vi.fn() },
    });
    await attendre(30);
    expect(arreterTaches).not.toHaveBeenCalled();
    expect(sortir).not.toHaveBeenCalled();
    expect((await lire(`${origine}/`)).statut).toBe(503);
    liberer();
    expect(await lente).toEqual({ statut: 200, corps: 'termine' });
    await vi.waitFor(() => {
      expect(arreterTaches).toHaveBeenCalledOnce();
    });
    expect(sortir).not.toHaveBeenCalled();
    finirTaches();
    await vi.waitFor(() => {
      expect(sortir).toHaveBeenCalledWith(0);
    });
  });
});
