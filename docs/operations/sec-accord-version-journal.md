# SEC-ACCORD-VERSION-JOURNAL

Le candidat `5b98d16e8b76d4e35152fa5f3dbb42932db35626` ferme l’ancien accord lorsqu’un athlète accepte la version en
cours. La base conserve l’identifiant précédent et la date de fermeture. Le témoin fictif confirme le retrait explicite
du nouvel accord. Il ne reçoit aucune entrée autonome lors du renouvellement. [Contrat de preuve demandé](https://github.com/groupealexproservice-crypto/runax-apercu/issues/46#issuecomment-8160323895)

## Preuve sur les deux stockages

Le scénario utilise des comptes et des bilans fictifs. Il prend une sauvegarde chiffrée après que la fixture a marqué le
texte de l’ancien accord comme remplacé. Il teste le renouvellement à la même heure que la dernière activité et avec une
heure de recul. Dans les deux cas, le nouvel accord prend l’heure de l’acceptation et un identifiant distinct. Une
transaction annulée laisse les accords et le témoin dans leur état précédent. Répéter le renouvellement, même dans
l’autre langue, conserve le même identifiant et la même preuve.

Le propriétaire retrouve ses anciens bilans. Le coach ne retrouve pas leur sommeil, leurs alertes ni leur message dans
le fil et l’export. Un nouveau bilan est lisible selon le nouvel accord. Le retrait explicite enlève ces accès et le
témoin confirme son entrée. Un compte tiers est isolé. La copie antérieure restaurée conserve les anciens bilans. Les
accès applicatifs restent fermés avant et après la fermeture conservatrice sur la copie. La source et la preuve du
témoin restent inchangées par la restauration.

```sh
npm test -- tests/unit/coexistence-charge-reprise.test.ts -t 'frontière entre renouvellement'
npm run test:postgres -- tests/postgres/coexistence-charge-reprise.test.ts -t 'frontière entre renouvellement'
```

Le second appel utilise `RUNAX_TEST_DATABASE_URL` sur un PostgreSQL local jetable et les outils PostgreSQL 16 de
sauvegarde. Avec `RUNAX_TEST_PREUVE_RENOUVELLEMENT=1`, le contrôle de preuve autonome attendu est rouge sur les deux
stockages. Les autres assertions du scénario continuent de s’exécuter. Le dossier du témoin est temporaire.

## Delta à valider avec Claude SEC

À la fermeture de l’ancien identifiant, émettre dans la même transaction une preuve de remplacement distincte du
retrait explicite. Le témoin doit pouvoir en confirmer la cause et le compte concerné. La reprise doit appliquer la
fermeture à l’ancien identifiant en conservant le contenu antérieur du propriétaire et en laissant la copie en
quarantaine. Le retrait explicite conserve ses règles de purge actuelles. Le renouvellement répété et le rollback
n’ajoutent aucune preuve. Il faut valider le format durable et sa compatibilité avec les entrées déjà écrites avant de
choisir le delta de code. Le banc ne modifie ni la politique de consentement ni les mécanismes de reprise réservés.

SEC-P0-A et SEC-P0-B restent ouverts. La preuve de fermeture vaut pour les copies fictives et les versions de texte
testées. Elle ne couvre pas un changement de politique, une ancienne version déployée de l’application ou un témoin
externe durable en service.
