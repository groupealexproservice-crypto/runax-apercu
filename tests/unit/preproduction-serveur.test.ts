/**
 * Préproduction privée sur un serveur Docker existant : la pile reste fermée, bornée et sans effet sur les autres
 * applications du serveur, et ses réglages ne visent jamais runax.ca. L'essai réel est décrit dans
 * docs/preproduction/serveur-existant.md.
 */
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  controlerPile,
  LIMITE_PILE,
  PILE_SERVEUR,
  reglagesServeur,
  variablesExigees,
} from '../../scripts/preproduction-serveur.mjs';

const PILE = readFileSync(PILE_SERVEUR, 'utf8');
const OPTIONS = {
  commit: 'a'.repeat(40),
  hote: 'runax-preprod.example.test',
  reseau: 'reseau-traefik',
  resolveur: 'letsencrypt',
};

/** La pile, un passage changé. Un passage introuvable fait échouer le test plutôt que de le vider. */
function change(avant: string, apres: string): string {
  expect(PILE, avant).toContain(avant);
  return PILE.replace(avant, apres);
}

describe('pile pour un serveur existant', () => {
  it('est conforme et tient dans la limite de l’hébergeur', () => {
    expect(controlerPile(PILE)).toEqual([]);
    expect(Buffer.byteLength(PILE, 'utf8')).toBeLessThanOrEqual(LIMITE_PILE);
  });

  it.each([
    ['une construction chez l’hébergeur', change("    restart: 'no'\n", "    restart: 'no'\n    build: .\n"), /build/],
    [
      'un port ouvert',
      change('    networks: [interne]\n', "    networks: [interne]\n    ports: ['5432:5432']\n"),
      /ports/,
    ],
    [
      'la base sur le réseau partagé',
      change('    networks: [interne]\n', '    networks: [interne, traefik]\n'),
      /runax-base/,
    ],
    ['un réseau interne ouvert', change('interne: { internal: true }', 'interne: {}'), /réseau interne/],
    [
      'le site sans mot de passe',
      change('runax-preprod-discret,runax-preprod-acces\n', 'runax-preprod-discret\n'),
      /sans mot de passe/,
    ],
    [
      'les courriels sans mot de passe',
      change('runax-preprod-discret@docker,runax-preprod-acces@docker', 'runax-preprod-discret@docker'),
      /sans mot de passe/,
    ],
    ['un site que les moteurs lisent', change('middlewares: runax-preprod-discret,', 'middlewares: '), /indexer/],
    ['l’indexation demandée', change("NEXT_PUBLIC_INDEXABLE: 'false'", "NEXT_PUBLIC_INDEXABLE: 'true'"), /INDEXABLE/],
    ['un paiement ouvert', change("STRIPE_PAYMENTS_ENABLED: 'false'", "STRIPE_PAYMENTS_ENABLED: 'true'"), /STRIPE/],
    ['des courriels vers l’extérieur', change('AUTORISES: example.test', 'AUTORISES: example.com'), /AUTORISES/],
    [
      'le domaine public',
      change('https://${RUNAX_PREPROD_HOTE:?nom d’hôte de la préproduction}', 'https://runax.ca'),
      /runax\.ca/,
    ],
    ['un secret par défaut', change('${RUNAX_PREPROD_ACCES:?', '${RUNAX_PREPROD_ACCES:-'), /secret/],
    ['un nom de service courant', change('  runax-app:\n', '  app:\n'), /runax-/],
    ['un service sans limite de mémoire', change('    mem_limit: 512m\n', ''), /mem_limit/],
    ['un service laissé à la règle par défaut de Traefik', change('    labels: *cache\n', ''), /traefik\.enable/],
    [
      'un dossier du serveur',
      change('volumes: [base:/var/lib/postgresql/data]', 'volumes: [/srv/base:/var/lib/postgresql/data]'),
      /dossier/,
    ],
    ['une pile trop longue', `${PILE}${'# long\n'.repeat(400)}`, /octets/],
  ])('refuse %s', (_cas, texte, motif) => {
    expect(controlerPile(texte).join('\n')).toMatch(motif);
  });
});

describe('réglages de la pile', () => {
  it('donne toutes les variables exigées, avec des secrets neufs à chaque appel', () => {
    const premier = reglagesServeur(OPTIONS);
    const second = reglagesServeur(OPTIONS);
    expect(premier.erreurs).toEqual([]);
    expect(Object.keys(premier.variables ?? {}).sort()).toEqual(variablesExigees(PILE));
    expect(premier.motDePasse).toMatch(/^([a-z2-9]{4}-){5}[a-z2-9]{4}$/);
    expect(second.motDePasse).not.toBe(premier.motDePasse);
    expect(second.variables?.RUNAX_PREPROD_MOT_DE_PASSE_BASE).not.toBe(
      premier.variables?.RUNAX_PREPROD_MOT_DE_PASSE_BASE,
    );
  });

  it('ne met que l’empreinte du mot de passe, sans signe que Compose interpréterait', () => {
    const { variables, motDePasse } = reglagesServeur(OPTIONS);
    const empreinte = createHash('sha1')
      .update(motDePasse ?? '')
      .digest('base64');
    expect(variables?.RUNAX_PREPROD_ACCES).toBe(`runax:{SHA}${empreinte}`);
    expect(Object.values(variables ?? {}).join('\n')).not.toContain(motDePasse);
    for (const valeur of Object.values(variables ?? {})) expect(valeur).toMatch(/^[\w.:{}+/=-]+$/);
    expect(variables?.RUNAX_PREPROD_MOT_DE_PASSE_BASE).toMatch(/^[a-z2-9]{24}$/);
  });

  it.each([
    ['runax.ca', { hote: 'runax.ca' }],
    ['www.runax.ca', { hote: 'WWW.runax.ca.' }],
    ['une adresse IP', { hote: '192.0.2.10' }],
    ['une adresse complète', { hote: 'https://runax-preprod.example.test' }],
    ['un SHA court', { commit: 'afcdf3cb' }],
    ['un réseau vide', { reseau: '' }],
    ['un résolveur manquant', { resolveur: undefined }],
  ])('refuse %s', (_cas, option) => {
    const { erreurs, variables, motDePasse } = reglagesServeur({ ...OPTIONS, ...option });
    expect(erreurs).toHaveLength(1);
    expect(variables).toBeNull();
    expect(motDePasse).toBeNull();
  });
});
