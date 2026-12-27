/**
 * Validation des entrées : redirections, pseudos, XML, Markdown, SQL interpolé, secrets d'exemple.
 */
import { readdirSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { lireConfigurationAges } from '@/lib/domain/age';
import { estSlug } from '@/lib/domain/campagnes';
import { suiteSure, validerConnexion, validerInscription, validerPseudo } from '@/lib/domain/comptes';
import { rendreMarkdown } from '@/lib/domain/markdown';
import { lireXml, xmlSansEntite } from '@/lib/domain/xml';
import { adresseDepuisEntete } from '@/lib/serveur/requete';
import { colonneDe } from '@/lib/serveur/depots/decrites';

const AGES = lireConfigurationAges({});

describe('redirection après connexion', () => {
  it('garde un chemin interne et refuse tout départ hors du site', () => {
    expect(suiteSure('/communaute?page=2')).toBe('/communaute?page=2');
    for (const piege of [
      'https://exemple.test/',
      '//exemple.test',
      '/\\exemple.test',
      '/%2f%2fexemple.test',
      '/%2F%2Fexemple.test',
      '/\t/exemple.test',
      '/mon-espace\nLocation: https://exemple.test',
      '/%00/mon-espace',
      '',
    ]) {
      expect(suiteSure(piege), piege).toBe('/mon-espace');
    }
  });
});

describe('validation des comptes', () => {
  it('refuse un pseudo, un courriel ou un mot de passe hors règle, y compris une charge XSS ou SQL', () => {
    expect(validerPseudo('<script>').ok).toBe(false);
    expect(validerPseudo("admin'--").ok).toBe(false);
    expect(validerPseudo('ab').ok).toBe(false);
    expect(validerConnexion({ courriel: "a@b.c' OR '1'='1", motDePasse: 'une phrase de passe' }).ok).toBe(false);
    const inscription = validerInscription(
      {
        pseudo: 'test-membre',
        courriel: 'pas-un-courriel',
        motDePasse: 'court',
        pays: 'CA-QC',
        naissance: '2018-01-01',
        politiqueAcceptee: false,
      },
      AGES,
      '2026-12-26',
    );
    expect(inscription.ok).toBe(false);
  });

  it('un slug de challenge n’accepte ni SQL ni chemin', () => {
    expect(estSlug('hiver-2026')).toBe(true);
    for (const slug of ["hiver';drop", '../etc', 'Hiver', 'a', 'slug avec espace', 'slug/../x']) {
      expect(estSlug(slug), slug).toBe(false);
    }
  });
});

describe('XSS et XML', () => {
  it('le Markdown d’un coach n’émet ni script ni lien javascript', () => {
    expect(rendreMarkdown('<script>alert(1)</script>')).not.toContain('<script');
    expect(rendreMarkdown('[x](javascript:alert(1))')).not.toContain('javascript:');
    expect(rendreMarkdown('**fort**')).toContain('<strong>fort</strong>');
  });

  it('un GPX ou un TCX avec DTD ou entité est refusé avant analyse', () => {
    const xxe = '<?xml version="1.0"?><!DOCTYPE foo [<!ENTITY xxe SYSTEM "file:///etc/passwd">]><gpx>&xxe;</gpx>';
    expect(xmlSansEntite(xxe)).toBe(false);
    expect(() => lireXml(xxe)).toThrow('xml refuse');
    expect(xmlSansEntite('<gpx><trk></trk></gpx>')).toBe(true);
  });
});

describe('injection SQL et secrets', () => {
  it('les noms de colonnes viennent du registre, jamais d’une saisie', () => {
    expect(colonneDe('campagneId')).toBe('campagne_id');
    expect(colonneDe('usagerId')).toBe('usager_id');
  });

  it('les dépôts PostgreSQL passent les valeurs en paramètres numérotés', () => {
    const dossier = path.join(process.cwd(), 'lib/serveur/depots');
    for (const nom of readdirSync(dossier).filter((f) => f.endsWith('.ts'))) {
      const source = readFileSync(path.join(dossier, nom), 'utf8');
      expect(source, nom).not.toMatch(/\$\{[^}]*courriel/);
      expect(source, nom).not.toMatch(/WHERE ['"`][^'"`]*\$\{(?!texte)/);
    }
  });

  it('le fichier d’exemple ne contient aucune valeur secrète', () => {
    const exemple = readFileSync(path.join(process.cwd(), '.env.example'), 'utf8');
    for (const ligne of exemple.split('\n')) {
      if (!ligne || ligne.startsWith('#')) continue;
      const egal = ligne.indexOf('=');
      if (egal < 0) continue;
      const nom = ligne.slice(0, egal);
      const valeur = ligne.slice(egal + 1);
      if (/SECRET|PASSWORD|MOT_DE_PASSE|CLE|TOKEN|DATABASE_URL|SERVICE_ROLE/.test(nom)) {
        expect(valeur, nom).toBe('');
      }
    }
  });

  it('une adresse de limitation qui n’est pas une IP est ignorée', () => {
    expect(adresseDepuisEntete('203.0.113.10')).toBe('203.0.113.10');
    expect(adresseDepuisEntete('198.51.100.1, 203.0.113.10')).toBe('203.0.113.10');
    expect(adresseDepuisEntete('2001:db8::1')).toBe('2001:db8::1');
    expect(adresseDepuisEntete('::1')).toBe('::1');
    expect(adresseDepuisEntete('::ffff:192.0.2.1')).toBe('::ffff:192.0.2.1');
    expect(adresseDepuisEntete('pas-une-ip')).toBe('inconnue');
    expect(adresseDepuisEntete('999.1.1.1')).toBe('inconnue');
    expect(adresseDepuisEntete('<script>')).toBe('inconnue');
    expect(adresseDepuisEntete('aa:bb')).toBe('inconnue');
    expect(adresseDepuisEntete('dead:beef')).toBe('inconnue');
    expect(adresseDepuisEntete('1:2:3')).toBe('inconnue');
    expect(adresseDepuisEntete(null)).toBe('inconnue');
  });
});
