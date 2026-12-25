'use server';

import { revalidatePath } from 'next/cache';
import { NOTE_COMPARAISON_MAX, TEMPERATURE_MAX, TEMPERATURE_MIN, VENTS, type Vent } from '@/lib/domain/comparateur';
import { validerMesure } from '@/lib/domain/mesures';
import { validerRapport } from '@/lib/domain/rapports';
import { dateDuJour, nettoyerTexte } from '@/lib/domain/validation';
import { getT, type MessageKey } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import {
  ajouterMesure,
  corrigerMesure,
  creerRapport,
  effacerMesure,
  enregistrerConditions,
  garderComparaison,
  retirerComparaison,
  retirerMesure,
  supprimerRapport,
} from '@/lib/serveur/lab';
import { compteOuConnexion, ouvrir, refusDeLimite, refusTraduit, sousLaLimite } from './aides-social';
import { erreursPar, texteDe, valeursDe, type EtatForm } from './formulaire';

/**
 * Gestes du Performance Lab (docs/performance-lab.md) : mesures, conditions d'une sortie, comparaisons gardées et
 * rapports. Le serveur vérifie que tout appartient à la personne ; ici se décident la limite, la lecture du formulaire
 * et la page où elle arrive.
 */
const LAB = '/mon-espace/lab';
const CHAMPS_MESURE = ['indicateur', 'source', 'valeur', 'date', 'methode', 'realisePar', 'note'] as const;
const CHAMPS_CONDITIONS = ['temperature', 'vent'] as const;
const CHAMPS_RAPPORT = ['titre', 'debut', 'semaines', 'note'] as const;

/** Un geste du Lab : compte, limite, refus dans la langue de la page avec ce qui était écrit, puis le Lab à jour. */
async function geste<T>(
  page: string,
  valeurs: Record<string, string> | undefined,
  agir: (usagerId: string) => Promise<T>,
): Promise<{ refus: EtatForm } | { rendu: T }> {
  const usager = await compteOuConnexion(page);
  if (!(await sousLaLimite('lab-geste', usager.id))) {
    return { refus: { message: await refusDeLimite('lab-geste'), valeurs } };
  }
  try {
    const rendu = await agir(usager.id);
    revalidatePath(LAB, 'layout');
    return { rendu };
  } catch (erreur) {
    return { refus: { ...(await refusTraduit(erreur)), valeurs } };
  }
}

async function reussite(cle: MessageKey): Promise<EtatForm> {
  return { reussi: true, message: getT(await langueDeLaRequete())(cle) };
}

/** Lit une mesure saisie ; un refus revient sous son champ, avec tout ce qui était écrit. */
async function lireMesure(formData: FormData) {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, CHAMPS_MESURE);
  const saisie = Object.fromEntries(CHAMPS_MESURE.map((nom) => [nom, valeurs[nom] ?? ''])) as Record<
    (typeof CHAMPS_MESURE)[number],
    string
  >;
  const lue = validerMesure(saisie, dateDuJour(new Date()), langue);
  if (lue.ok) return { valide: lue.valeur, valeurs };
  return { refus: { message: getT(langue)('forms.fixFields'), erreurs: erreursPar(lue.erreurs), valeurs } };
}

export async function ajouterMaMesure(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = `${LAB}/mesures`;
  await compteOuConnexion(page);
  const { valide, refus, valeurs } = { valide: undefined, refus: undefined, ...(await lireMesure(formData)) };
  if (!valide) return refus ?? {};
  const resultat = await geste(page, valeurs, (usagerId) => ajouterMesure(usagerId, valide));
  return 'refus' in resultat ? resultat.refus : reussite('lab.done.measureAdded');
}

/** Remplace une mesure ; la page se rouvre sans le formulaire de correction. */
export async function corrigerMaMesure(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = `${LAB}/mesures`;
  await compteOuConnexion(page);
  const { valide, refus, valeurs } = { valide: undefined, refus: undefined, ...(await lireMesure(formData)) };
  if (!valide) return refus ?? {};
  const resultat = await geste(page, valeurs, (usagerId) =>
    corrigerMesure(usagerId, texteDe(formData, 'mesureId'), valide),
  );
  if ('refus' in resultat) return resultat.refus;
  return ouvrir(`${page}?avis=corrigee`);
}

export async function retirerMaMesure(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await geste(`${LAB}/mesures`, undefined, (usagerId) =>
    retirerMesure(usagerId, texteDe(formData, 'mesureId')),
  );
  return 'refus' in resultat ? resultat.refus : reussite('lab.done.measureWithdrawn');
}

export async function effacerMaMesure(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await geste(`${LAB}/mesures`, undefined, (usagerId) =>
    effacerMesure(usagerId, texteDe(formData, 'mesureId')),
  );
  return 'refus' in resultat ? resultat.refus : reussite('lab.done.measureErased');
}

/** Température en degrés entiers : « 12 », « -5 », « −5 ». Vide : non notée. */
function lireTemperature(brut: string): number | null | undefined {
  const texte = brut.trim().replace('\u2212', '-');
  if (texte === '') return null;
  if (!/^-?\d{1,2}$/.test(texte)) return undefined;
  const valeur = Number(texte);
  return valeur >= TEMPERATURE_MIN && valeur <= TEMPERATURE_MAX ? valeur : undefined;
}

export async function noterConditions(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const sortieId = texteDe(formData, 'sortieId');
  const page = '/mon-espace/sorties';
  await compteOuConnexion(page);
  const valeurs = valeursDe(formData, CHAMPS_CONDITIONS);
  const t = getT(await langueDeLaRequete());
  const temperatureC = lireTemperature(texteDe(formData, 'temperature'));
  if (temperatureC === undefined) {
    const message = t('lab.errors.temperature', { min: `\u2212${-TEMPERATURE_MIN}`, max: TEMPERATURE_MAX });
    return { message: t('forms.fixFields'), erreurs: { temperature: message }, valeurs };
  }
  const vent = VENTS.find((nom) => nom === texteDe(formData, 'vent')) ?? null;
  const resultat = await geste(page, valeurs, (usagerId) =>
    enregistrerConditions(usagerId, sortieId, { temperatureC, vent: vent satisfies Vent | null }),
  );
  if ('refus' in resultat) return resultat.refus;
  revalidatePath(`${page}/${sortieId}`);
  return { ...(await reussite('lab.done.conditionsSaved')), valeurs };
}

export async function garderMaComparaison(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = `${LAB}/comparer`;
  await compteOuConnexion(page);
  const valeurs = valeursDe(formData, ['note']);
  const note = nettoyerTexte(texteDe(formData, 'note'), true);
  if ([...note].length > NOTE_COMPARAISON_MAX) {
    const t = getT(await langueDeLaRequete());
    const message = t('lab.errors.tooLong', { max: NOTE_COMPARAISON_MAX });
    return { message: t('forms.fixFields'), erreurs: { note: message }, valeurs };
  }
  const resultat = await geste(page, valeurs, (usagerId) =>
    garderComparaison(usagerId, texteDe(formData, 'a'), texteDe(formData, 'b'), note),
  );
  return 'refus' in resultat ? resultat.refus : { ...(await reussite('lab.done.comparisonKept')), valeurs };
}

export async function retirerMaComparaison(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const resultat = await geste(`${LAB}/comparer`, undefined, (usagerId) =>
    retirerComparaison(usagerId, texteDe(formData, 'comparaisonId')),
  );
  return 'refus' in resultat ? resultat.refus : reussite('lab.done.comparisonRemoved');
}

/** Crée un rapport et l'ouvre. */
export async function creerMonRapport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = `${LAB}/rapports`;
  await compteOuConnexion(page);
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, CHAMPS_RAPPORT);
  const lu = validerRapport(
    {
      titre: texteDe(formData, 'titre'),
      note: texteDe(formData, 'note'),
      debut: texteDe(formData, 'debut'),
      semaines: texteDe(formData, 'semaines'),
    },
    dateDuJour(new Date()),
    langue,
  );
  if (!lu.ok) return { message: getT(langue)('forms.fixFields'), erreurs: erreursPar(lu.erreurs), valeurs };
  const resultat = await geste(page, valeurs, (usagerId) => creerRapport(usagerId, lu.valeur));
  if ('refus' in resultat) return resultat.refus;
  return ouvrir(`${page}/${resultat.rendu}`);
}

export async function supprimerMonRapport(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const page = `${LAB}/rapports`;
  const resultat = await geste(page, undefined, (usagerId) =>
    supprimerRapport(usagerId, texteDe(formData, 'rapportId')),
  );
  if ('refus' in resultat) return resultat.refus;
  return ouvrir(`${page}?avis=supprime`);
}
