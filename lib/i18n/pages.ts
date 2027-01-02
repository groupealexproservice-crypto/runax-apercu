/**
 * Pages traduites et aiguillage des adresses entre les langues. Module pur : le proxy (proxy.ts), le serveur et le
 * navigateur l'utilisent.
 *
 * Une page n'entre dans la liste qu'avec sa traduction complète : textes, titre et description. Un segment entre
 * crochets (« /mon-espace/sorties/[id] ») vaut pour n'importe quel segment non vide, comme la route de Next.js ; il
 * couvre donc aussi une page sœur (« /mon-espace/sorties/nouvelle ») : un test vérifie que chaque route couverte
 * figure elle-même dans la liste. Une page absente n'existe qu'en français. Depuis une page anglaise, un lien vers
 * elle mène à la page française, chargée en entier et signalée comme française (components/i18n/Langue.tsx) ; son
 * adresse « /en/… » répond 404, en anglais, avec un lien vers la version française.
 */
import { defaultLocale, intlLocale, langueDuChemin, localePath, type Locale } from './locales';

type AutreLangue = Exclude<Locale, typeof defaultLocale>;

const PAGES_TRADUITES: Record<AutreLangue, readonly string[]> = {
  en: [
    '/',
    // Comptes (docs/decisions.md, « Comptes en anglais ») : pages hors indexation, absentes de la carte du site.
    '/compte/connexion',
    '/compte/inscription',
    '/compte/mot-de-passe-oublie',
    '/compte/reinitialiser',
    '/compte/verifier',
    '/compte/changer-adresse',
    '/compte/retablir-adresse',
    '/compte/politique',
    // Pages légales (docs/decisions.md, « Pages légales en anglais ») : traduction du texte français en vigueur, à
    // relire ; contenu dans lib/contenu/legal-en.ts.
    '/legal/confidentialite',
    '/legal/conditions',
    '/legal/avertissement-sante',
    '/legal/licences',
    // Rubrique de la marque (docs/decisions.md, « Rubrique RUNAX en anglais ») : l'abonnement et le plan du site ont
    // leurs textes dans lib/i18n/textes ; les questions fréquentes et le contact, dans lib/contenu/runax-en.ts. La page
    // Athlète et coach n'est pas traduite : son palmarès attend la validation du coach.
    '/abonnement',
    '/faq',
    '/contact',
    '/plan-du-site',
    // Rubrique S'entraîner et outils (docs/decisions.md, « Outils en anglais ») : les pages de la rubrique dans
    // lib/contenu/entrainement-en.ts, les textes des outils dans lib/i18n/textes/outils.ts.
    '/entrainement',
    '/outils',
    '/outils/chronometre',
    '/outils/intervalles',
    '/outils/allure',
    '/outils/nutrition',
    '/outils/nutrition-sportive',
    // Import d'une sortie (docs/decisions.md, « Import en anglais ») : ses textes dans lib/i18n/textes/import.ts, ceux
    // du formulaire et de sa validation dans messages/*.json (« run »). Page hors indexation (lib/seo.ts). La sortie
    // enregistrée s'ouvre sur sa page de Mon espace, dans la langue de l'import.
    '/outils/import',
    // Générateur de plan (docs/decisions.md, « Générateur de plan en anglais ») : ses textes dans
    // lib/i18n/textes/plans.ts ; objectifs, jours et séances dans lib/domain/plan.ts ; messages de la vérification et
    // de l'enregistrement dans messages/*.json (« plan »). Un plan enregistré est gardé en français ; « Mes plans »,
    // dans Mon espace, le montre dans la langue de la page.
    '/entrainement/plans',
    // Rubrique Apprendre (docs/decisions.md, « Cours en anglais ») : la page de la rubrique, les six fiches de cours et
    // Méthodes du monde dans lib/contenu/apprendre-en.ts ; la vidéothèque, ses textes dans lib/i18n/textes/videos.ts et
    // son catalogue dans lib/contenu/videos-en.ts.
    '/apprendre',
    '/apprendre/cours/foulee-et-cadence',
    '/apprendre/cours/progresser-sans-se-blesser',
    '/apprendre/cours/fractionne-sur-piste',
    '/apprendre/cours/sortie-longue',
    '/apprendre/cours/allures-et-efforts',
    '/apprendre/cours/echauffement-et-retour-au-calme',
    '/apprendre/methodes-du-monde',
    '/videos',
    // Rubrique Santé (docs/decisions.md, « Santé en anglais ») : la page de la rubrique, la nutrition, le réseau de
    // professionnels (vide) et ses quatre fiches dans lib/contenu/sante-en.ts. Information générale, jamais un
    // diagnostic ; deux fiches gardent la mention « à valider par un kinésithérapeute ».
    '/sante',
    '/sante/nutrition',
    '/reseau-professionnels',
    '/sante/prevenir-les-blessures',
    '/sante/recuperation-et-auto-massage',
    '/sante/mobilite',
    '/sante/renforcement',
    // Communauté (docs/decisions.md, « Communauté en anglais ») : la page du fil, ses textes dans
    // lib/i18n/textes/communaute.ts, et la sortie de groupe à Montréal dans lib/contenu/runax-en.ts.
    '/communaute',
    '/communaute/sortie-montreal',
    // Page d'une sortie partagée et profil d'un membre (docs/decisions.md, « Échanges entre membres en anglais ») :
    // textes dans lib/i18n/textes/communaute.ts, messages des actions dans messages/*.json (« community »). Pages
    // réservées aux membres, hors indexation ; ce que les membres écrivent est montré tel quel.
    '/communaute/sorties/[id]',
    '/communaute/membres/[pseudo]',
    // Mon espace, 1re partie (docs/decisions.md, « Mon espace en anglais ») : menu, tableau de bord, journal, nouvelle
    // sortie, page d'une sortie, sa modification et son partage ; textes dans lib/i18n/textes/espace.ts, messages des
    // actions dans messages/*.json (« run »). Pages privées, hors indexation, comme toutes celles de Mon espace.
    '/mon-espace',
    '/mon-espace/sorties',
    '/mon-espace/sorties/nouvelle',
    // Suivi en direct d'une sortie : textes dans lib/i18n/textes/suivi.ts.
    '/mon-espace/sorties/direct',
    '/mon-espace/sorties/[id]',
    '/mon-espace/sorties/[id]/modifier',
    // Mon espace, 2e partie (docs/decisions.md, « Mon espace en anglais, deuxième partie ») : profil, connexions et
    // sécurité du compte ; textes dans lib/i18n/textes/reglages.ts, messages des actions dans messages/*.json
    // (« account »).
    '/mon-espace/profil',
    '/mon-espace/carriere',
    '/mon-espace/carriere/brouillon',
    '/mon-espace/carriere/document',
    '/mon-espace/connexions',
    '/mon-espace/securite',
    // Mon espace, 3e partie (docs/decisions.md, « Mon espace en anglais, troisième partie ») : confidentialité et
    // données ; textes dans lib/i18n/textes/confidentialite.ts, textes des accords dans lib/domain/consentements.ts
    // (chaque accord garde la langue du texte lu), messages des actions dans messages/*.json (« consents »).
    '/mon-espace/confidentialite',
    // Mon espace, 4e partie (docs/decisions.md, « Mon espace en anglais, quatrième partie ») : plans enregistrés
    // (liste, plan, calendrier, modification) et coaching de l'athlète ; textes dans lib/i18n/textes/mes-plans.ts et
    // coaching.ts, messages des actions dans messages/*.json (« plan », « coaching »). Un plan est gardé en français et
    // montré dans la langue de la page (planDansLaLangue, lib/domain/plans-enregistres.ts) ; un programme est montré tel
    // que le coach l'a écrit.
    '/mon-espace/plans',
    '/mon-espace/plans/[id]',
    '/mon-espace/plans/[id]/calendrier',
    '/mon-espace/plans/[id]/modifier',
    '/mon-espace/coaching',
    // Mon espace, 5e partie (docs/decisions.md, « Mon espace en anglais, cinquième partie ») : modération (décisions,
    // contestation, signalements envoyés) et espace coach ; textes dans lib/i18n/textes/moderation.ts et
    // espace-coach.ts, règles, raisons et statuts dans lib/domain/moderation.ts, communaute.ts et coaching.ts, messages
    // des actions dans messages/*.json (« moderation », « coaching »). L'explication de l'équipe, la contestation, la
    // réponse et les programmes sont montrés tels qu'écrits.
    '/mon-espace/moderation',
    '/mon-espace/coach',
    '/mon-espace/coach/athletes/[id]',
    '/mon-espace/coach/athletes/[id]/periodes',
    '/mon-espace/coach/rapports/[id]',
    // Mon espace, 6e partie (#141, docs/decisions.md, « Pages refaites dans les deux langues ») : performance ; textes
    // dans lib/i18n/textes/performance.ts, nombres et dates dans la langue de la page.
    '/mon-espace/performance',
    '/mon-espace/intelligence',
    // Messages entre athlète et coach : textes dans lib/i18n/textes/messages-coach.ts ; les messages écrits sont montrés
    // tels quels, un message automatique dans la langue de la page.
    '/mon-espace/messages',
    '/mon-espace/messages/[correspondant]',
    // Poste de pilotage : textes dans lib/i18n/textes/pilotage.ts, alertes dites dans la langue de la page.
    '/mon-espace/pilotage',
    // Académie et profil de coureur : textes dans lib/i18n/textes/coureur.ts, modules dans lib/domain/academie.ts.
    '/mon-espace/academie',
    // Quiz d'un module : textes dans lib/i18n/textes/academie.ts, questions dans lib/serveur/academie-questions.ts.
    '/mon-espace/academie/[module]',
    '/mon-espace/onboarding',
    // Calendrier : textes dans lib/i18n/textes/calendrier.ts ; titres et lieux montrés tels qu'écrits.
    '/mon-espace/calendrier',
    // Équipement : textes dans lib/i18n/textes/equipement.ts ; noms des paires montrés tels qu'écrits.
    '/mon-espace/equipement',
    // Objectifs : textes dans lib/i18n/textes/objectifs.ts ; noms et notes montrés tels qu'écrits.
    '/mon-espace/objectifs',
    '/mon-espace/objectifs/nouveau',
    '/mon-espace/objectifs/[id]',
    '/mon-espace/objectifs/[id]/modifier',
    // Récupération dans le temps : textes dans lib/i18n/textes/recuperation.ts ; notes montrées telles qu'écrites.
    '/mon-espace/recuperation',
    // Zones et mesures du laboratoire : textes dans lib/i18n/textes/zones.ts.
    '/mon-espace/zones',
    // Temps visé réparti selon le dénivelé : textes dans lib/i18n/textes/strategie.ts.
    '/mon-espace/performance/strategie',
    '/mon-espace/performance/strategie/[id]',
    // Rapports du laboratoire : textes dans lib/i18n/textes/lab-rapports.ts ; titre et note montrés tels qu'écrits.
    '/mon-espace/performance/comparer',
    '/mon-espace/performance/rapports',
    '/mon-espace/performance/rapports/[id]',
    '/mon-espace/performance/rapports/[id]/export',
    // Notifications : textes dans lib/i18n/textes/avis.ts.
    '/mon-espace/notifications',
    // Partenaires des challenges : la page publique et l'espace d'une marque ; textes dans lib/i18n/textes/partenaires.ts,
    // accord de la demande dans lib/domain/partenaires.ts, réponses des actions dans messages/*.json (« partners »).
    '/partenaires',
    '/mon-espace/partenaire',
    // Organisations : espace fermé par défaut (RUNAX_ORGANISATIONS), pages hors indexation ; textes dans
    // lib/i18n/textes/organisations.ts. Fermé, la première dit qu'il n'est pas ouvert et la seconde répond 404.
    '/organisations',
    '/organisations/[id]',
    // Récap de course : textes dans lib/i18n/textes/recap.ts, l'image comprise.
    '/mon-espace/recap',
    '/mon-espace/recap/[periode]',
    // Clubs : textes dans lib/i18n/textes/clubs.ts, refus dans messages/*.json (« clubs », « social »). Le catalogue est
    // public ; la page d'un club, sa gestion et une invitation restent hors indexation. Noms, présentations, sorties et
    // nouvelles montrés tels que leur auteur les a écrits.
    '/clubs',
    '/clubs/[slug]',
    '/clubs/[slug]/gestion',
    '/clubs/invitation/[jeton]',
    // Challenges et événements entre membres : textes dans lib/i18n/textes/social.ts, refus dans messages/*.json
    // (« social ») ; noms, lieux et descriptions montrés tels que leur créateur les a écrits.
    '/communaute/challenges',
    '/communaute/challenges/[id]',
    '/communaute/evenements',
    '/communaute/evenements/[id]',
    // Challenges collectifs de l'équipe : textes dans lib/i18n/textes/campagnes.ts ; titre, accroche et description
    // écrits dans chaque langue par l'équipe, règlement tiré de ses paramètres (lib/domain/campagnes.ts).
    '/challenges',
    '/challenges/[slug]',
    '/challenges/[slug]/reglement',
    '/espaces',
    '/espaces/athlete',
    '/espaces/pro',
    '/espaces/admin',
    '/espaces/ai',
    '/espaces/academy',
    '/espaces/communaute',
    '/espaces/camps',
    // Stages : textes dans lib/i18n/textes/stages.ts ; chaque stage est écrit dans les deux langues par l'équipe.
    '/espaces/camps/[slug]',
    '/espaces/performance',
  ],
};

/** Pages traduites dans une langue autre que le français, par leur chemin français. */
export function pagesTraduites(langue: AutreLangue): readonly string[] {
  return PAGES_TRADUITES[langue];
}

/** Sépare le chemin de sa requête et de son ancre : « /a?b#c » donne « /a » et « ?b#c ». */
function separer(href: string): [string, string] {
  const i = href.search(/[?#]/);
  return i === -1 ? [href, ''] : [href.slice(0, i), href.slice(i)];
}

/**
 * Vrai si le chemin correspond à une entrée de la liste : le même chemin, ou, pour une entrée avec un segment entre
 * crochets, le même nombre de segments et un segment non vide à la place de chaque segment entre crochets.
 */
function correspond(entree: string, chemin: string): boolean {
  if (!entree.includes('[')) return entree === chemin;
  const attendus = entree.split('/');
  const segments = chemin.split('/');
  return (
    attendus.length === segments.length &&
    attendus.every((attendu, i) =>
      attendu.startsWith('[') && attendu.endsWith(']') ? segments[i] !== '' : attendu === segments[i],
    )
  );
}

/** Vrai si la page (chemin français, requête et ancre permises) existe dans cette langue. */
export function pageTraduite(langue: Locale, page: string): boolean {
  if (langue === defaultLocale) return true;
  const chemin = separer(page)[0];
  return PAGES_TRADUITES[langue].some((entree) => correspond(entree, chemin));
}

/**
 * Cible d'un lien interne écrit avec le chemin français de la page, vu depuis une page dans `langue` : la page dans
 * cette langue si elle y est traduite, sinon la page française. `langue` de la cible : celle de la page atteinte ;
 * null pour un lien externe ou une ancre, laissés tels quels. Un chemin déjà préfixé garde sa langue.
 */
export function cibleDuLien(langue: Locale, href: string): { href: string; langue: Locale | null } {
  if (!href.startsWith('/') || href.startsWith('//')) return { href, langue: null };
  const [chemin, suite] = separer(href);
  const prefixe = langueDuChemin(chemin).langue;
  if (prefixe !== defaultLocale) return { href, langue: prefixe };
  if (langue === defaultLocale || !pageTraduite(langue, chemin)) return { href, langue: defaultLocale };
  return { href: `${localePath(langue, chemin)}${suite}`, langue };
}

/**
 * Décision du proxy pour une adresse demandée : la langue à rendre et, pour une page traduite, le chemin de la page
 * à rendre (la route est la même qu'en français ; seule la langue change). Une langue non servie, ou une page non
 * traduite, n'est pas réécrite : l'adresse « /en/… » ne correspond à aucune route et répond 404 (en français si
 * l'anglais n'est pas servi, en anglais sinon).
 */
export function aiguiller(chemin: string, langues: readonly Locale[]): { langue: Locale; page: string | null } {
  const { langue, page } = langueDuChemin(chemin);
  if (langue === defaultLocale) return { langue, page: null };
  if (!langues.includes(langue)) return { langue: defaultLocale, page: null };
  return { langue, page: pageTraduite(langue, page) ? page : null };
}

/**
 * Adresses servies sans préfixe de langue, en plus de l'administration : la page du coach, dont le palmarès attend sa
 * validation, et les copies des données du compte. La copie lisible choisit sa langue avec le paramètre `lang`.
 */
const EN_FRANCAIS_SEULEMENT: readonly string[] = [
  '/athlete-et-coach',
  '/mon-espace/export',
  '/mon-espace/export/lisible',
];

/**
 * Vrai si aucune page ne répond à l'adresse demandée. Le proxy pose alors le statut 404 avant le rendu, et la page 404
 * est écrite en entier par le serveur : notFound(), appelé pendant le rendu, n'envoie qu'une page vide que le
 * navigateur remplit ensuite avec JavaScript. L'administration, les interfaces (« /api… », que le proxy ne voit pas) et
 * les fichiers (un point dans le dernier segment) ne sont pas jugés ici : leur route répond elle-même.
 *
 * Une page neuve doit figurer dans l'une des deux listes, sinon elle répondrait 404 : un test les compare aux routes
 * de app/ et aux pages de contenu.
 */
export function adresseInconnue(demandee: string, langues: readonly Locale[]): boolean {
  const { langue, page } = langueDuChemin(demandee);
  if (langue !== defaultLocale) return !langues.includes(langue) || !pageTraduite(langue, page);
  if (/^\/(?:administration(?:\/|$)|api)|\.[^/]*$/.test(page)) return false;
  return !EN_FRANCAIS_SEULEMENT.includes(page) && !pageTraduite('en', page);
}

/** Langue que le serveur donne à une adresse : celle de son préfixe si elle est servie, sinon le français. */
export function langueServiePour(chemin: string, langues: readonly Locale[]): Locale {
  return aiguiller(chemin, langues).langue;
}

/**
 * Liens canonique et hreflang d'une page (métadonnées Next, résolues sur l'adresse publique). Les liens hreflang
 * n'apparaissent que si la page existe dans au moins deux langues servies : rien ne renvoie vers une langue non publiée.
 */
export function alternatesDe(
  page: string,
  langue: Locale,
  langues: readonly Locale[],
): { canonical: string; languages?: Record<string, string> } {
  const canonical = localePath(langue, page);
  const versions = langues.filter((l) => pageTraduite(l, page));
  if (versions.length < 2) return { canonical };
  return {
    canonical,
    languages: {
      ...Object.fromEntries(versions.map((l) => [intlLocale[l], localePath(l, page)])),
      'x-default': localePath(defaultLocale, page),
    },
  };
}
