/**
 * Mesures du laboratoire d'une personne : elle seule les lit et les change. Aucun moteur, coach, club ou partage n'y a accès.
 * Seules les vitesses aux deux seuils se saisissent (docs/science/mesures-laboratoire-decision.md) ; une mesure d'un autre
 * type déjà gardée se voit et se supprime.
 *
 * Une paire de seuils tient en deux lignes de `lab_mesures` au même instant : midi UTC le jour du test, le même jour civil
 * à Montréal. Son identifiant est celui de la ligne du premier seuil. Chaque écriture se fait sous le verrou du compte.
 */
import { randomUUID } from 'node:crypto';
import { formaterKm } from '@/lib/domain/formats';
import { dateDuJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesZones, type RefusMesure } from '@/lib/i18n/textes/zones';
import { refusSeuils, VITESSE_MAX_KMH, VITESSE_MIN_KMH, type SeuilsSaisis } from '@/lib/performance-lab/seuils';
import { DISTANCE_30_MAX_KM, DISTANCE_30_MIN_KM } from '@/lib/performance-lab/zones-terrain';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';
import { ErreurMetier } from './erreurs';
import type { LabMesureStockee } from './modele-decrit';

const SEUIL_1 = 'vitesse-seuil-1';
const SEUIL_2 = 'vitesse-seuil-2';

/** Paires gardées par personne : une par mois pendant quinze ans. Limite technique, sans portée scientifique. */
const PAIRES_MAX = 180;

/** Refus attendu, lu dans la langue de la page (lib/i18n/textes/zones.ts). */
export class ErreurMesure extends ErreurMetier {
  readonly refus: RefusMesure;

  constructor(refus: RefusMesure) {
    super(texteDuRefus(refus, 'fr'));
    this.refus = refus;
  }

  override dans(langue: Locale): string {
    return texteDuRefus(this.refus, langue);
  }
}

/** Texte d'un refus, ses bornes comprises : le même sous un champ et dans le message d'un service. */
export function texteDuRefus(refus: RefusMesure, langue: Locale): string {
  return remplir(textesZones[langue].refus[refus], {
    min: VITESSE_MIN_KMH,
    max: VITESSE_MAX_KMH,
    ...bornes30(langue),
  });
}

/** Distances admises en 30 minutes, arrondies vers l'intérieur à la centaine de mètres. */
export function bornes30(langue: Locale): { kmMin: string; kmMax: string } {
  return {
    kmMin: formaterKm(Math.ceil(DISTANCE_30_MIN_KM * 10) * 100, langue),
    kmMax: formaterKm(Math.floor(DISTANCE_30_MAX_KM * 10) * 100, langue),
  };
}

export interface SeuilsLab extends SeuilsSaisis {
  id: string;
  corrigeLe: string | null;
}

export interface AutreMesureLab {
  id: string;
  type: string;
  valeur: number;
  unite: string;
  provenance: LabMesureStockee['provenance'];
  date: string;
  corrigeLe: string | null;
}

export interface MesuresLab {
  /** Les plus récents d'abord. */
  seuils: SeuilsLab[];
  autres: AutreMesureLab[];
}

interface Paire {
  premier: LabMesureStockee;
  second: LabMesureStockee;
}

const jourDe = (ligne: LabMesureStockee) => dateDuJour(new Date(ligne.mesureLe));
const instantDu = (date: string) => `${date}T12:00:00.000Z`;

async function lignesDe(d: Depots, usagerId: string): Promise<LabMesureStockee[]> {
  return (await d.labMesures.liste({ usagerId })).filter((ligne) => ligne.supprimeeLe === null);
}

/** Deux seuils du même jour et de la même unité forment une paire ; le reste est rendu à part. */
function apparier(lignes: readonly LabMesureStockee[]): { paires: Paire[]; seules: LabMesureStockee[] } {
  const seconds = new Map(
    lignes.filter((ligne) => ligne.type === SEUIL_2 && ligne.unite === 'km/h').map((ligne) => [jourDe(ligne), ligne]),
  );
  const paires: Paire[] = [];
  const prises = new Set<string>();
  for (const premier of lignes) {
    if (premier.type !== SEUIL_1 || premier.unite !== 'km/h') continue;
    const second = seconds.get(jourDe(premier));
    if (!second || prises.has(second.id)) continue;
    paires.push({ premier, second });
    prises.add(premier.id).add(second.id);
  }
  return { paires, seules: lignes.filter((ligne) => !prises.has(ligne.id)) };
}

/** `corrigee_le` ne précède jamais `mesure_le` : une mesure du jour corrigée avant midi UTC porte midi. */
function versSeuils({ premier, second }: Paire): SeuilsLab {
  return {
    id: premier.id,
    date: jourDe(premier),
    seuil1KmH: premier.valeur,
    seuil2KmH: second.valeur,
    corrigeLe: premier.corrigeeLe,
  };
}

export async function mesuresLabDe(usagerId: string, options?: OptionsStockage): Promise<MesuresLab> {
  const { paires, seules } = await stockageDe(options).lire(async (d) => apparier(await lignesDe(d, usagerId)));
  return {
    seuils: paires.map(versSeuils).sort((a, b) => b.date.localeCompare(a.date)),
    autres: seules
      .map((ligne) => ({
        id: ligne.id,
        type: ligne.type,
        valeur: ligne.valeur,
        unite: ligne.unite,
        provenance: ligne.provenance,
        date: jourDe(ligne),
        corrigeLe: ligne.corrigeeLe,
      }))
      .sort((a, b) => b.date.localeCompare(a.date)),
  };
}

function verifier(saisie: SeuilsSaisis, maintenant: Date): void {
  const [refus] = Object.values(refusSeuils(saisie, dateDuJour(maintenant)));
  if (refus) throw new ErreurMesure(refus);
}

/** Écrit sous le verrou du compte, avec les mesures relues après lui : deux envois simultanés se suivent. */
async function ecrire(
  usagerId: string,
  options: OptionsStockage | undefined,
  traitement: (d: Depots, lignes: LabMesureStockee[]) => Promise<void>,
): Promise<void> {
  await stockageDe(options).transaction(async (d) => {
    if (!(await d.usagers.verrouiller(usagerId))) throw ErreurMetier.traduite('account.errors.accountNotFound');
    await traitement(d, await lignesDe(d, usagerId));
  });
}

export async function ajouterSeuilsLab(
  usagerId: string,
  saisie: SeuilsSaisis,
  options?: OptionsStockage,
): Promise<void> {
  verifier(saisie, maintenantDe(options));
  await ecrire(usagerId, options, async (d, lignes) => {
    const { paires } = apparier(lignes);
    if (paires.some(({ premier }) => jourDe(premier) === saisie.date)) throw new ErreurMesure('dejaCetteDate');
    if (paires.length >= PAIRES_MAX) throw new ErreurMesure('tropDeMesures');
    for (const [type, valeur] of [
      [SEUIL_1, saisie.seuil1KmH],
      [SEUIL_2, saisie.seuil2KmH],
    ] as const) {
      await d.labMesures.inserer({
        id: randomUUID(),
        usagerId,
        type,
        valeur,
        unite: 'km/h',
        provenance: 'mesuree',
        mesureLe: instantDu(saisie.date),
        corrigeeLe: null,
        supprimeeLe: null,
      });
    }
  });
}

export async function corrigerSeuilsLab(
  usagerId: string,
  id: string,
  saisie: SeuilsSaisis,
  options?: OptionsStockage,
): Promise<void> {
  const maintenant = maintenantDe(options);
  verifier(saisie, maintenant);
  await ecrire(usagerId, options, async (d, lignes) => {
    const { paires } = apparier(lignes);
    const paire = paires.find(({ premier }) => premier.id === id);
    if (!paire) throw new ErreurMesure('introuvable');
    if (paires.some((autre) => autre !== paire && jourDe(autre.premier) === saisie.date)) {
      throw new ErreurMesure('dejaCetteDate');
    }
    const mesureLe = instantDu(saisie.date);
    const instant = maintenant.toISOString();
    const corrigeeLe = instant < mesureLe ? mesureLe : instant;
    await d.labMesures.modifier({ id: paire.premier.id }, { valeur: saisie.seuil1KmH, mesureLe, corrigeeLe });
    await d.labMesures.modifier({ id: paire.second.id }, { valeur: saisie.seuil2KmH, mesureLe, corrigeeLe });
  });
}

/** Efface la mesure, et l'autre seuil avec elle si elle fait partie d'une paire. Rien n'en est gardé. */
export async function supprimerMesureLab(usagerId: string, id: string, options?: OptionsStockage): Promise<void> {
  await ecrire(usagerId, options, async (d, lignes) => {
    const paire = apparier(lignes).paires.find(({ premier, second }) => premier.id === id || second.id === id);
    const visees = paire ? [paire.premier, paire.second] : lignes.filter((ligne) => ligne.id === id);
    if (visees.length === 0) throw new ErreurMesure('introuvable');
    for (const ligne of visees) await d.labMesures.supprimer({ id: ligne.id });
  });
}
