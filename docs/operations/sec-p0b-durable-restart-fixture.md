# SEC-P0B-DURABLE-RESTART-FIXTURE

Parent distant exact d6cd8d613ebbd75004b897a63f7eb29113d2af40, arbre reconstruit identique 60d9ae05d3b504949a7f3e8f9069507d5e71aaf3. Registre #46.

**NO-GO exploitation. Test-only, aucune levée de quarantaine, aucune autorité durable opérationnelle.**

La référence mémoire précédente est importée sans modification par un processus Node distinct à chaque opération. Le test crée des répertoires temporaires séparés pour source active/outbox, copie ancienne, journal d'autorité append-only et ancre attendue. Le journal contient des commandes synthétiques rejouées par la référence (S, réservation, publication, C) ; chaque append est suivi de fsync du fichier. Les clés publiques de fixture restent identiques et inutilisables en production. L'ancre attendue est lue séparément lors de la récupération, jamais régénérée pour remplacer une ancre manquante.

Le scénario retire une finalité A, quitte le processus avec code 73 après publication et fsync mais avant ACK/source, relance et republie la même outbox, puis coupe. Le rejeu logique produit un seul retrait. Après disparition de la source active, la copie ancienne et le journal suffisent dans le modèle, A est purgé pour la finalité concernée, B et l'autre finalité restent inchangés. Le fichier de sauvegarde reste intact ; seconde lecture identique. La sortie conserve ouvertureReelle=false et quarantaine=true. Le cas négatif de mutation locale sans réservation démontre que publication et coupure n'en déduisent pas une autorité valide.

Cas de refus : réservation ouverte non publiée même après perte source, publication sans réservation, corruption, troncation, rollback sur préfixe incomplet, rollback cohérent sur une autre coupure ayant un watermark plus ancien, absence de watermark, absence de journal, artefact sauvegarde altéré. Aucune récupération ne doit retourner une projection en cas de refus.

## Limites impératives

Tous les répertoires sont sur la même machine et le même système de fichiers ; aucune indépendance physique, aucune survie à crash machine ni perte disque prouvée. Fsync fichier et sortie processus ne prouvent ni fsync répertoire ni atomicité d'une transaction/outbox, ni durabilité intermachines, ni garantie de non-réversibilité de l'ancre. Le journal est append-only par convention du worker, pas par contrôle d'accès. Le cas de rollback simultané journal et ancre reste hors hypothèse de confiance ; une autorité réellement indépendante avec watermark non réversible est indispensable. L'HMAC de fixture et la relecture ne constituent ni gestion de clés, ni isolation, ni fencing distribué, ni exhaustivité de capture des retraits. Aucun service, secret, donnée réelle, réseau, provisioning ou modification du runtime. Le modèle ne délivre aucune autorisation de basculer ou d'ouvrir.

Prochaine preuve : architecture et autorité indépendante réelles à décider, protocole transactional outbox et fencing documentés, politique de clés, interruptions source et crash machine, refus strict si preuve indisponible ; seulement sur environnement isolé autorisé, aucun déploiement ou dépense à ce stade.
