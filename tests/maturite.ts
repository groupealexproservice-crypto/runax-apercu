/**
 * Tableau de maturité : douze domaines, huit moteurs, une même grille pour tous. Un critère est rempli s'il cite un
 * fichier du dépôt, et tests/unit/maturite.test.ts vérifie que ce fichier existe et est du bon genre. Sinon, il dit ce
 * qui manque. Le pourcentage est « critères remplis / critères applicables », sans poids ni appréciation. Il ne mesure ni
 * la qualité, ni la valeur, ni la validité scientifique.
 */
type Etat = { preuve: string } | { manque: string } | { sansObjet: string };
const p = (preuve: string): Etat => ({ preuve });
const m = (manque: string): Etat => ({ manque });
const so = (sansObjet: string): Etat => ({ sansObjet });

export const CRITERES_DOMAINE = {
  regles: 'Règles écrites et testées',
  page: 'Page dans l’application',
  langues: 'Page en français et en anglais',
  donnees: 'Données gardées à l’identique en JSON et PostgreSQL',
  acces: 'Accès d’une autre personne refusé, avec test',
  parcours: 'Parcours testé dans un navigateur, ordinateur et mobile',
  accessibilite: 'Contrôle d’accessibilité automatique dans ce parcours',
  effacement: 'Export et suppression du compte couverts',
  fonctions: 'Toutes les fonctions demandées sont présentes',
  relecture: 'Relu par une personne qualifiée',
  service: 'En service',
} as const;
export const CRITERES_MOTEUR = {
  code: 'Calcul écrit',
  formules: 'Formules, coefficients et limites documentés',
  tests: 'Tests automatiques',
  abstention: 'S’abstient si une donnée manque, avec test',
  serveur: 'Même lecture en JSON et PostgreSQL',
  affichage: 'Affiché avec ses limites, dans les deux langues',
  parcours: 'Lecture testée dans un navigateur',
  fonctions: 'Toutes les entrées attendues sont lues',
  terrain: 'Comparé à des données réelles, avec accord',
  relecture: 'Validé par une personne qualifiée en sciences du sport',
} as const;

interface Fiche<C extends string> {
  nom: string;
  criteres: Record<C, Etat>;
  dependances: string;
}
type Domaine = Fiche<keyof typeof CRITERES_DOMAINE>;
type Moteur = Fiche<keyof typeof CRITERES_MOTEUR>;

const FERME = m('Rien n’est en service ; feu vert écrit requis');
const NON_RELU = m('Aucune relecture qualifiée consignée');

export const DOMAINES: Domaine[] = [
  {
    nom: 'Athlete',
    dependances: 'Comptes, journal',
    criteres: {
      regles: p('tests/unit/tableau-athlete.test.ts'),
      page: p('app/mon-espace/page.tsx'),
      langues: p('app/mon-espace/page.tsx'),
      donnees: p('tests/postgres/journal-serveur.test.ts'),
      acces: p('tests/partages/journal-serveur.ts'),
      parcours: p('tests/e2e/premier-parcours.spec.ts'),
      accessibilite: p('tests/e2e/premier-parcours.spec.ts'),
      effacement: p('tests/partages/protection-donnees.ts'),
      fonctions: p('tests/e2e/parcours-donnees.spec.ts'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Coach',
    dependances: 'Athlete, accords de partage ; Stripe pour la vente',
    criteres: {
      regles: p('tests/unit/coaching.test.ts'),
      page: p('app/mon-espace/coach/page.tsx'),
      langues: p('app/mon-espace/coach/page.tsx'),
      donnees: p('tests/postgres/coaching-serveur.test.ts'),
      acces: p('tests/partages/sec-p1c-coach-revocation.ts'),
      parcours: p('tests/e2e/coaching.spec.ts'),
      accessibilite: p('tests/e2e/coaching.spec.ts'),
      effacement: p('tests/partages/identites-suivi.ts'),
      fonctions: m('Paiement coupé ; durée de garde d’un suivi terminé à décider'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Performance Lab',
    dependances: 'Journal, moteurs',
    criteres: {
      regles: p('tests/unit/performance-lab.test.ts'),
      page: p('app/mon-espace/performance/page.tsx'),
      langues: p('app/mon-espace/performance/page.tsx'),
      donnees: p('tests/postgres/performance-lab-serveur.test.ts'),
      acces: p('tests/partages/lab-revocation.ts'),
      parcours: p('tests/e2e/parcours-laboratoire.spec.ts'),
      accessibilite: p('tests/e2e/laboratoire.spec.ts'),
      effacement: p('tests/partages/performance-lab-serveur.ts'),
      fonctions: m(
        'Le coach compare deux périodes, mais ne compose pas de rapport : l’athlète fait et montre les siens',
      ),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Health & Recovery',
    dependances: 'Accords santé et récupération, relecture qualifiée',
    criteres: {
      regles: p('tests/unit/tendance-recuperation-regles.test.ts'),
      page: p('app/mon-espace/recuperation/page.tsx'),
      langues: p('app/mon-espace/recuperation/page.tsx'),
      donnees: p('tests/postgres/versions-accord-recuperation.test.ts'),
      acces: p('tests/partages/tendance-recuperation.ts'),
      parcours: p('tests/e2e/recuperation.spec.ts'),
      accessibilite: p('tests/e2e/coaching.spec.ts'),
      effacement: p('tests/partages/sec-p0a-consentement-alertes.ts'),
      fonctions: m('Deux lectures de récupération à départager par une personne qualifiée'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Nutrition',
    dependances: 'Relecture par une ou un nutritionniste ; accord particulier avant tout stockage',
    criteres: {
      regles: p('tests/unit/nutrition-declaree.test.ts'),
      page: p('app/outils/nutrition/page.tsx'),
      langues: p('app/outils/nutrition/page.tsx'),
      donnees: so('Rien n’est gardé'),
      acces: so('Rien n’est gardé'),
      parcours: p('tests/e2e/calendrier-nutrition.spec.ts'),
      accessibilite: p('tests/e2e/calendrier-nutrition.spec.ts'),
      effacement: so('Rien n’est gardé'),
      fonctions: m('Historique des déclarations'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Academy',
    dependances: 'Contenus, vidéos',
    criteres: {
      regles: p('tests/unit/academie.test.ts'),
      page: p('app/mon-espace/academie/page.tsx'),
      langues: p('app/mon-espace/academie/page.tsx'),
      donnees: p('tests/postgres/academie-serveur.test.ts'),
      acces: p('tests/partages/academie-serveur.ts'),
      parcours: p('tests/e2e/academie.spec.ts'),
      accessibilite: p('tests/e2e/academie.spec.ts'),
      effacement: p('tests/partages/academie-serveur.ts'),
      fonctions: m('Vidéos à tourner'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Community',
    dependances: 'Modération, décision d’ouverture',
    criteres: {
      regles: p('tests/unit/communaute.test.ts'),
      page: p('app/communaute/page.tsx'),
      langues: p('app/communaute/page.tsx'),
      donnees: p('tests/postgres/communaute-serveur.test.ts'),
      acces: p('tests/partages/clubs-serveur.ts'),
      parcours: p('tests/e2e/clubs.spec.ts'),
      accessibilite: p('tests/e2e/clubs.spec.ts'),
      effacement: p('tests/partages/communaute-serveur.ts'),
      fonctions: m('Liste des fonctions attendues à confirmer'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Events',
    dependances: 'Community, Performance Lab',
    criteres: {
      regles: p('tests/unit/competition-calendar.test.ts'),
      page: p('app/mon-espace/calendrier/page.tsx'),
      langues: p('app/mon-espace/calendrier/page.tsx'),
      donnees: p('tests/postgres/calendrier.test.ts'),
      acces: p('tests/partages/calendrier.ts'),
      parcours: p('tests/e2e/calendrier-nutrition.spec.ts'),
      accessibilite: p('tests/e2e/calendrier-nutrition.spec.ts'),
      effacement: p('tests/partages/performance-lab-serveur.ts'),
      fonctions: m('Aucun calendrier officiel relié ; aucune inscription à une course'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Camps',
    dependances: 'Lieu, dates, prix, assurance, contrat',
    criteres: {
      regles: p('tests/unit/camps-interet.test.ts'),
      page: p('app/espaces/camps/page.tsx'),
      langues: p('app/espaces/camps/page.tsx'),
      donnees: p('tests/postgres/stages-serveur.test.ts'),
      acces: p('tests/partages/stages-serveur.ts'),
      parcours: p('tests/e2e/stages.spec.ts'),
      accessibilite: p('tests/e2e/stages.spec.ts'),
      effacement: p('tests/partages/stages-serveur.ts'),
      fonctions: m('Aucun stage réel écrit ; ni inscription ferme, ni liste d’attente, ni paiement'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Marketplace',
    dependances: 'Contrats de vente ; paiement interdit',
    criteres: {
      regles: p('tests/unit/partenaires.test.ts'),
      page: p('app/partenaires/page.tsx'),
      langues: p('app/partenaires/page.tsx'),
      donnees: p('tests/postgres/partenaires-serveur.test.ts'),
      acces: p('tests/partages/partenaires-serveur.ts'),
      parcours: p('tests/e2e/partenaires.spec.ts'),
      accessibilite: p('tests/e2e/partenaires.spec.ts'),
      effacement: p('tests/partages/partenaires-serveur.ts'),
      fonctions: m('Catalogue et commandes ; seuls les partenaires existent'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Enterprise',
    dependances: 'Rôles d’organisation, contrat',
    criteres: {
      regles: p('tests/unit/organisations.test.ts'),
      page: p('app/organisations/[id]/page.tsx'),
      langues: p('app/organisations/[id]/page.tsx'),
      donnees: p('tests/postgres/organisations-serveur.test.ts'),
      acces: p('tests/partages/organisations-serveur.ts'),
      parcours: p('tests/e2e/organisations-ouvertes.spec.ts'),
      accessibilite: p('tests/e2e/organisations-ouvertes.spec.ts'),
      effacement: p('tests/partages/organisations-serveur.ts'),
      fonctions: m('Courriel d’invitation ; rapports d’organisation'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
  {
    nom: 'Data Hub',
    dependances: 'Contrats avec les fabricants de montres',
    criteres: {
      regles: p('tests/unit/connecteurs.test.ts'),
      page: p('app/mon-espace/connexions/page.tsx'),
      langues: p('app/mon-espace/connexions/page.tsx'),
      donnees: p('tests/postgres/connecteurs-serveur.test.ts'),
      acces: p('tests/partages/connecteurs-serveur.ts'),
      parcours: p('tests/e2e/connecteurs.spec.ts'),
      accessibilite: p('tests/e2e/connecteurs.spec.ts'),
      effacement: p('tests/partages/connecteurs-serveur.ts'),
      fonctions: m('Aucune montre reliée ; accès pour des tiers : modèle d’essai'),
      relecture: NON_RELU,
      service: FERME,
    },
  },
];

const moteur = (
  nom: string,
  code: string,
  tests: string,
  parcours: string,
  entrees: string,
  dependances: string,
): Moteur => ({
  nom,
  dependances,
  criteres: {
    code: p(code),
    formules: p('docs/science/formules-huit-moteurs.md'),
    tests: p(tests),
    abstention: p('tests/unit/intelligence-moteurs.test.ts'),
    serveur: p('tests/postgres/huit-moteurs-serveur.test.ts'),
    affichage: p('app/mon-espace/intelligence/page.tsx'),
    parcours: p(parcours),
    fonctions: m(entrees),
    terrain: m('Aucune donnée réelle utilisée'),
    relecture: m('Aucune validation scientifique'),
  },
});

export const MOTEURS: Moteur[] = [
  moteur(
    'Intelligence',
    'lib/intelligence/moteur.ts',
    'tests/unit/intelligence.test.ts',
    'tests/e2e/consentement-intelligence.spec.ts',
    'Réunit les sept autres ; mêmes manques',
    'Les sept autres moteurs',
  ),
  moteur(
    'Digital Athlete',
    'lib/intelligence/athlete-numerique.ts',
    'tests/unit/intelligence.test.ts',
    'tests/e2e/sci-cinq-moteurs.spec.ts',
    'Volume visé et disponibilités du profil ; préférences jamais demandées',
    'Journal, profil de coureur, tests validés',
  ),
  moteur(
    'Race Predictor',
    'lib/intelligence/prediction-course.ts',
    'tests/unit/sci02-riegel-references.test.ts',
    'tests/e2e/sci-cinq-moteurs.spec.ts',
    'Météo et dénivelé de la course visée',
    'Journal, tests, course visée',
  ),
  moteur(
    'Performance Score',
    'lib/intelligence/performance-score.ts',
    'tests/unit/score-comparabilite-invariant.test.ts',
    'tests/e2e/sci-cinq-moteurs.spec.ts',
    'Tests validés et discipline',
    'Journal avec effort ressenti',
  ),
  moteur(
    'Recovery Index',
    'lib/intelligence/recovery-index.ts',
    'tests/unit/audit-8-moteurs-recuperation-distinction.test.ts',
    'tests/e2e/consentement-intelligence.spec.ts',
    'Fréquence cardiaque et variabilité',
    'Accord récupération, bilans',
  ),
  moteur(
    'Risk Monitor',
    'lib/intelligence/risque.ts',
    'tests/unit/sci03-charge-references.test.ts',
    'tests/e2e/sci01-signaux-rpe.spec.ts',
    'Antécédents ; volontairement non lus',
    'Journal, bilans avec accord',
  ),
  moteur(
    'Adaptive Training',
    'lib/intelligence/adaptatif.ts',
    'tests/unit/audit-8-moteurs-journal-strava.test.ts',
    'tests/e2e/sci-cinq-moteurs.spec.ts',
    'Contenu du plan enregistré',
    'Séances prévues, charge, bilans',
  ),
  moteur(
    'Data Hub',
    'lib/intelligence/hub.ts',
    'tests/unit/intelligence.test.ts',
    'tests/e2e/sci-cinq-moteurs.spec.ts',
    'Montres',
    'Journal, imports',
  ),
];

const mesure = (criteres: Record<string, Etat>) => {
  const etats = Object.values(criteres).filter((e) => !('sansObjet' in e));
  const remplis = etats.filter((e) => 'preuve' in e).length;
  return { remplis, total: etats.length, pourcentage: Math.round((100 * remplis) / etats.length) };
};

const code = (chemin: string) => `\`${chemin}\``;
function tableau(titre: string, libelles: Record<string, string>, fiches: readonly Fiche<string>[]): string {
  const lignes = fiches.map((f) => {
    const { remplis, total, pourcentage } = mesure(f.criteres);
    const manques = Object.entries(f.criteres).flatMap(([cle, e]) =>
      'manque' in e ? [`${libelles[cle]} : ${e.manque}`] : [],
    );
    return `| ${f.nom} | ${remplis} / ${total} | ${pourcentage} % | ${manques.join('. ')} | ${f.dependances} |`;
  });
  const detail = fiches.map((f) => {
    const preuves = Object.entries(f.criteres).map(([cle, e]) =>
      'preuve' in e
        ? `- [x] ${libelles[cle]} : ${code(e.preuve)}`
        : `- [ ] ${libelles[cle]} : ${'manque' in e ? e.manque : `sans objet, ${e.sansObjet.toLowerCase()}`}`,
    );
    return `### ${f.nom}\n\n${preuves.join('\n')}`;
  });
  return `## ${titre}\n\n| Nom | Critères remplis | Part | Ce qui manque | Dépend de |\n| --- | --- | --- | --- | --- |\n${lignes.join('\n')}\n\n${detail.join('\n\n')}`;
}

export function rendreMaturite(): string {
  return [
    '# Maturité : douze domaines et huit moteurs',
    'Page produite par `tests/maturite.ts` et vérifiée par `tests/unit/maturite.test.ts`. Ne pas la modifier à la main.',
    'La part est le nombre de critères remplis sur le nombre de critères applicables, sans pondération. Elle ne dit rien de la qualité, de la valeur financière ni de la validité scientifique. Un critère rempli cite un fichier du dépôt ; le résultat des tests se lit dans la CI du commit. **Aucun domaine n’est en service, aucun moteur n’est validé scientifiquement.**',
    tableau('Domaines', CRITERES_DOMAINE, DOMAINES),
    tableau('Moteurs', CRITERES_MOTEUR, MOTEURS),
  ].join('\n\n');
}
