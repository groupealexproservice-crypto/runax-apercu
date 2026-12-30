/** SEC-P0-A : vérifier les frontières de deux organisations dans les réponses HTTP entières, pas seulement les services. */
import { randomBytes, randomUUID } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test } from '@playwright/test';
import { POLITIQUE_VERSION } from '../../lib/domain/comptes';
import { TEXTES_CONSENTEMENT } from '../../lib/domain/consentements';
import type { RoleOrganisation } from '../../lib/domain/organisations';
import { dateDuJour } from '../../lib/domain/validation';
import { quitterOrganisation } from '../../lib/serveur/organisations';
import { DUREE_SESSION_MS, empreinteJeton, NOM_COOKIE, nouveauJeton } from '../../lib/serveur/sessions';
import { insererUsagers, usagerDeTest } from '../partages/stockages';
import { basePourHttp, demarrer } from './sec-p0a-serveur';

const EXPORT = '/mon-espace/export';
const EQUIPE = '/administration/organisations';
const ORG = '/organisations';

/** Pas de navigateur à instrumenter : inspecter la réponse entière (HTML et données RSC incorporées) et les exports JSON. */
test('SEC-P0-A organisations : cloisonnement HTTP/exports, rôles et drapeau fermé (FR/EN)', async () => {
  test.setTimeout(180_000);
  const dossier = await mkdtemp(join(tmpdir(), 'runax-org-http-'));
  let base: Awaited<ReturnType<typeof basePourHttp>> | undefined;
  let serveur: Awaited<ReturnType<typeof demarrer>> | undefined;
  try {
    base = await basePourHttp(dossier);
    const { stockage } = base;
    const maintenant = new Date();
    const instant = maintenant.toISOString();
    const suffixe = randomBytes(4).toString('hex');
    const compte = (role: string) => ({
      ...usagerDeTest(randomUUID(), `test-org-${role}-${suffixe}`, instant),
      politiqueVersion: POLITIQUE_VERSION,
    });
    const adminA = compte('admin-a');
    const gestionA = compte('gestion-a');
    const membreA = compte('membre-a');
    const ancienA = compte('ancien-a');
    const inviteA = compte('invite-a');
    const adminB = compte('admin-b');
    const tiers = compte('tiers');
    const equipe = compte('equipe');
    const comptes = [adminA, gestionA, membreA, ancienA, inviteA, adminB, tiers, equipe];
    const a = { id: randomUUID(), nom: `ORG-ALPHA-FICTIVE-${suffixe}`, creeLe: instant, fermeeLe: null };
    const b = { id: randomUUID(), nom: `ORG-BETA-FICTIVE-${suffixe}`, creeLe: instant, fermeeLe: null };
    const c = { id: randomUUID(), nom: `ORG-FERMEE-FICTIVE-${suffixe}`, creeLe: instant, fermeeLe: instant };
    const note = `BILAN-PRIVE-FICTIF-${suffixe}`;
    const jetons = new Map(comptes.map((u) => [u.id, nouveauJeton()]));
    await insererUsagers(stockage, ...comptes);
    await stockage.transaction(async (d) => {
      for (const organisation of [a, b, c]) await d.organisations.inserer(organisation);
      const appartenances: [string, string, RoleOrganisation][] = [
        [a.id, adminA.id, 'administration'],
        [a.id, gestionA.id, 'gestion'],
        [a.id, membreA.id, 'membre'],
        [a.id, ancienA.id, 'membre'],
        [b.id, adminB.id, 'administration'],
        [c.id, membreA.id, 'membre'],
      ];
      for (const [organisationId, usagerId, role] of appartenances) {
        await d.organisationMembres.inserer({ organisationId, usagerId, role, rejointLe: instant, suspenduLe: null });
      }
      await d.organisationInvitations.inserer({
        organisationId: a.id,
        usagerId: inviteA.id,
        role: 'membre',
        creeLe: instant,
        expireLe: new Date(maintenant.getTime() + 86400_000).toISOString(),
      });
      const consentement = randomUUID();
      await d.consentements.inserer({
        id: consentement,
        usagerId: membreA.id,
        type: 'recuperation',
        version: TEXTES_CONSENTEMENT.recuperation.version,
        langue: 'fr',
        accordeLe: instant,
        retireLe: null,
        causeFin: null,
      });
      await d.bilansRecuperation.enregistrer({
        athleteId: membreA.id,
        dateBilan: dateDuJour(maintenant),
        fatigue: 3,
        sommeilMin: 430,
        qualiteSommeil: 3,
        note,
        saisiLe: instant,
        affectationId: null,
        consentementId: consentement,
      });
      for (const u of comptes) {
        await d.sessions.inserer({
          usagerId: u.id,
          empreinte: empreinteJeton(jetons.get(u.id)!),
          creeLe: instant,
          expireLe: new Date(maintenant.getTime() + DUREE_SESSION_MS).toISOString(),
        });
      }
    });
    // Le vrai geste de départ produit le journal attendu : il vise la personne qui quitte.
    await quitterOrganisation(ancienA.id, a.id, { stockage });
    const env = { ...base.env, RUNAX_ADMIN_EMAILS: equipe.courriel };
    serveur = await demarrer(dossier, { ...env, RUNAX_ORGANISATIONS: 'true' });
    const lire = async (chemin: string, u: (typeof comptes)[number] | null, statut: number) => {
      if (!serveur) throw new Error('Serveur fictif absent.');
      const reponse = await fetch(serveur.baseURL + chemin, {
        redirect: 'manual',
        signal: AbortSignal.timeout(15000),
        headers: u ? { Cookie: `${NOM_COOKIE}=${jetons.get(u.id)}` } : {},
      });
      const corps = await reponse.text();
      expect(reponse.status, `${chemin} / ${u?.pseudo ?? 'anonyme'}`).toBe(statut);
      if (statut === 200 && !chemin.startsWith(EXPORT)) {
        expect(corps).toMatch(new RegExp(`<html[^>]+lang="${chemin.startsWith('/en/') ? 'en-CA' : 'fr-CA'}"`));
      }
      if (statut === 200 && u) expect(reponse.headers.get('cache-control')).toContain('no-store');
      return { corps, reponse };
    };
    const exclure = (corps: string, marques: string[]) => {
      for (const marque of marques) expect(corps.includes(marque), `donnée interdite : ${marque}`).toBe(false);
    };
    const inclure = (corps: string, marques: string[]) => {
      for (const marque of marques) expect(corps.includes(marque), `témoin positif : ${marque}`).toBe(true);
    };
    const nomsA = [a.nom, adminA.pseudo, gestionA.pseudo, membreA.pseudo, ancienA.pseudo, inviteA.pseudo];
    const nomsB = [b.nom, adminB.pseudo];
    const nomsPrives = comptes.map((u) => u.courriel);
    for (const prefixe of ['', '/en']) {
      const fiche = (id: string) => `${prefixe}${ORG}/${id}`;
      // Le simple membre ne lit que les administrateurs (et son propre pseudo dans le menu).
      const simple = (await lire(fiche(a.id), membreA, 200)).corps;
      inclure(simple, [a.nom, adminA.pseudo]);
      exclure(simple, [gestionA.pseudo, ancienA.pseudo, inviteA.pseudo, ...nomsB, note, ...nomsPrives]);
      // La gestion lit les membres et invitations, mais pas l'ancien membre dans le journal.
      const gestion = (await lire(fiche(a.id), gestionA, 200)).corps;
      inclure(gestion, [a.nom, adminA.pseudo, membreA.pseudo, inviteA.pseudo]);
      exclure(gestion, [ancienA.pseudo, ...nomsB, note, ...nomsPrives]);
      const autorise = (await lire(fiche(a.id), adminA, 200)).corps;
      inclure(autorise, nomsA);
      exclure(autorise, [...nomsB, note, ...nomsPrives]);
      const autoriseB = (await lire(fiche(b.id), adminB, 200)).corps;
      inclure(autoriseB, nomsB);
      exclure(autoriseB, [...nomsA, note, ...nomsPrives]);
      for (const u of [adminB, tiers, ancienA, inviteA, equipe]) {
        const interdit = (await lire(fiche(a.id), u, 404)).corps;
        // Le propriétaire du compte peut figurer dans le menu, jamais une donnée de l'autre organisation.
        exclure(interdit, [...nomsA.filter((marque) => marque !== u.pseudo), note, ...nomsPrives]);
      }
      exclure((await lire(fiche(b.id), adminA, 404)).corps, [...nomsB, note]);
      const anonyme = await lire(fiche(a.id), null, 307);
      expect(anonyme.reponse.headers.get('location')).toContain('/compte/connexion');
      exclure(anonyme.corps, [...nomsA, ...nomsB, note, ...nomsPrives]);
      // Une organisation fermée peut laisser son nom à un membre, jamais sa fiche ni des données aux étrangers.
      exclure((await lire(fiche(c.id), membreA, 404)).corps, [c.nom, ...nomsA.filter((s) => s !== membreA.pseudo)]);
      const liste = (await lire(prefixe + ORG, membreA, 200)).corps;
      inclure(liste, [a.nom, c.nom]);
      exclure(liste, [...nomsB, note]);
      const autreListe = (await lire(prefixe + ORG, adminB, 200)).corps;
      inclure(autreListe, [b.nom]);
      exclure(autreListe, [...nomsA, c.nom, note]);
    }
    const team = (await lire(EQUIPE, equipe, 200)).corps;
    inclure(team, [a.nom, b.nom, c.nom]);
    exclure(team, [
      ...comptes.filter((u) => u !== equipe).map((u) => u.pseudo),
      note,
      ...nomsPrives.filter((s) => s !== equipe.courriel),
    ]);
    for (const u of [adminA, gestionA, membreA, adminB, tiers]) {
      exclure((await lire(EQUIPE, u, 404)).corps, [a.nom, b.nom, c.nom, note]);
    }
    expect((await lire(EQUIPE, null, 307)).reponse.headers.get('location')).toContain('/compte/connexion');
    // L'administration n'est volontairement pas publiée en anglais. Aucun détour n'en expose les données.
    for (const u of [equipe, adminA, null]) {
      exclure((await lire('/en' + EQUIPE, u, 404)).corps, [a.nom, b.nom, c.nom, note]);
    }
    // L'export ignore l'identité et le tenant injectés dans l'URL. Les données propres constituent le témoin positif.
    const exporte = async (u: (typeof comptes)[number]) => {
      const r = await lire(`${EXPORT}?usagerId=${membreA.id}&organisationId=${a.id}`, u, 200);
      const donnees = JSON.parse(r.corps) as {
        compte: { pseudo: string };
        organisations: { membre: unknown[]; invitations: unknown[]; gestes: unknown[] };
      };
      expect(donnees.compte.pseudo).toBe(u.pseudo);
      return { donnees, corps: r.corps };
    };
    const propre = await exporte(membreA);
    inclure(propre.corps, [note, a.nom, c.nom]);
    exclure(JSON.stringify(propre.donnees.organisations), [
      adminA.pseudo,
      gestionA.pseudo,
      ancienA.pseudo,
      inviteA.pseudo,
      b.nom,
    ]);
    const autre = await exporte(adminB);
    inclure(autre.corps, [b.nom]);
    exclure(autre.corps, [...nomsA, c.nom, note]);
    for (const u of [tiers, equipe]) {
      const { donnees, corps } = await exporte(u);
      expect(donnees.organisations).toEqual({ membre: [], invitations: [], gestes: [] });
      exclure(corps, [...nomsA, ...nomsB, c.nom, note]);
    }
    expect((await lire(EXPORT, null, 401)).reponse.headers.get('cache-control')).toContain('no-store');

    // Les mêmes données persistent, mais le drapeau global est fermé. Pas de faux témoin sur une organisation inexistante.
    await serveur.fermer();
    serveur = undefined;
    serveur = await demarrer(dossier, { ...env, RUNAX_ORGANISATIONS: 'false' });
    for (const prefixe of ['', '/en']) {
      for (const u of [adminA, membreA, adminB, equipe, tiers, null]) {
        const liste = (await lire(prefixe + ORG, u, 200)).corps;
        exclure(liste, [a.nom, b.nom, c.nom, note]);
        const ferme = (await lire(`${prefixe}${ORG}/${a.id}`, u, 404)).corps;
        exclure(ferme, [a.nom, b.nom, c.nom, note]);
      }
    }
    exclure((await lire(EQUIPE, equipe, 404)).corps, [a.nom, b.nom, c.nom, note]);
    expect((await lire(EQUIPE, null, 307)).reponse.headers.get('location')).toContain('/compte/connexion');
    // Le droit d'accès à ses propres données n'est pas supprimé par fermeture de l'espace.
    inclure((await exporte(membreA)).corps, [note, a.nom, c.nom]);
    exclure((await exporte(adminB)).corps, [...nomsA, c.nom, note]);
  } finally {
    try {
      if (serveur) await serveur.fermer();
    } finally {
      try {
        if (base) await base.fermer();
      } finally {
        await rm(dossier, { recursive: true, force: true });
      }
    }
  }
});
