# Brouillons juridiques

**Brouillons à faire relire par un juriste avant toute publication.** Ils sont écrits en français et en anglais, à
partir de ce que fait le code au 24 décembre 2026 : ils ne promettent rien que la plateforme ne fasse pas, et ils
signalent ce qui manque.

| Document                     | Français                          | Anglais                      | Sur le site aujourd'hui                  |
| ---------------------------- | --------------------------------- | ---------------------------- | ---------------------------------------- |
| Politique de confidentialité | `politique-confidentialite.fr.md` | `privacy-policy.en.md`       | `/legal/confidentialite`, version courte |
| Conditions d'utilisation     | `conditions-utilisation.fr.md`    | `terms-of-use.en.md`         | `/legal/conditions`, version courte      |
| Règles pour les mineurs      | `regles-mineurs.fr.md`            | `minors-policy.en.md`        | Aucune page                              |
| Registre des traitements     | `registre-traitements.fr.md`      | `record-of-processing.en.md` | Document interne, non publié             |
| Évaluation vie privée (EFVP) | `efvp.fr.md`                      | `pia.en.md`                  | Document interne, à compléter et signer  |

Les pages publiées ont une traduction anglaise de leur version courte (`lib/contenu/legal-en.ts`), servie sous
`/en/legal/…` seulement si l'anglais est servi (`RUNAX_LANGUES`) ; elle est à faire relire avec le reste.

## Comment les lire

- `[À COMPLÉTER : …]` (`[TO BE COMPLETED: …]`) : une information que BENEX ATHLETIC doit fournir (dénomination légale,
  adresses, fournisseurs).
- `[À DÉCIDER : …]` (`[TO BE DECIDED: …]`) : un choix que BENEX ATHLETIC doit faire, souvent avec le juriste.
- `[À CONSTRUIRE : …]` (`[TO BE BUILT: …]`) : une fonction qui manque dans le code pour tenir l'engagement écrit.
- « Note pour le juriste » (« Note for the lawyer ») : un point de droit à vérifier.
- La version française prévaut ; l'anglais est une traduction, pour la relecture et pour un futur site en anglais.

## Ce qui reste cohérent avec le code

Cinq éléments viennent d'une seule source dans le code et sont repris **mot pour mot** dans les brouillons. Le test
`tests/unit/juridique.test.ts` échoue si l'un d'eux change d'un côté seulement :

| Élément                            | Source                                                | Repris dans                                                     |
| ---------------------------------- | ----------------------------------------------------- | --------------------------------------------------------------- |
| Durées de conservation (fr et en)  | `lib/domain/conservation.ts` (`lignesConservation`)   | Politiques (section 9) et registres (annexe A)                  |
| Âge minimal par pays               | `lib/domain/age.ts` (table par défaut)                | Règles pour les mineurs (section 2), dans les deux langues      |
| Règles de la communauté            | `lib/domain/moderation.ts` (`REGLES_COMMUNAUTE`)      | Conditions d'utilisation (section 8) ; même nombre en anglais   |
| Ce que voit un coach               | `lib/i18n/textes/coaching.ts` (`ceQueVoit`)           | Conditions d'utilisation (section 6), dans les deux langues     |
| Textes des accords et leur version | `lib/domain/consentements.ts` (`TEXTES_CONSENTEMENT`) | Registres français et anglais (annexe B), chacun dans sa langue |

Le même test vérifie aussi que chaque brouillon porte la mention de brouillon, que le prix de l'abonnement reste
35 $ CA HT, qu'aucun terme interdit par la consigne éditoriale n'y figure, et que chaque fichier du dépôt cité entre
accents graves existe.

## Ce que BENEX ATHLETIC doit fournir avant la relecture

1. Dénomination légale, forme, adresse et NEQ de l'entreprise qui exploite BENEX ATHLETIC.
2. Nom, fonction et adresse courriel du responsable de la protection des renseignements personnels.
3. Adresse de contact publique et adresse postale.
4. Fournisseurs retenus (hébergement, base de données, stockage des copies) et lieux d'hébergement.
5. Décisions : comptes inactifs ; suspension d'un compte ; mineurs et coaching ; mineurs et offres payantes ; sorties
   en groupe ; durée des demandes reçues et des affectations terminées du coaching.

## Après la relecture

1. Remplacer le texte des pages `/legal/confidentialite` et `/legal/conditions` (`lib/contenu/runax.ts`) par la version
   adoptée, ainsi que leur traduction anglaise (`lib/contenu/legal-en.ts`), et publier les règles pour les mineurs.
2. Changer la version de la politique (`POLITIQUE_VERSION`, `lib/domain/comptes.ts`) et décrire ce qui change
   (`POLITIQUE_CHANGEMENTS`, même fichier) : chaque compte existant devra accepter la nouvelle version à sa prochaine
   visite (`/compte/politique`) ; d'ici là, l'export, le retrait d'un accord et la suppression du compte lui restent
   ouverts.
3. Si les textes des accords changent, changer leur version (`lib/domain/consentements.ts`) : l'accord est alors
   redemandé.
4. Mettre à jour ce dossier, `docs/conformite.md` et `docs/a-confirmer.md`.
