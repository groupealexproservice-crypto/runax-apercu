import 'server-only';
import type { Vue } from '@/lib/domain/communaute';
import {
  activation,
  cohortes,
  FENETRE_ACTIFS_JOURS,
  FENETRE_INSCRIPTIONS_JOURS,
  premierMoisSuivi,
  type Cohorte,
  type Part,
} from '@/lib/domain/indicateurs';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { exigerEquipe } from './acces-equipe';
import { maintenantDe, stockageDe, type Depots, type OptionsStockage } from './depots';

/** Dernière semaine close d'un challenge : les personnes qui l'ont validée, sur celles qui y étaient inscrites. */
export interface SemaineClose {
  campagneId: string;
  titre: string;
  numero: number;
  debut: string;
  fin: string;
  part: Part;
}

export interface CodeSuivi {
  marqueId: string;
  marque: string;
  avantage: string;
  lus: number;
  /** Utilisations déclarées par la marque ; null tant qu'elle n'a rien déclaré. */
  declares: number | null;
  declaresLe: string | null;
}

export interface LectureIndicateurs {
  leJour: string;
  adresses: Part;
  activation: Part;
  retour: Cohorte[];
  /** Membres actifs, sur tous les comptes. */
  actifs: Part;
  semaines: SemaineClose[];
  doublons: number;
  messages: Part;
  codes: CodeSuivi[];
}

async function semainesCloses(
  d: Depots,
  campagnes: readonly { id: string; titreFr: string }[],
): Promise<SemaineClose[]> {
  const closes = await d.campagnePeriodes.liste({ campagneId: campagnes.map(({ id }) => id), etat: 'close' });
  const lignes: SemaineClose[] = [];
  for (const { id, titreFr } of campagnes) {
    const derniere = closes.filter((p) => p.campagneId === id).sort((a, b) => b.numero - a.numero)[0];
    if (!derniere) continue;
    const { numero, debut, fin } = derniere;
    // Les deux nombres se comptent sur les mêmes lignes : un compte supprimé en sort des deux côtés.
    const nombre = await d.campagneAdmissibilites.compter({ periodeId: derniere.id, admissible: true });
    const sur = await d.campagneAdmissibilites.compter({ periodeId: derniere.id });
    lignes.push({ campagneId: id, titre: titreFr, numero, debut, fin, part: { nombre, sur } });
  }
  return lignes;
}

async function sortiesEnDouble(d: Depots, campagnes: readonly { id: string }[]): Promise<number> {
  const doublons = await d.campagneContributions.liste({
    campagneId: campagnes.map(({ id }) => id),
    raison: 'doublon',
  });
  // La même sortie peut être dans plusieurs challenges.
  return new Set(doublons.map(({ sortieId }) => sortieId)).size;
}

async function messagesAppliques(d: Depots): Promise<Part> {
  const nombre = await d.receptions.compter({ statut: 'appliquee' });
  const echecs = await d.receptions.compter({ statut: 'echec' });
  const abandons = await d.receptions.compter({ statut: 'ignoree', raison: 'abandon' });
  return { nombre, sur: nombre + echecs + abandons };
}

async function codesSuivis(d: Depots): Promise<CodeSuivi[]> {
  const marques = await d.marques.liste({ demonstration: false });
  const partenariats = await d.partenariats.liste({ marqueId: marques.map(({ id }) => id) });
  const avantages = await d.avantages.liste({ partenariatId: partenariats.map(({ id }) => id) });
  const lignes: CodeSuivi[] = [];
  for (const { id, partenariatId, titreFr, utilisations, utilisationsLe } of avantages) {
    const marque = marques.find((m) => m.id === partenariats.find((p) => p.id === partenariatId)?.marqueId);
    if (!marque) continue;
    lignes.push({
      marqueId: marque.id,
      marque: marque.nom,
      avantage: titreFr,
      lus: await d.codesRemis.compter({ avantageId: id }),
      declares: utilisations,
      declaresLe: utilisationsLe,
    });
  }
  return lignes;
}

/** Indicateurs du jour, recalculés à chaque lecture : rien n'en est gardé, et aucun ne dit de qui il s'agit. */
export async function lireIndicateurs(vue: Vue, options?: OptionsStockage): Promise<LectureIndicateurs> {
  exigerEquipe(vue);
  const leJour = dateDuJour(maintenantDe(options));
  const premier = premierMoisSuivi(leJour);
  return stockageDe(options).lire(async (d) => {
    // Minuit UTC précède minuit à Montréal : le tri se fait ensuite au jour de Montréal.
    const comptes = (await d.usagers.inscritsDepuis(new Date(`${premier}T00:00:00Z`)))
      .map(({ id, creeLe, confirme }) => ({ id, jour: dateDuJour(new Date(creeLe)), confirme }))
      .filter(({ jour }) => jour >= premier);
    const nouveaux = comptes.filter(({ jour }) => jour > ajouterJoursIso(leJour, -FENETRE_INSCRIPTIONS_JOURS));
    const jours = await d.sorties.joursActifs(premier, leJour);
    const recents = jours.filter(({ date }) => date > ajouterJoursIso(leJour, -FENETRE_ACTIFS_JOURS));
    const campagnes = await d.campagnes.liste({ demonstration: false, statut: ['publiee', 'archivee'] });
    return {
      leJour,
      adresses: { nombre: nouveaux.filter(({ confirme }) => confirme).length, sur: nouveaux.length },
      activation: activation(nouveaux, jours, leJour),
      retour: cohortes(comptes, jours, leJour),
      actifs: { nombre: new Set(recents.map(({ auteurId }) => auteurId)).size, sur: await d.usagers.compter() },
      semaines: await semainesCloses(d, campagnes),
      doublons: await sortiesEnDouble(d, campagnes),
      messages: await messagesAppliques(d),
      codes: await codesSuivis(d),
    };
  });
}
