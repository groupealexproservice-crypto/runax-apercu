/**
 * Anciennes adresses de la boutique de runax.ca. Un lien déjà partagé mène, en une seule redirection (proxy.ts), à la page
 * qui répond au même besoin sur la plateforme. `null` : rien ne lui correspond, il répond 404 ici ; jamais tout vers
 * l'accueil. Ces adresses étaient publiques : rien d'autre de la boutique n'entre dans ce dépôt.
 */
const COACHING = '/abonnement';
const PRESENTATION = '/athlete-et-coach';
const APPRENDRE = '/apprendre';
/** Pour écrire au coach ou connaître l'éditeur : aucune autre page n'en donne le moyen. */
const CONTACT = '/contact';
const CLUBS = '/clubs';
/** Route, piste ou trail, puis la distance : c'est là que se choisit une discipline, et que se prépare une course. */
const PREPARATION = '/entrainement/plans';

export const ADRESSES_BOUTIQUE: Readonly<Record<string, string | null>> = {
  // Pages publiées.
  '/pages/contact': CONTACT,
  '/pages/coaching': COACHING,
  '/pages/club': CLUBS,
  '/pages/formations': APPRENDRE,
  '/pages/disciplines': PREPARATION,
  '/pages/faq': '/faq',
  '/pages/a-propos': PRESENTATION,
  // Courses à venir, où l'on s'inscrit chez l'organisateur : ici, on s'y prépare.
  '/pages/courses': PREPARATION,
  '/pages/course-21k-montreal-5': PREPARATION,
  '/pages/course-beneva-montreal-5': PREPARATION,
  '/pages/course-beneva-montreal-10': PREPARATION,
  '/pages/course-beneva-quebec-5': PREPARATION,
  // « Parle à un coach » : un questionnaire à lui envoyer, pas la création d'un compte.
  '/pages/inscription': CONTACT,
  '/pages/outils': '/outils',
  // « Le journal RUNAX » : des articles de conseils, ouverts à tous.
  '/pages/journal': APPRENDRE,
  // Page personnelle : la connexion, puis ses cours.
  '/pages/mes-formations': `/compte/connexion?suite=${encodeURIComponent('/mon-espace/academie')}`,
  '/pages/mentions-legales': CONTACT,
  '/pages/confidentialite': '/legal/confidentialite',
  '/pages/conditions-de-vente': '/legal/conditions',

  // Adresses que la boutique redirigeait déjà.
  '/pages/collection': null,
  '/pages/nous-rejoindre': CONTACT,
  '/pages/tarification': COACHING,
  '/pages/histoire': PRESENTATION,
  '/pages/coachs': PRESENTATION,
  '/pages/route': PREPARATION,
  '/pages/piste': PREPARATION,
  '/pages/trail': PREPARATION,
  '/pages/ultra-trail': PREPARATION,

  // Catalogue : la plateforme ne vend aucun article. Seuls le club et son produit ont une page.
  '/collections/club-runax': CLUBS,
  '/products/runax-club': CLUBS,
  '/collections': null,
  '/products': null,
  '/collections/frontpage': null,
  '/collections/femme': null,
  '/collections/homme': null,
  '/collections/accessoires': null,
  '/collections/pack-athlete': null,
  '/collections/course-professionnelle-competition': null,
  '/collections/tout-voir': null,
  '/collections/nouveautes': null,
  '/collections/femme-hauts': null,
  '/collections/femme-bas': null,
  '/collections/femme-vestes': null,
  '/collections/homme-hauts': null,
  '/collections/homme-bas': null,
  '/collections/homme-vestes': null,
  '/collections/chaussettes': null,
  '/collections/casquettes-visieres-bandeaux': null,
  '/collections/sacs-serviettes': null,
  '/collections/equipement-de-course': null,
  '/collections/competition': null,
  '/collections/echauffement-recuperation': null,

  // Adresses communes à toute boutique.
  '/policies/privacy-policy': '/legal/confidentialite',
  '/account': '/compte/connexion',
  '/search': '/plan-du-site',
  '/cart': null,
  '/blogs/actualites': null,
};

/** Page d'aujourd'hui d'une ancienne adresse de la boutique, ou null si elle n'en a pas. */
export function adresseDepuisBoutique(chemin: string): string | null {
  // La boutique liait aussi un produit depuis sa collection : /collections/<nom>/products/<produit>.
  const direct = chemin.replace(/^\/collections\/[^/]+(?=\/products\/)/, '');
  return Object.hasOwn(ADRESSES_BOUTIQUE, direct) ? (ADRESSES_BOUTIQUE[direct] ?? null) : null;
}
