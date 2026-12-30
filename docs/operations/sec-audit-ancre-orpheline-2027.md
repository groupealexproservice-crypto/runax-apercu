# Audit de la reprise des accords et de la borne indépendante (29 décembre 2026)

**Base rapprochée :** `a3730923cdaa91b253b8eba18b636bfb1eba8b53` (dont `ffdc000e`, migration 0039 et correctif scientifique). Aucune modification du journal durable ni des migrations. Comptes, clés, heures, bases et témoins exclusivement fictifs, jetables.

## SEC-ACCORD-ORPHELINE-PARITE

Le lot Codex teste le renouvellement normal et l'application d'une entrée orpheline en quarantaine. Un autre chemin est l'interruption entre l'écriture d'une entrée au témoin et la validation de la transaction alors que la base reste en service. Le serveur adopte le lot par `resoudre()` et ferme l'ancien accord sans en inventer un nouveau. Le normaliseur JSON, exécuté lors des lectures/transactions, supprimait alors les bilans, les messages et alertes santé lorsque plus aucun accord actif n'existait.

Le nouveau banc partagé reproduit la coupure par une transaction annulée après son action (et donc après l'inscription au témoin) et passe par le vrai mécanisme de reprise. Deux cas sur JSON étaient rouges avant la correction : clé fixe et rotation K1 → K2. Le bilan du propriétaire est passé de 1 à 0, l'export ne contient plus la note. Les restrictions du coach restent effectives.

Correction locale : le normaliseur JSON garde les données si le dernier accord récupération **fermé** porte une cause connue de renouvellement, comme PostgreSQL qui ne purge pas à la lecture. L'ordre d'insertion enregistré, conservé par le transfert de données, prévaut sur les dates (l'horloge peut reculer). Un ancien renouvellement ne masque pas une fermeture plus récente par retrait explicite ou de cause inconnue. La purge héritée sans accord ni renouvellement prouvé n'est pas étendue. Les voies métier de retrait explicite ne changent pas. Le coach exige toujours l'accord en cours et son identifiant.

Tests : `npm test -- tests/unit/accord-orphelin-parite.test.ts tests/unit/protection-donnees.test.ts tests/unit/coexistence-charge-reprise.test.ts tests/unit/revocations-echeance.test.ts tests/unit/migration.test.ts` (172/172). Le banc partagé couvre conservation du bilan et de la note dans l'export, écriture ultérieure, absence d'accès coach, acceptation ultérieure avec nouvel identifiant, puis retrait explicite et purge prévue **sur données fictives seulement**. Trois cas de normalisation couvrent la cause finale renouvellement, retrait et inconnue, après un accord antérieur fermé. PostgreSQL doit jouer les mêmes deux scénarios d'interruption via `tests/postgres/accord-orphelin-parite.test.ts`, sans exclusion lorsque `RUNAX_EXIGER_POSTGRES=1`.

## SEC-P0-B — limite de l'ancre périmée au vrai point d'entrée de démarrage

**Suite donnée le 29 décembre 2026 : fermé au-delà de la limite, ouvert à l'intérieur.** Une ancre trop vieille ferme maintenant le
démarrage. Le test ci-dessous est joué sur JSON et PostgreSQL (`tests/partages/revocations-fraicheur.ts`), avec ses assertions inchangées :
rouge avant (attendu `[1]`, obtenu `[]`), vert après. Son ancre n'a que deux minutes ; la limite y est donc réglée à une minute. Avec les 26
heures par défaut, **ce scénario précis s'ouvre encore** : un second test (« LIMITE ») le montre. Ce qui reste demande un support
extérieur : `sec-p0b-journal-revocations.md`, « Ce qu'il ne garantit pas », n° 7. Le texte qui suit est celui de l'audit.

Ce constat est indépendant du correctif précédent et **n'est pas résolu**. Sur JSON de test, la preuve indépendante n°1 date de 10 h. Un retrait est confirmé à 10 h 01 (n°2), puis le battement n°3 est ancré à 10 h 02. La base est ramenée à l'état n°1 hors procédure de restauration marquée ; le témoin et ses confirmations sont aussi tronqués au n°1. Le contrôle de preuve annonce correctement `complete: false` et une borne de 10 h. Au point d'entrée `verifierRevocationsAuDemarrage`, l'ancre n°3 actuelle produit un arrêt de code 1 ; l'ancre n°1 périmée laisse passer (aucun code d'arrêt). Cela ne prouve aucun rétablissement effectif en environnement réel, mais interdit de prétendre à un démarrage sûr dans cette situation.

Le contrôle existant `revocations-echeance` documente déjà la limite de `controler`. Cette recette supplémentaire passe par le véritable point d'entrée de contrôle de démarrage, avec une vraie écriture et troncature de fichiers de témoin temporaires. L'échec est attendu **pour caractériser le risque**, pas pour déclarer une réussite ni pour être intégré en permanence aux suites en CI.

Reproduction : dans une copie détachée et isolée du dépôt sur le SHA ci-dessus (ou le présent lot), créer temporairement `tests/unit/verification-ancre-red-local.test.ts` à partir du code ci-dessous. Exécuter `npm test -- tests/unit/verification-ancre-red-local.test.ts`. Résultat observé : 1/1 rouge, dernière assertion, attendu `[1]`, obtenu `[]`; l'assertion précédente avec ancre actuelle passe. Ne pas publier ce fichier temporaire comme test de réussite, ne pas inverser l'assertion. Aucun environnement réel ne doit être visé.

```ts
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, it } from 'vitest';
import { accorderConsentement, retirerConsentement } from '@/lib/serveur/consentements';
import { verifierRevocationsAuDemarrage } from '@/lib/serveur/demarrage';
import { lireAncres } from '@/lib/serveur/revocations/ancres';
import { deriverCles } from '@/lib/serveur/revocations/journal';
import { evaluerPreuve } from '@/lib/serveur/revocations/preuve';
import { creerStockageJournalise } from '@/lib/serveur/revocations/stockage';
import { creerTemoinDossier, nomDeConfirmation, nomDEntree } from '@/lib/serveur/revocations/temoin';
import { exporterDonneesDe, importerDonnees } from '../partages/revocations-copie';
import { insererUsagers, stockageJsonDeTest, usagerDeTest } from '../partages/stockages';

it('démarrage devrait refuser la copie non marquée si témoin et confirmations reviennent en arrière et ancre est ancienne', async () => {
  const source = await stockageJsonDeTest();
  const copie = await stockageJsonDeTest();
  const dossier = await mkdtemp(join(tmpdir(), 'runax-ancre-fictive-'));
  try {
    let maintenant = new Date('2026-12-20T10:00:00.000Z');
    const cles = deriverCles(Buffer.alloc(32, 7));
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
```

Une correction logicielle peut limiter la fenêtre d'exposition avec une condition de fraîcheur explicitement définie et testée, et refuser un démarrage lorsque la preuve indépendante n'est pas suffisamment récente. Mais une base, un témoin et un point de contrôle ramenés ensemble au même état valide ancien sont indistinguables de cet état historique avec ces seules données ; une signature ou une rotation de clé ne fournit pas la preuve de ce qui a disparu depuis. Il faut un support de preuve réellement indépendant, un point de contrôle attesté qui ne revient pas en arrière avec la base et une procédure de restauration laissant toute copie en quarantaine. Aucune durée ni disponibilité opérationnelle n'est présumée. SEC-P0-B et SEC-P0-A restent ouverts, aucune activation ni décision GO.
