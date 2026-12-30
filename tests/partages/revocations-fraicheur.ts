/**
 * Fraîcheur de l'ancre (SEC-P0-B) : au démarrage et dans la commande de contrôle, une ancre trop ancienne ferme. Les mêmes
 * scénarios sur les deux stockages. Données fictives.
 */
import { execFile } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { afterEach, describe, expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import { lireAncres, ligneAncre } from '@/lib/serveur/revocations/ancres';
import { avertissementDe } from '@/lib/serveur/revocations/avertissement';
import { deriverCles } from '@/lib/serveur/revocations/journal';
import { evaluerCopie, evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise, type ContexteRevocations } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, nomDeConfirmation, nomDEntree } from '@/lib/serveur/revocations/temoin';
import { corps, demarrerCapteur, entete } from './capteur-smtp';
import type { StockageAttaque } from './revocations-attaque';
import { exporterDonneesDe, importerDonnees } from './revocations-copie';
import { insererUsagers, usagerDeTest } from './stockages';

const MINUTE = 60_000;
const HEURE = 60 * MINUTE;
const LIMITE = 26 * HEURE;
const CLE = Buffer.alloc(32, 7);
const cles = deriverCles(CLE);
const COMPTE = 'fictif-fraicheur';
const lancer = promisify(execFile);

export function suiteFraicheur(fabrique: () => Promise<StockageAttaque>): void {
  describe('fraîcheur de l’ancre', () => {
    // Test rouge de docs/operations/sec-audit-ancre-orpheline-2027.md, assertions inchangées. L'ancre périmée n'y a que deux
    // minutes : la limite est donc réglée à une minute.
    it('démarrage devrait refuser la copie non marquée si témoin et confirmations reviennent en arrière et ancre est ancienne', async () => {
      const source = await fabrique();
      const copie = await fabrique();
      const dossier = await mkdtemp(join(tmpdir(), 'runax-ancre-fictive-'));
      try {
        let maintenant = new Date('2026-12-20T10:00:00.000Z');
        const temoin = creerTemoinDossier(dossier, cles);
        const lignes: string[] = [];
        const journal = { info: (s: string) => lignes.push(s), error: () => undefined, warn: () => undefined };
        const base = creerStockageJournalise(source.stockage, { cles, temoin, horloge: () => maintenant, journal });
        await insererUsagers(base, usagerDeTest('fictif-ancre'));
        await accorderConsentement('fictif-ancre', 'sante', 'fr', { stockage: base, maintenant });
        await base.battre();
        await importerDonnees(copie.stockage, await exporterDonneesDe(source.stockage));
        maintenant = new Date('2026-12-20T10:01:00.000Z');
        await retirerConsentement('fictif-ancre', 'sante', { stockage: base, maintenant });
        maintenant = new Date('2026-12-20T10:02:00.000Z');
        await base.battre({ force: true });
        const { ancres } = lireAncres(lignes.join('\n'));
        const [perimee, aJour] = [ancres[0]!, ancres.at(-1)!];
        expect([perimee.numero, aJour.numero]).toEqual([1, 3]);
        for (const numero of [2, 3]) {
          await rm(join(dossier, nomDEntree(numero)));
          await rm(join(dossier, nomDeConfirmation(numero)));
        }
        const lecture = await creerTemoinDossier(dossier, cles).toutLire();
        expect(lecture.entrees).toHaveLength(1);
        expect(lecture.confirme).toBe(1);
        const preuve = await evaluerPreuve(copie.stockage, lecture, [perimee], cles, maintenant.toISOString());
        expect(preuve).toMatchObject({ complete: false, prouveJusquA: perimee.le });
        const refuserAvec = async (ancre: typeof aJour) => {
          const codes: number[] = [];
          await verifierRevocationsAuDemarrage(
            () =>
              creerStockageJournalise(copie.stockage, {
                cles,
                ancre,
                ageMaxAncreMs: MINUTE,
                temoin: creerTemoinDossier(dossier, cles),
                horloge: () => maintenant,
                premiereActivation: false,
                journal,
              }),
            (code) => codes.push(code),
            journal,
          );
          return codes;
        };
        expect(await refuserAvec(aJour)).toEqual([1]);
        expect(await refuserAvec(perimee)).toEqual([1]);
      } finally {
        await source.fermer();
        await copie.fermer();
        await rm(dossier, { recursive: true, force: true });
      }
    });
  });

  describe('limite, horloge, activation et arrêt long', () => {
    const aFermer: (() => Promise<unknown>)[] = [];
    let base: StockageAttaque;
    let copie: StockageAttaque;
    let dossier: string;
    let heure: number;
    let lignes: string[];
    const journal = {
      info: (ligne: string) => void lignes.push(ligne),
      error: () => undefined,
      warn: () => undefined,
    };
    /** Un processus neuf, avec les exigences de l'application (depots/index.ts). */
    const ouvrir = (options: Partial<ContexteRevocations> = {}, dessous = base) =>
      creerStockageJournalise(dessous.stockage, {
        cles,
        temoin: creerTemoinDossier(dossier, cles),
        horloge: () => new Date(heure),
        journal,
        premiereActivation: false,
        ancreExigee: true,
        ...options,
      });
    /** Ce que le vrai contrôle du démarrage écrit en s'arrêtant, ou null s'il démarre. */
    const demarrer = async (options: Partial<ContexteRevocations> = {}, dessous = base): Promise<string | null> => {
      const refus: string[] = [];
      const codes: number[] = [];
      await verifierRevocationsAuDemarrage(
        () => ouvrir(options, dessous),
        (code) => void codes.push(code),
        { error: (ligne: string) => void refus.push(ligne), warn: () => undefined },
      );
      expect(codes).toEqual(refus.length > 0 ? [1] : []);
      return refus.length > 0 ? refus.join().replace('[démarrage] Journal des révocations refusé : ', '') : null;
    };
    const ancres = () => lireAncres(lignes.join('\n')).ancres;
    const perimee = (le: string) => `ancre périmée : les retraits faits après ${le} sont inconnus.`;
    const nombre = (dessous = base) => dessous.stockage.lire((d) => d.revocations.compter());
    const accords = async (dessous: StockageAttaque) =>
      (await dessous.stockage.lire((d) => d.consentements.de(COMPTE))).filter((c) => c.retireLe === null).length;

    /** Ouverture (1), copie, retrait dix minutes après (2), battement une heure après (3) : l'heure est celle du battement. */
    const installer = async (debut = Date.parse('2026-12-20T10:00:00.000Z')) => {
      [base, copie] = [await fabrique(), await fabrique()];
      dossier = await mkdtemp(join(tmpdir(), 'runax-fraicheur-'));
      aFermer.push(base.fermer, copie.fermer, () => rm(dossier, { recursive: true, force: true }));
      lignes = [];
      heure = debut;
      const service = ouvrir({ premiereActivation: true });
      const maintenant = () => new Date(heure);
      await insererUsagers(service, usagerDeTest(COMPTE));
      await accorderConsentement(COMPTE, 'sante', 'fr', { stockage: service, maintenant: maintenant() });
      await service.battre();
      await importerDonnees(copie.stockage, await exporterDonneesDe(base.stockage));
      heure += 10 * MINUTE;
      await retirerConsentement(COMPTE, 'sante', { stockage: service, maintenant: maintenant() });
      heure += 50 * MINUTE;
      await service.battre();
      expect(ancres().map((a) => a.numero)).toEqual([1, 3]);
      return service;
    };
    /** Le témoin revient où en est la copie, confirmations comprises : les deux concordent, un retrait a disparu. */
    const ramenerTemoin = async () => {
      for (const numero of [2, 3]) {
        await rm(join(dossier, nomDEntree(numero)));
        await rm(join(dossier, nomDeConfirmation(numero)));
      }
    };
    afterEach(async () => {
      for (const fermer of aFermer.splice(0)) await fermer();
    });

    it('à la limite, ouvert et prouvé jusqu’à l’ancre seulement ; un instant après, périmée, même si tout concorde', async () => {
      const service = await installer();
      const ancre = ancres().at(-1)!;
      heure += LIMITE;
      expect(await demarrer({ ancre })).toBeNull();
      expect(await ouvrir({ ancre }).examiner()).toEqual({
        refus: null,
        prouveJusquA: ancre.le,
        demarrageJusquA: new Date(heure).toISOString(),
      });
      heure += 1;
      expect(await demarrer({ ancre })).toBe(perimee(ancre.le));
      expect(await ouvrir({ ancre }).examiner()).toEqual({
        refus: perimee(ancre.le),
        prouveJusquA: null,
        demarrageJusquA: null,
      });
      // Un retrait en cours chez une instance voisine ne fait pas passer une ancre périmée.
      expect(await ouvrir({ ancre }).controler({ enCoursAccepte: true })).toBe(perimee(ancre.le));
      // Le service tournait : sa dernière ligne suffit.
      await service.battre();
      expect(await demarrer({ ancre: ancres().at(-1)! })).toBeNull();
    });

    it('ancre qui expire pendant que le service tourne : averti dans la dernière heure, le site reste ouvert, son redémarrage est refusé', async () => {
      const service = await installer();
      const ancre = ancres().at(-1)!;
      const echeance = Date.parse(ancre.le) + LIMITE;
      const avis = async (options: Partial<ContexteRevocations> = { ancre }) =>
        avertissementDe(await ouvrir(options).examiner(), new Date(heure));

      // Reportée chaque jour à la même heure, l'ancre a 25 heures au report suivant : rien à dire jusque-là.
      heure = echeance - HEURE - 1;
      expect(await avis()).toBeNull();
      heure = echeance - HEURE;
      const avant = (await avis())!;
      expect(avant.sujet.replace(/\u00a0/g, ' ')).toBe('RUNAX : ancre à reporter avant le 21 décembre 2026 à 08 h 00');
      expect(avant.texte).toContain('RUNAX_REVOCATIONS_ANCRE');
      heure = echeance;
      expect((await avis())!.sujet).toBe(avant.sujet);
      heure += 1;
      const apres = (await avis())!;
      expect(apres.sujet).toBe('RUNAX : le prochain démarrage sera refusé');
      expect(apres.texte).toContain(perimee(ancre.le));
      // Ni l'empreinte de l'ancre, ni un compte.
      for (const { texte } of [avant, apres])
        for (const tu of [ancre.empreinte, COMPTE]) expect(texte).not.toContain(tu);

      // Le service, lui, sert toujours, et note encore les retraits.
      const options = { stockage: service, maintenant: new Date(heure) };
      await accorderConsentement(COMPTE, 'sante', 'fr', options);
      await retirerConsentement(COMPTE, 'sante', options);
      expect([await accords(base), await service.battre()]).toEqual([0, true]);
      expect(await demarrer({ ancre })).toBe(perimee(ancre.le));
      // La ligne qu'il vient d'écrire, reportée : le démarrage est accepté, et l'avertissement cesse.
      const aJour = ancres().at(-1)!;
      expect(await demarrer({ ancre: aJour })).toBeNull();
      expect(await avis({ ancre: aJour })).toBeNull();
    });

    it('première activation sans ancre : averti dès l’ouverture ; journal non exigé : jamais', async () => {
      await installer();
      const avis = async (options: Partial<ContexteRevocations>) =>
        avertissementDe(await ouvrir(options).examiner(), new Date(heure));
      const sansAncre = (await avis({ premiereActivation: true }))!;
      expect(sansAncre.sujet).toBe('RUNAX : aucune ancre dans les réglages');
      expect(sansAncre.texte).toContain('RUNAX_REVOCATIONS_ANCRE');
      expect((await avis({}))!.sujet).toBe('RUNAX : le prochain démarrage sera refusé');
    });

    it('service très actif : des retraits plus rapprochés qu’un battement n’empêchent pas une ancre par heure', async () => {
      const service = await installer();
      const avant = ancres().length;
      for (let tour = 1; tour <= 30; tour += 1) {
        heure += 10 * MINUTE;
        if (tour % 4 === 0) {
          const options = { stockage: service, maintenant: new Date(heure) };
          await accorderConsentement(COMPTE, 'sante', 'fr', options);
          await retirerConsentement(COMPTE, 'sante', options);
        }
        await service.battre();
      }
      expect(ancres().length - avant).toBe(5);
      expect(await demarrer({ ancre: ancres().at(-1)! })).toBeNull();
    });

    it('LIMITE · base et témoin ramenés ensemble, ancre de moins de 26 heures : ouvert, et l’accord retiré est de retour', async () => {
      await installer();
      await ramenerTemoin();
      const [vieille, derniere] = [ancres()[0]!, ancres().at(-1)!];
      expect([await accords(base), await accords(copie)]).toEqual([0, 1]);
      expect(await demarrer({ ancre: vieille }, copie)).toBeNull();
      // Rien ne le voit ; le contrôle dit seulement jusqu'où il prouve. La dernière ligne du serveur, gardée ailleurs, ferme.
      expect((await ouvrir({ ancre: vieille }, copie).examiner()).prouveJusquA).toBe(vieille.le);
      expect(await demarrer({ ancre: derniere }, copie)).toContain('l’ancre 3 des réglages manque à la base');
      // Après coup, la routine du jour le montre : une ligne déjà écrite par le serveur manque au témoin.
      await ouvrir({ ancre: vieille }, copie).battre({ force: true });
      const lecture = await creerTemoinDossier(dossier, cles).toutLire();
      expect(evaluerCopie(lecture, ancres(), cles, new Date(heure)).motifs).toEqual(['ancre 3 : non retrouvée']);
      // Passé la limite, la même copie est refusée sans que personne n'ait rien vu.
      heure = Date.parse(vieille.le) + LIMITE + 1;
      expect(await demarrer({ ancre: vieille }, copie)).toBe(perimee(vieille.le));
    });

    it('la date vient de l’entrée signée : une vieille ancre au texte redaté est refusée', async () => {
      await installer();
      const ancre = ancres()[0]!;
      heure += LIMITE;
      const redatee = { ...ancre, le: new Date(heure - MINUTE).toISOString() };
      expect(await demarrer({ ancre: redatee })).toContain('l’ancre 1 des réglages manque à la base');
      expect(await demarrer({ ancre })).toBe(perimee(ancre.le));
    });

    it('horloge reculée, en avance ou illisible : un doute, fermé', async () => {
      const service = await installer();
      const [premiere, ancre] = [ancres()[0]!, ancres().at(-1)!];
      const fin = heure;
      // La première ancre paraîtrait fraîche à cette heure-là : la dernière entrée, elle, vient du futur.
      heure = fin - 30 * MINUTE;
      for (const a of [premiere, ancre]) expect(await demarrer({ ancre: a })).toContain('horloge reculée');
      heure = Date.parse(premiere.le) - 1;
      expect(await demarrer({ ancre: premiere })).toContain('horloge reculée');
      heure = Number.NaN;
      expect(await demarrer({ ancre })).not.toBeNull();
      // Une horloge en avance a daté le journal plus loin que l'heure vraie : fermé jusqu'à cette heure-là.
      heure = fin + 3 * HEURE;
      await service.battre();
      heure = fin + HEURE;
      const enAvance = ancres().at(-1)!;
      expect(await demarrer({ ancre: enAvance })).toContain('dans le futur');
      // Un retrait fait à l'heure juste ne lève pas le doute : le journal ne recule jamais, il garde la date la plus tardive.
      const options = { stockage: service, maintenant: new Date(heure) };
      await accorderConsentement(COMPTE, 'sante', 'fr', options);
      await retirerConsentement(COMPTE, 'sante', options);
      for (const a of [ancre, enAvance]) expect(await demarrer({ ancre: a })).toContain('dans le futur');
      heure = fin + 3 * HEURE;
      expect(await demarrer({ ancre: enAvance })).toBeNull();
    });

    it('sans ancre : seul le journal que l’activation vient d’ouvrir démarre ; redater l’activation n’est pas une reprise', async () => {
      await installer();
      const sansAncre = 'aucune ancre dans les réglages : rien ne prouve que ce journal est à jour.';
      expect(await demarrer({ premiereActivation: true })).toBeNull();
      expect((await ouvrir({ premiereActivation: true }).examiner()).prouveJusquA).toBeNull();
      expect(await demarrer()).toBe(sansAncre);
      heure += LIMITE;
      expect(await demarrer({ premiereActivation: true })).toBe(sansAncre);
      // Et une ancre, même fraîche, n'ouvre jamais un journal : base et témoin vides restent fermés.
      const ancre = ancres().at(-1)!;
      await base.stockage.transaction((d) => d.revocations.supprimer({ numero: { min: 1 } }));
      await rm(dossier, { recursive: true });
      dossier = await mkdtemp(join(tmpdir(), 'runax-fraicheur-'));
      aFermer.push(() => rm(dossier, { recursive: true, force: true }));
      expect(await demarrer({ ancre, premiereActivation: true })).toContain('manque à la base');
      expect(await ouvrir({ ancre }).daterApresArret(new Date(heure - HEURE))).toContain('manque à la base');
      expect(await nombre()).toBe(0);
    });

    it('arrêt de trois jours : une personne déclare l’heure, le journal est daté, la nouvelle ancre ouvre', async () => {
      await installer();
      const ancre = ancres().at(-1)!;
      const arret = new Date(heure + 20 * MINUTE);
      heure += 72 * HEURE;
      expect(await demarrer({ ancre })).toBe(perimee(ancre.le));
      expect(await ouvrir({ ancre }).daterApresArret(arret)).toBeNull();
      const nouvelle = ancres().at(-1)!;
      expect(nouvelle).toMatchObject({ numero: 4, le: new Date(heure).toISOString() });
      expect(await demarrer({ ancre: nouvelle })).toBeNull();
      // L'ancienne reste périmée : le geste ne change pas les réglages à la place de la personne.
      expect(await demarrer({ ancre })).toBe(perimee(ancre.le));
    });

    it('arrêt long mal déclaré, ou base ramenée en arrière : refusé, et rien n’est écrit', async () => {
      await installer();
      const [premiere, ancre] = [ancres()[0]!, ancres().at(-1)!];
      const fin = heure;
      heure += 72 * HEURE;
      const dater = (arret: number, options: Partial<ContexteRevocations> = { ancre }, dessous = base) =>
        ouvrir(options, dessous).daterApresArret(new Date(arret));
      expect(await dater(fin - MINUTE)).toContain('après l’arrêt déclaré');
      expect(await dater(heure + 1)).toBe('l’heure d’arrêt est illisible ou future.');
      expect(await dater(Number.NaN)).toBe('l’heure d’arrêt est illisible ou future.');
      expect(await dater(fin, {})).toContain('aucune ancre dans les réglages');
      expect(await dater(fin, { ancre: { ...ancre, empreinte: 'f'.repeat(64) } })).toContain('manque à la base');
      // Un service qui tournait encore à cette heure-là aurait battu.
      expect(await dater(fin + 2 * HEURE + 1)).toContain('plus de deux heures avant l’arrêt déclaré');
      expect(await dater(fin + LIMITE + 1)).not.toBeNull();
      const muet = { ...creerTemoinDossier(dossier, cles), toutLire: () => Promise.reject(new Error('débranché')) };
      expect(await dater(fin, { ancre, temoin: muet })).toBe('témoin des révocations injoignable.');
      expect(await nombre()).toBe(3);
      // Base et témoin de 10 h 00, arrêt lu chez l'hébergeur à 13 h 00 : la dernière entrée trahit l'écart.
      await ramenerTemoin();
      expect(await dater(fin + 2 * HEURE, { ancre: premiere }, copie)).toContain('plus de deux heures avant');
      expect(await nombre(copie)).toBe(1);
    });

    /** La vraie commande, avec la vraie composition et les vrais réglages. */
    const commande = async (ancre: string, args: string[], env: Record<string, string> = {}) => {
      const { code, stdout, stderr } = await lancer(
        process.execPath,
        ['--import', './scripts/chargeur-ts.mjs', 'scripts/revocations.ts', ...args],
        {
          env: {
            ...process.env,
            ...base.acces,
            RUNAX_REVOCATIONS_CLE: CLE.toString('base64'),
            RUNAX_REVOCATIONS_DOSSIER: dossier,
            RUNAX_REVOCATIONS_ANCRE: ancre,
            ...env,
          },
        },
      ).then(
        (sortie) => ({ ...sortie, code: 0 }),
        (echec: { code: number; stdout: string; stderr: string }) => echec,
      );
      const texte = stdout + stderr;
      for (const secret of [CLE.toString('base64'), dossier, COMPTE]) expect(texte).not.toContain(secret);
      return { code, texte };
    };

    it('la vraie commande, planifiée : le courriel part à l’équipe ; un envoi impossible se voit au code', async () => {
      // Il reste une demi-heure à l'ancre.
      await installer(Date.now() - 26.5 * HEURE);
      const ligne = ligneAncre(ancres().at(-1)!);
      const echeance = new Date(heure + LIMITE).toISOString();
      const capteur = await demarrerCapteur();
      aFermer.push(capteur.fermer);
      const smtp = {
        RUNAX_COURRIEL_MODE: 'smtp',
        RUNAX_SMTP_HOTE: '127.0.0.1',
        RUNAX_SMTP_PORT: String(capteur.port),
        RUNAX_SMTP_SECURITE: 'aucune',
        RUNAX_COURRIEL_DOMAINES_AUTORISES: 'example.test',
        RUNAX_SAUVEGARDE_ALERTE_COURRIEL: 'alertes@example.test',
      };
      const heures = (nombre: number) => ({ RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES: String(nombre) });

      const avant = await commande(ligne, ['etat', '--alerter', '--toutes-les', '15'], smtp);
      expect(avant).toMatchObject({ code: 0, texte: expect.stringContaining('La base et son témoin concordent.') });
      expect(avant.texte).toContain(`Démarrage accepté jusqu’à ${echeance} avec cette ancre.`);
      expect(avant.texte).toContain('Avertissement envoyé à l’équipe.');
      const apres = await commande(ligne, ['etat', '--alerter'], { ...smtp, ...heures(25) });
      expect(apres).toMatchObject({ code: 1, texte: expect.stringContaining('Refus : ancre périmée') });
      expect(capteur.recus.map((m) => m.pour)).toEqual([['alertes@example.test'], ['alertes@example.test']]);
      expect(entete(capteur.recus[0]!.brut, 'Subject')).toContain('ancre à reporter avant le');
      expect(entete(capteur.recus[1]!.brut, 'Subject')).toContain('le prochain démarrage sera refusé');
      expect(corps(capteur.recus[1]!.brut)).toContain('ancre périmée');

      const [loin, simple, sansAdresse, console_, muet] = await Promise.all([
        commande(ligne, ['etat', '--alerter'], { ...smtp, ...heures(72) }),
        commande(ligne, ['etat'], smtp),
        commande(ligne, ['etat', '--alerter'], { ...smtp, RUNAX_SAUVEGARDE_ALERTE_COURRIEL: '' }),
        commande(ligne, ['etat', '--alerter'], { ...smtp, RUNAX_COURRIEL_MODE: 'console' }),
        commande(ligne, ['etat', '--alerter'], { ...smtp, RUNAX_SMTP_PORT: '1' }),
      ]);
      for (const { code, texte } of [loin!, simple!])
        expect([code, texte.includes('Avertissement')]).toEqual([0, false]);
      expect(sansAdresse).toMatchObject({
        code: 1,
        texte: expect.stringContaining('Avertissement non envoyé : RUNAX_SAUVEGARDE_ALERTE_COURRIEL est absente.'),
      });
      expect(console_).toMatchObject({ code: 1, texte: expect.stringContaining('rien ne part en mode console') });
      expect(muet).toMatchObject({ code: 1, texte: expect.stringContaining('Avertissement non envoyé') });

      // À côté d'un serveur qui écrit : le retrait est au témoin, sa transaction n'est pas encore validée. Ce n'est pas une alerte.
      await base.stockage.transaction((d) => d.revocations.supprimer({ numero: { min: 3 } }));
      await rm(join(dossier, nomDeConfirmation(3)));
      const premiere = ligneAncre(ancres()[0]!);
      const [pendant, seul] = await Promise.all([
        commande(premiere, ['etat', '--alerter'], { ...smtp, ...heures(72) }),
        commande(premiere, ['etat'], { ...smtp, ...heures(72) }),
      ]);
      expect(pendant).toMatchObject({ code: 0, texte: expect.not.stringContaining('Avertissement') });
      expect(seul).toMatchObject({ code: 1, texte: expect.stringContaining('base plus ancienne que son témoin') });
      expect(capteur.recus).toHaveLength(2);

      // Une cadence impossible ou sans --alerter se refuse à l'installation, au lieu de se taire ensuite.
      const [impossible, orpheline] = await Promise.all([
        commande(ligne, ['etat', '--alerter', '--toutes-les', '7'], smtp),
        commande(ligne, ['etat', '--toutes-les', '15'], smtp),
      ]);
      expect(impossible).toMatchObject({ code: 1, texte: expect.stringContaining('Indiquez --toutes-les 5, 10, 15') });
      expect(orpheline).toMatchObject({ code: 1, texte: expect.stringContaining('--toutes-les va avec --alerter.') });
      expect(capteur.recus).toHaveLength(2);

      // Une ligne coupée au collage : le prochain démarrage la refusera aussi.
      const coupee = await commande(ligne.slice(0, 60), ['etat', '--alerter'], smtp);
      expect(coupee).toMatchObject({
        code: 1,
        texte: expect.stringContaining('Refus : RUNAX_REVOCATIONS_ANCRE est une'),
      });
      expect(entete(capteur.recus[2]!.brut, 'Subject')).toContain('le prochain démarrage sera refusé');
      expect(corps(capteur.recus[2]!.brut)).toContain('RUNAX_REVOCATIONS_ANCRE est une ligne');
    }, 60_000);

    it('la vraie commande et la vraie composition : ancre exigée, limite réglée, arrêt long', async () => {
      await installer(Date.now() - 31 * HEURE);
      const arret = new Date(heure).toISOString();
      const vieille = ligneAncre(ancres().at(-1)!);
      const refusee = await commande(vieille, ['etat']);
      expect(refusee).toMatchObject({ code: 1, texte: expect.stringContaining(perimee(arret)) });
      expect(refusee.texte).not.toContain('concordent');
      expect(await commande('', ['etat'])).toMatchObject({ code: 1, texte: expect.stringContaining('aucune ancre') });
      const large = await commande(vieille, ['etat'], { RUNAX_REVOCATIONS_ANCRE_AGE_MAX_HEURES: '72' });
      expect(large).toMatchObject({ code: 0, texte: expect.stringContaining(`Retraits prouvés jusqu’à ${arret}`) });

      expect((await commande(vieille, ['apres-arret', '--depuis', 'hier'])).code).toBe(1);
      expect((await commande(vieille, ['apres-arret'])).code).toBe(1);
      expect(await nombre()).toBe(3);
      const datee = await commande(vieille, ['apres-arret', '--depuis', arret]);
      expect(datee).toMatchObject({ code: 0, texte: expect.stringContaining('Journal daté') });
      const [nouvelle] = lireAncres(datee.texte).ancres;
      expect(nouvelle?.numero).toBe(4);
      const ouverte = await commande(ligneAncre(nouvelle!), ['etat']);
      expect(ouverte).toMatchObject({ code: 0, texte: expect.stringContaining('La base et son témoin concordent.') });
      expect(ouverte.texte).toContain('Après, il peut en manquer.');
    }, 60_000);
  });
}
