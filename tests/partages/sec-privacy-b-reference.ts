/**
 * Référence B strictement de recette. Le consentement distinct et l'attestation
 * d'exhaustivité sont des fixtures, non des permissions ou preuves durables.
 * Aucun import depuis le code applicatif ne doit être ajouté.
 */
import { accordEnCours } from '@/lib/domain/consentements';
import { dateDuJour } from '@/lib/domain/validation';
import type { Depots, Stockage } from '@/lib/serveur/depots';
import { indiceRecuperation } from '@/lib/intelligence/recovery-index';
import type { Locale } from '@/lib/i18n/locales';

export const VERSION_FIXTURE_B = 'fixture-assistant-derive-recup-v1';

export type EvenementB = {
  id: string;
  sujet: string;
  version: string;
  type: 'accord' | 'refus' | 'retrait';
  instant: string;
};

export interface AutoriteFixtureB {
  // Ce booléen n'est qu'une hypothèse de recette, jamais une preuve d'exploitation.
  complete: boolean;
  evenements: readonly EvenementB[];
}

export interface ReponseB {
  etat: 'estimation' | 'indisponible';
  valeur: number | null;
  versionModele: 5 | null;
  nature: 'estimation';
  confiance: 'insuffisante';
  diagnostic: false;
  texte: string;
  memoire: readonly never[];
}

type Periode = { id: string; debut: number };

function instantValide(instant: string): number | null {
  const ms = Date.parse(instant);
  return Number.isFinite(ms) && new Date(ms).toISOString() === instant ? ms : null;
}

/** Pas de décision fondée sur un ancien accord si le dernier événement est refus/retrait/autre version. */
function periodeB(autorite: AutoriteFixtureB, sujet: string, maintenant: Date): Periode | null {
  if (autorite.complete !== true || !Number.isFinite(maintenant.getTime())) return null;
  const lignes = autorite.evenements.filter((e) => e.sujet === sujet);
  const ids = new Set<string>();
  const instants = new Set<number>();
  const valides: { e: EvenementB; ms: number }[] = [];
  for (const e of lignes) {
    const ms = instantValide(e.instant);
    if (
      !e.id ||
      ids.has(e.id) ||
      ms === null ||
      instants.has(ms) ||
      ms > maintenant.getTime() ||
      !['accord', 'refus', 'retrait'].includes(e.type)
    ) {
      return null;
    }
    ids.add(e.id);
    instants.add(ms);
    valides.push({ e, ms });
  }
  const dernier = valides.sort((a, b) => b.ms - a.ms)[0];
  if (!dernier || dernier.e.type !== 'accord' || dernier.e.version !== VERSION_FIXTURE_B) return null;
  return { id: dernier.e.id, debut: dernier.ms };
}

function periodeAutorisee(sujet: string, maintenant: Date, lire: () => AutoriteFixtureB): Periode | null {
  try {
    return periodeB(lire(), sujet, maintenant);
  } catch {
    return null;
  }
}

async function periodeRecuperation(d: Depots, sujet: string, maintenant: Date): Promise<Periode | null> {
  const accords = await d.consentements.de(sujet);
  const actifs = accords.filter((a) => a.usagerId === sujet && a.type === 'recuperation' && a.retireLe === null);
  if (actifs.length !== 1) return null;
  const accord = accordEnCours(actifs, 'recuperation');
  const debut = accord ? instantValide(accord.accordeLe) : null;
  return accord && debut !== null && debut <= maintenant.getTime() ? { id: accord.id, debut } : null;
}

function memePeriode(a: Periode | null, b: Periode): boolean {
  return a !== null && a.id === b.id && a.debut === b.debut;
}

type DeriveMinimal = { valeur: number; version: 5 };

function reponseAssistant(derive: DeriveMinimal | null, langue: Locale): ReponseB {
  // Ne jamais propager les facteurs/date/notes/provenance brute ni raison
  // d'absence : le DTO ne comporte que l'estimation minimale.
  const disponible = derive !== null;
  return {
    etat: disponible ? 'estimation' : 'indisponible',
    valeur: derive?.valeur ?? null,
    versionModele: derive?.version ?? null,
    nature: 'estimation',
    confiance: 'insuffisante',
    diagnostic: false,
    texte:
      langue === 'fr'
        ? disponible
          ? `Indice de récupération estimé : ${derive.valeur}/100, données limitées, non médical.`
          : 'Estimation indisponible. Consultez votre espace de récupération. Aucun avis médical.'
        : disponible
          ? `Estimated recovery index: ${derive.valeur}/100, limited data, not medical advice.`
          : 'Estimate unavailable. Visit your recovery space. Not medical advice.',
    memoire: [],
  };
}

/**
 * Le médiateur de fixture contrôle les deux finalités, puis lit le bilan du jour.
 * Le calcul de référence existant s'exécute dans le périmètre de préparation du
 * dérivé, non dans l'assistant. Aucune charge/historique/notes/FC ne lui est fournie.
 */
export async function repondreReferenceB(entree: {
  source: Stockage;
  sujet: string;
  autorite: () => AutoriteFixtureB;
  maintenant: () => Date;
  langue: Locale;
  theme: 'recuperation';
  fixture: boolean;
  avantRestitution?: () => Promise<void>;
}): Promise<{ reponse: ReponseB; bilanLu: number }> {
  const { source, sujet, autorite, maintenant, langue, fixture } = entree;
  if (!fixture || process.env.NODE_ENV !== 'test' || source.type !== 'json') {
    throw new Error('Référence B réservée aux fixtures JSON de test.');
  }
  if (entree.theme !== 'recuperation') throw new Error('Thème non prévu dans la référence B.');
  const debut = maintenant();
  const b = periodeAutorisee(sujet, debut, autorite);
  let bilanLu = 0;
  const abstention = () => ({ reponse: reponseAssistant(null, langue), bilanLu });
  if (!b) return abstention();

  const projection = await source
    .lire(async (d) => {
      if (!(await d.usagers.parId(sujet))) return null;
      const r = await periodeRecuperation(d, sujet, debut);
      if (!r) return null;
      bilanLu += 1;
      const jour = dateDuJour(debut);
      const apres = Math.max(r.debut, b.debut);
      const bilans = (await d.bilansRecuperation.deAthlete(sujet)).filter((x) => {
        const saisi = instantValide(x.saisiLe);
        // Même milliseconde = ordre incertain ; abstention conservatrice.
        return (
          x.athleteId === sujet && x.dateBilan === jour && saisi !== null && saisi > apres && saisi <= debut.getTime()
        );
      });
      const dernier = bilans.length === 1 ? bilans[0] : undefined;
      if (!dernier) return null;
      const indice = indiceRecuperation({
        accord: true,
        bilans: [
          {
            date: dernier.dateBilan,
            fatigue: dernier.fatigue,
            sommeilMin: dernier.sommeilMin,
            qualiteSommeil: dernier.qualiteSommeil,
          },
        ],
        aujourdhui: jour,
        chargeRecente: null,
        chargePrecedente: null,
      });
      if (indice.valeur === null || !Number.isFinite(indice.valeur)) return null;
      return { r, derive: { valeur: indice.valeur, version: indice.version } satisfies DeriveMinimal };
    })
    .catch(() => null);
  if (!projection) return abstention();

  // Simuler une revocation entre calcul et restitution. Une vraie implémentation
  // devra sérialiser/borner les droits et la restitution ; ce double n'est pas
  // une preuve de concurrence distribuée.
  try {
    await entree.avantRestitution?.();
  } catch {
    return abstention();
  }
  const fin = maintenant();
  if (!Number.isFinite(fin.getTime()) || fin.getTime() < debut.getTime() || dateDuJour(fin) !== dateDuJour(debut)) {
    return abstention();
  }
  if (!memePeriode(periodeAutorisee(sujet, fin, autorite), b)) return abstention();
  const rFinale = await source.lire((d) => periodeRecuperation(d, sujet, fin)).catch(() => null);
  if (!memePeriode(rFinale, projection.r)) return abstention();
  // Le droit B peut changer pendant la dernière lecture récupération elle-même.
  const restitution = maintenant();
  if (
    !Number.isFinite(restitution.getTime()) ||
    restitution.getTime() < fin.getTime() ||
    dateDuJour(restitution) !== dateDuJour(debut) ||
    !memePeriode(periodeAutorisee(sujet, restitution, autorite), b)
  ) {
    return abstention();
  }
  return { reponse: reponseAssistant(projection.derive, langue), bilanLu };
}
