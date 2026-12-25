/**
 * Second facteur : TOTP (RFC 6238), codes de secours, et le parcours sur le fichier JSON.
 * Aucun courriel n'est envoyé. Comptes de test : pseudo « test-… », adresse en example.test.
 */
import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  codeTotp,
  empreinteCodeSecours,
  normaliserCodeSecours,
  pasTotpValide,
  totpValide,
} from '@/lib/domain/second-facteur';
import { connecter, creerCompte, exporterDonnees, ouvrirSession } from '@/lib/serveur/comptes';
import { estJeton } from '@/lib/serveur/coffre';
import type { Stockage } from '@/lib/serveur/depots';
import { creerStockageJson } from '@/lib/serveur/depots/json';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { creerMagasin } from '@/lib/serveur/stockage';
import {
  activerSecondFacteur,
  codeCourant,
  commencerConnexion,
  confirmerDefi,
  etatSecondFacteur,
  preparerSecondFacteur,
  retirerSecondFacteur,
} from '@/lib/serveur/second-facteur';
import { empreinteJeton } from '@/lib/serveur/sessions';
import { changerMotDePasse, retablirAncienneAdresse } from '@/lib/serveur/securite-compte';
import { QUEBEC } from '../partages/stockages';

vi.mock('server-only', () => ({}));

const MOT_DE_PASSE = 'une phrase de passe de test';
const NOUVEAU = 'une autre phrase de passe de test';
const MAINTENANT = new Date('2026-12-18T15:00:00.000Z');
const PLUS_TARD = new Date(MAINTENANT.getTime() + 30_000);

/** Secret de l'annexe B du RFC 6238 (« 12345678901234567890 » en base32). À 59 s, 6 chiffres : 287082. */
const SECRET_RFC = 'GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ';

describe('TOTP', () => {
  it('reproduit le vecteur SHA-1 du RFC 6238, sur 6 chiffres', () => {
    expect(codeTotp(SECRET_RFC, new Date(59_000))).toBe('287082');
    expect(codeTotp(SECRET_RFC, new Date(1_111_111_109_000))).toBe('081804');
    expect(totpValide(SECRET_RFC, '287082', new Date(59_000))).toBe(true);
    expect(totpValide(SECRET_RFC, '287082', new Date(59_000 + 30_000))).toBe(true);
    expect(totpValide(SECRET_RFC, '000000', new Date(59_000))).toBe(false);
    expect(totpValide(SECRET_RFC, '28708', new Date(59_000))).toBe(false);
    const pas = pasTotpValide(SECRET_RFC, '287082', new Date(59_000), null);
    expect(pas).toBe(1);
    expect(pasTotpValide(SECRET_RFC, '287082', new Date(59_000), pas)).toBeNull();
    const suivant = new Date(89_000);
    expect(pasTotpValide(SECRET_RFC, codeTotp(SECRET_RFC, suivant), suivant, pas)).toBe(2);
  });
});

describe('second facteur sur un compte', () => {
  let dossier = '';
  let stockage: Stockage;
  const options = () => ({ stockage, maintenant: MAINTENANT });
  const plusTard = () => ({ stockage, maintenant: PLUS_TARD });

  beforeEach(async () => {
    dossier = await mkdtemp(path.join(os.tmpdir(), 'runax-second-facteur-'));
    stockage = creerStockageJson(creerMagasin(dossier));
  });

  afterEach(async () => {
    await rm(dossier, { recursive: true, force: true });
  });

  async function compte(): Promise<string> {
    const cree = await creerCompte(
      {
        pseudo: 'test-second',
        courriel: 'second@example.test',
        motDePasse: MOT_DE_PASSE,
        ...QUEBEC,
      },
      options(),
    );
    return cree.usagerId;
  }

  it('laisse la connexion au mot de passe tant que le premier code n’a pas confirmé le secret', async () => {
    const usagerId = await compte();
    expect(await etatSecondFacteur(usagerId, options())).toBe('inactif');
    await expect(preparerSecondFacteur(usagerId, 'mauvais mot de passe assez long', options())).rejects.toBeInstanceOf(
      ErreurMetier,
    );
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    expect(enrolement.codes).toHaveLength(8);
    expect(enrolement.codes[0]).toHaveLength(32);
    expect(normaliserCodeSecours(enrolement.codes[0] ?? '')).toHaveLength(26);
    expect(enrolement.uri).toContain(enrolement.secret);
    expect(await etatSecondFacteur(usagerId, options())).toBe('en-attente');
    expect(await connecter({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, options())).not.toBeNull();

    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    expect(await etatSecondFacteur(usagerId, options())).toBe('actif');
    expect(await connecter({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, options())).toBeNull();

    const exporte = JSON.stringify(await exporterDonnees(usagerId, options()));
    expect(exporte).not.toContain(enrolement.secret);
    expect(exporte).not.toContain(enrolement.codes[0]);
    expect(exporte).toContain('"secondFacteurActif":true');
  });

  it('ne garde le secret que chiffré, et lit encore celui d’une version précédente', async () => {
    const usagerId = await compte();
    const garde = async () => (await stockage.lire((d) => d.usagers.parId(usagerId)))?.secondFacteurSecret ?? '';
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    expect(estJeton(await garde())).toBe(true);
    expect(await garde()).not.toContain(enrolement.secret);
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    expect(estJeton(await garde())).toBe(true);

    // Une version précédente l'écrivait tel quel : le prochain code juste le chiffre.
    await stockage.transaction((d) =>
      d.usagers.definirSecondFacteur(usagerId, SECRET_RFC, '[]', MAINTENANT.toISOString(), null),
    );
    const defi = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    expect(await confirmerDefi(defi.defi, codeCourant(SECRET_RFC, PLUS_TARD), plusTard())).toMatchObject({ usagerId });
    expect(estJeton(await garde())).toBe(true);
    const suivant = { stockage, maintenant: new Date(PLUS_TARD.getTime() + 30_000) };
    await retirerSecondFacteur(usagerId, MOT_DE_PASSE, codeCourant(SECRET_RFC, suivant.maintenant), suivant);
    expect(await etatSecondFacteur(usagerId, suivant)).toBe('inactif');
  });

  it('ouvre une session avec le code TOTP, puis une fois avec un code de secours, puis plus', async () => {
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());

    const defi = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    expect(defi?.etape).toBe('second-facteur');
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    expect(await confirmerDefi(defi.defi, '000000', plusTard())).toBeNull();
    expect(await confirmerDefi(defi.defi, codeCourant(enrolement.secret, MAINTENANT), plusTard())).toBeNull();
    const session = await confirmerDefi(defi.defi, codeCourant(enrolement.secret, PLUS_TARD), plusTard());
    if (!session || session === 'limite') throw new Error('session attendue');
    expect(session.usagerId).toBe(usagerId);
    expect(await confirmerDefi(defi.defi, codeCourant(enrolement.secret, PLUS_TARD), plusTard())).toBeNull();

    const rejoue = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (rejoue?.etape !== 'second-facteur') throw new Error('défi attendu');
    expect(await confirmerDefi(rejoue.defi, codeCourant(enrolement.secret, PLUS_TARD), plusTard())).toBeNull();

    const autre = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (autre?.etape !== 'second-facteur') throw new Error('défi attendu');
    const secours = enrolement.codes[0] ?? '';
    const colle = `\n${secours.replaceAll('-', ' ')} `;
    expect(colle.length).toBeGreaterThan(32);
    expect(await confirmerDefi(autre.defi, colle, plusTard())).not.toBeNull();
    const encore = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (encore?.etape !== 'second-facteur') throw new Error('défi attendu');
    expect(await confirmerDefi(encore.defi, secours.replace('-', ''), plusTard())).toBeNull();
    expect(empreinteCodeSecours(secours)).toHaveLength(64);
  });

  it('retire le second facteur avec un code, et la connexion reprend sur le mot de passe', async () => {
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    await retirerSecondFacteur(usagerId, MOT_DE_PASSE, enrolement.codes[0] ?? '', options());
    expect(await etatSecondFacteur(usagerId, options())).toBe('inactif');
    expect(await connecter({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, options())).not.toBeNull();
  });

  it('un changement de mot de passe retire le défi déjà ouvert', async () => {
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    const defi = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    await changerMotDePasse(usagerId, { actuel: MOT_DE_PASSE, nouveau: NOUVEAU }, plusTard());
    expect(await confirmerDefi(defi.defi, codeCourant(enrolement.secret, PLUS_TARD), plusTard())).toBeNull();
    expect(
      await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard()),
    ).toBeNull();
    const suivant = await commencerConnexion({ courriel: 'second@example.test', motDePasse: NOUVEAU }, plusTard());
    expect(suivant?.etape).toBe('second-facteur');
  });

  it('n’ouvre plus de session au seul mot de passe une fois le second facteur actif', async () => {
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    expect(await ouvrirSession(usagerId, options())).toBeNull();
  });

  it('le rétablissement du compte retire le défi déjà ouvert', async () => {
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    const defi = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    const lien = 'lien-de-retablissement-de-test';
    await stockage.transaction(async (d) => {
      await d.jetons.inserer({
        empreinte: empreinteJeton(lien),
        type: 'retablissement-adresse',
        usagerId,
        creeLe: MAINTENANT.toISOString(),
        expireLe: new Date(MAINTENANT.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString(),
        utiliseLe: null,
        courrielARetablir: 'second@example.test',
      });
    });
    await retablirAncienneAdresse(lien, NOUVEAU, plusTard());
    expect(await confirmerDefi(defi.defi, codeCourant(enrolement.secret, PLUS_TARD), plusTard())).toBeNull();
  });

  it('ferme les sessions ouvertes avant l’activation', async () => {
    const cree = await creerCompte(
      {
        pseudo: 'test-second',
        courriel: 'second@example.test',
        motDePasse: MOT_DE_PASSE,
        ...QUEBEC,
      },
      options(),
    );
    const enrolement = await preparerSecondFacteur(cree.usagerId, MOT_DE_PASSE, options());
    const session = await activerSecondFacteur(cree.usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    expect(await stockage.lire((d) => d.sessions.parEmpreinte(empreinteJeton(cree.jeton)))).toBeNull();
    expect((await stockage.lire((d) => d.sessions.parEmpreinte(empreinteJeton(session))))?.usagerId).toBe(
      cree.usagerId,
    );
  });

  it('bloque les codes après dix essais sur le compte, même avec un nouveau défi', async () => {
    const usagerId = await compte();
    const enrolement = await preparerSecondFacteur(usagerId, MOT_DE_PASSE, options());
    await activerSecondFacteur(usagerId, codeCourant(enrolement.secret, MAINTENANT), options());
    const defi = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (defi?.etape !== 'second-facteur') throw new Error('défi attendu');
    for (let essai = 0; essai < 10; essai++) {
      expect(await confirmerDefi(defi.defi, '000000', plusTard())).toBeNull();
    }
    const autre = await commencerConnexion({ courriel: 'second@example.test', motDePasse: MOT_DE_PASSE }, plusTard());
    if (autre?.etape !== 'second-facteur') throw new Error('défi attendu');
    expect(await confirmerDefi(autre.defi, codeCourant(enrolement.secret, PLUS_TARD), plusTard())).toBe('limite');
  });
});
