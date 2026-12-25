/**
 * Performance Lab de l'exemple : deux compétitions et deux sorties proches, importées avec leurs passages, puis des
 * mesures. Aucune de ces valeurs ne vient d'une vraie personne ; la note de chaque mesure le dit. Tout passe par les
 * fonctions du site : nature des mesures, temps estimés, comparaison et rapport sont calculés, pas écrits.
 */
import type { SaisieMesure } from '@/lib/domain/mesures';
import { validerMesure } from '@/lib/domain/mesures';
import type { SortieValidee } from '@/lib/domain/sorties';
import { debutDuJour } from '@/lib/domain/fuseaux';
import { ajouterJoursIso } from '@/lib/domain/validation';
import { accorderConsentement } from '@/lib/serveur/consentements';
import type { OptionsStockage } from '@/lib/serveur/depots';
import { creerSortie } from '@/lib/serveur/journal';
import { ajouterMesure, creerRapport, enregistrerConditions, garderComparaison } from '@/lib/serveur/lab';

const HEURE = 60 * 60 * 1000;
const NOTE = 'Valeur inventée pour la démonstration.';

/** Écart de chaque kilomètre à l'allure moyenne, en secondes : un départ prudent, un creux, une fin plus vive. */
const RELIEF = [4, 1, 0, 3, 5, 2, -1, -4, -3, -7];

interface SortieDuLab {
  jours: number;
  titre: string;
  type: SortieValidee['type'];
  km: number;
  secondesParKm: number;
  deniveleM: number;
  rpe: number;
  fcMoyenne: number;
  fcMax: number;
  meteo?: { temperatureC: number; vent: 'nul' | 'modere' };
}

/** `jours` : avant le lundi de la semaine du chargement, et avant le premier challenge de la démonstration. */
const SORTIES: readonly SortieDuLab[] = [
  {
    jours: 84,
    titre: 'Course de 5 km (démonstration)',
    type: 'course',
    km: 5,
    secondesParKm: 298,
    deniveleM: 18,
    rpe: 9,
    fcMoyenne: 172,
    fcMax: 186,
  },
  {
    jours: 77,
    titre: 'Boucle facile (démonstration)',
    type: 'facile',
    km: 8,
    secondesParKm: 352,
    deniveleM: 42,
    rpe: 4,
    fcMoyenne: 151,
    fcMax: 163,
    meteo: { temperatureC: 18, vent: 'nul' },
  },
  {
    jours: 56,
    titre: 'Course de 10 km (démonstration)',
    type: 'course',
    km: 10,
    secondesParKm: 312,
    deniveleM: 45,
    rpe: 9,
    fcMoyenne: 169,
    fcMax: 184,
  },
  {
    jours: 52,
    titre: 'Boucle facile (démonstration)',
    type: 'facile',
    km: 8.1,
    secondesParKm: 341,
    deniveleM: 45,
    rpe: 4,
    fcMoyenne: 147,
    fcMax: 160,
    meteo: { temperatureC: 14, vent: 'nul' },
  },
];

type MesureDuLab = Pick<SaisieMesure, 'indicateur' | 'source' | 'valeur'> & { jours: number };

const MESURES: readonly MesureDuLab[] = [
  ...[
    { jours: 80, valeur: '58' },
    { jours: 66, valeur: '57' },
    { jours: 52, valeur: '55' },
    { jours: 38, valeur: '56' },
    { jours: 10, valeur: '53' },
  ].map((mesure) => ({ ...mesure, indicateur: 'fc-repos', source: 'capteur' })),
  { jours: 24, indicateur: 'fc-repos', source: 'saisie', valeur: '54' },
  { jours: 56, indicateur: 'fc-max', source: 'capteur', valeur: '186' },
  { jours: 45, indicateur: 'fc-seuil-2', source: 'laboratoire', valeur: '168' },
  { jours: 45, indicateur: 'allure-seuil-2', source: 'laboratoire', valeur: '5:06' },
  { jours: 45, indicateur: 'vo2max', source: 'laboratoire', valeur: '44,5' },
  { jours: 12, indicateur: 'vo2max', source: 'montre', valeur: '47' },
];

export async function chargerLabDemonstration(
  usagerId: string,
  { lundi, aujourdhui, fuseau }: { lundi: string; aujourdhui: string; fuseau: string },
  options: Required<Pick<OptionsStockage, 'stockage' | 'maintenant'>>,
): Promise<void> {
  const jour = (avant: number) => ajouterJoursIso(lundi, -avant);
  const alors = (avant: number, heure: number) => ({
    stockage: options.stockage,
    maintenant: new Date(Date.parse(debutDuJour(jour(avant), fuseau)) + heure * HEURE),
  });

  await accorderConsentement(usagerId, 'sante', 'fr', alors(90, 9));
  await accorderConsentement(usagerId, 'performance-lab', 'fr', alors(90, 9));

  const boucles: string[] = [];
  for (const sortie of SORTIES) {
    const secondes = Array.from(
      { length: Math.floor(sortie.km) },
      (_, rang) => sortie.secondesParKm + (RELIEF[rang % RELIEF.length] ?? 0),
    );
    const reste = Math.round((sortie.km % 1) * sortie.secondesParKm);
    const id = await creerSortie(
      usagerId,
      {
        date: jour(sortie.jours),
        type: sortie.type,
        sport: 'course',
        terrain: 'route',
        titre: sortie.titre,
        distanceM: Math.round(sortie.km * 1000),
        dureeS: secondes.reduce((somme, s) => somme + s, 0) + reste,
        deniveleM: sortie.deniveleM,
        notes: '',
        ressenti: '',
        rpe: sortie.rpe,
      },
      'fichier',
      alors(sortie.jours, 18),
      { fcMoyenne: sortie.fcMoyenne, fcMax: sortie.fcMax },
      undefined,
      { cadenceMoyenne: null, empreinteFichier: null, tours: null, passages: { v: 1, secondes } },
    );
    if (sortie.meteo) {
      boucles.push(id);
      await enregistrerConditions(usagerId, id, sortie.meteo, alors(sortie.jours, 19));
    }
  }

  for (const { jours, ...valeur } of MESURES) {
    const laboratoire = valeur.source === 'laboratoire';
    const valide = validerMesure(
      {
        ...valeur,
        date: jour(jours),
        methode: laboratoire ? 'Test sur tapis (fictif)' : '',
        realisePar: laboratoire ? 'Laboratoire fictif' : '',
        note: NOTE,
      },
      aujourdhui,
      'fr',
    );
    if (!valide.ok) throw new Error(`Mesure de démonstration refusée : ${valeur.indicateur}`);
    await ajouterMesure(usagerId, valide.valeur, alors(jours, 20));
  }

  const [avant, apres] = boucles;
  if (avant && apres)
    await garderComparaison(usagerId, avant, apres, 'Même boucle, à trois semaines d’écart.', options);
  await creerRapport(usagerId, { titre: 'Bilan de démonstration', note: NOTE, debut: jour(56), semaines: 4 }, options);
}
