/**
 * Prototype STRICTEMENT de recette, sans appel de route ni option runtime.
 * Ne jamais importer ce fichier depuis app/components/lib. Ce n'est ni une
 * politique de traitement ni le stockage de production.
 */
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { lireIntelligenceDe } from '@/lib/serveur/intelligence';
import { repondreCoach, type ReponseCoach } from '@/lib/intelligence/coach';
import type { Locale } from '@/lib/i18n/locales';

const LECTURES: Record<string, readonly string[]> = {
  usagers: ['parId'],
  sorties: ['deAuteur'],
  labProfils: ['trouver'],
  labTests: ['liste'],
  labCourses: ['trouver'],
  labPrevus: ['liste'],
};

export const THEMES_A = {
  volume: { fr: 'Quel est mon volume ?', en: 'What is my weekly volume?' },
  derniere: { fr: 'Quelle est ma dernière sortie ?', en: 'What is my last run?' },
  prediction: { fr: 'Quel est mon chrono prédit ?', en: 'What is my race estimate?' },
  score: { fr: 'Quel est mon score ?', en: 'What is my score?' },
  risque: { fr: 'Quel est mon risque de charge ?', en: 'What are my load risk signals?' },
  plan: { fr: 'Quel est mon plan ?', en: 'What is my workout plan?' },
  recuperation: { fr: '', en: '' },
} as const;
export type ThemeA = keyof typeof THEMES_A;

function exigerFixture(source: Stockage, fixture: boolean) {
  if (!fixture || process.env.NODE_ENV !== 'test' || source.type !== 'json') {
    throw new Error('Référence A réservée aux fixtures JSON de test.');
  }
}

/** Lecture volontairement sans accord/bilan de récupération, y compris si la source en a. */
export function stockageReferenceA(source: Stockage, audit: string[], fixture: boolean): Stockage {
  exigerFixture(source, fixture);
  return {
    type: 'json',
    lire: (action) =>
      source.lire((depots) =>
        action(
          new Proxy(depots, {
            get(cible, depot, receveur) {
              if (depot === 'consentements') {
                // Représenter uniquement l'absence d'autorisation pour CETTE projection,
                // sans lire le registre réel ni modifier le droit du propriétaire/coach.
                return Object.freeze({
                  de: async () => {
                    audit.push('projection consentement vide (aucune lecture source)');
                    return [];
                  },
                });
              }
              const autorisees =
                typeof depot === 'string' && Object.hasOwn(LECTURES, depot) ? LECTURES[depot] : undefined;
              if (!autorisees) throw new Error('Dépôt interdit dans la référence A.');
              const original = Reflect.get(cible, depot, receveur) as object;
              return new Proxy(original, {
                get(cibleDepot, methode, receveurDepot) {
                  if (typeof methode !== 'string' || !autorisees.includes(methode)) {
                    throw new Error('Lecture interdite dans la référence A.');
                  }
                  const f = Reflect.get(cibleDepot, methode, receveurDepot) as (...args: unknown[]) => unknown;
                  return (...args: unknown[]) => {
                    audit.push(`${String(depot)}.${methode}`);
                    return f.apply(cibleDepot, args);
                  };
                },
              });
            },
          }) as Depots,
        ),
      ),
    transaction: async () => {
      throw new Error('Écriture interdite dans la référence A.');
    },
    fermer: async () => undefined,
  };
}

export async function repondreReferenceA(
  source: Stockage,
  usagerId: string,
  maintenant: Date,
  langue: Locale,
  theme: ThemeA,
  fixture: boolean,
): Promise<{ reponse: ReponseCoach; lectures: string[]; memoire: readonly never[] }> {
  exigerFixture(source, fixture);
  if (!Object.hasOwn(THEMES_A, theme)) throw new Error('Thème non prévu dans la référence A.');
  const lectures: string[] = [];
  // Aucun texte libre, historique ou consentement réel de récupération n'entre
  // dans ce chemin de test. Le service de lecture réel calcule seulement sur
  // ce périmètre borné ; il n'est pas autorisé à écrire.
  const instantane = await lireIntelligenceDe(usagerId, {
    stockage: stockageReferenceA(source, lectures, fixture),
    maintenant,
  });
  if (instantane.recuperation.valeur !== null || instantane.signaux.some((s) => s.code === 'fatigue-declaree')) {
    throw new Error('Invariant de séparation de la récupération non tenu.');
  }
  const reponse: ReponseCoach =
    theme === 'recuperation'
      ? {
          version: 1,
          intention: theme,
          texte:
            langue === 'fr'
              ? 'Je ne traite pas les bilans de récupération. Consultez votre espace de récupération. Aucun avis médical.'
              : 'I do not process recovery check-ins. Visit your recovery space. Not medical advice.',
          sources: [],
          fournisseur: 'regles',
          diagnostic: false,
        }
      : repondreCoach(THEMES_A[theme][langue], instantane, langue);
  // Historique sans provenance/vérification suffisante : cette référence est
  // sans mémoire, et ne lit ni ne purge aucune ligne d'historique propriétaire.
  return { reponse, lectures, memoire: [] };
}
