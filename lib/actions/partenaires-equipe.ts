'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import type { Vue } from '@/lib/domain/communaute';
import { SEMAINES_MAX } from '@/lib/domain/concours';
import {
  validerAccord,
  validerAvantage,
  validerLot,
  validerMarque,
  validerPartenariat,
  type SaisieAccord,
  type SaisieAvantage,
  type SaisieLot,
  type SaisieMarque,
  type SaisiePartenariat,
} from '@/lib/domain/partenaires';
import { dateDuJour, type Resultat } from '@/lib/domain/validation';
import {
  approuverPartenariat,
  confirmer,
  creerMarque,
  enregistrerAvantage,
  enregistrerLot,
  fermerAcces,
  modifierMarque,
  modifierPartenariat,
  ouvrirAcces,
  proposerPartenariat,
  retirerPartenariat,
  signerAccord,
  supprimerAvantage,
  supprimerDemande,
  supprimerLot,
  terminerAccord,
  traiterDemande,
} from '@/lib/serveur/partenaires';
import { equipe, GESTE_INCONNU, MESSAGE_EQUIPE, refus } from './aides-equipe';
import { caseCochee, erreursPar, MESSAGE_CORRIGER, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/** Gestes de l'équipe sur les marques partenaires (/administration/partenaires). Pages et réponses en français. */
const LISTE = '/administration/partenaires';

const CHAMPS_MARQUE = ['nom', 'site', 'presentationFr', 'presentationEn'] as const;
const CHAMPS_ACCORD = ['accordLe', 'accordReference'] as const;
const CHAMPS_PARTENARIAT = ['texteFr', 'texteEn', 'brief'] as const;
const CHAMPS_LOT = ['titreFr', 'titreEn', 'detailsFr', 'detailsEn', 'quantite', 'valeur', 'semaine'] as const;
const CHAMPS_CODE = [
  'titreFr',
  'titreEn',
  'conditionsFr',
  'conditionsEn',
  'code',
  'debut',
  'fin',
  'acces',
] as const satisfies readonly (keyof SaisieAvantage)[];

function rafraichir(marqueId?: string): void {
  revalidatePath(LISTE);
  if (marqueId) revalidatePath(`${LISTE}/${marqueId}`);
  revalidatePath('/partenaires');
  revalidatePath('/challenges', 'layout');
}

/** Lit une saisie, la contrôle, puis l'enregistre. Un refus revient sous son champ, avec tout ce qui était écrit. */
async function enregistrer<T extends object>(
  formData: FormData,
  champs: readonly string[],
  valider: (saisie: T) => Resultat<unknown>,
  garder: (vue: Vue, saisie: T) => Promise<{ message: string; vider?: boolean }>,
): Promise<EtatForm> {
  const valeurs = valeursDe(formData, champs);
  return sousPanne({ sujet: 'equipe', valeurs }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const saisie = valeurs as unknown as T;
    const validation = valider(saisie);
    if (!validation.ok) return { message: MESSAGE_CORRIGER, erreurs: erreursPar(validation.erreurs), valeurs };
    try {
      const { message, vider } = await ecrire(() => garder(vue, saisie));
      rafraichir(texteDe(formData, 'marqueId'));
      return { reussi: true, message, ...(vider ? {} : { valeurs }) };
    } catch (erreur) {
      return refus(erreur, valeurs);
    }
  });
}

/** Crée la fiche d'une marque, ou la corrige si son identifiant est donné. */
export async function enregistrerMarque(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const marqueId = texteDe(formData, 'marqueId');
  let nouvelle = '';
  const etat = await enregistrer<SaisieMarque>(formData, CHAMPS_MARQUE, validerMarque, async (vue, saisie) => {
    if (marqueId === '') {
      nouvelle = await creerMarque(vue, saisie, { demonstration: caseCochee(formData, 'demonstration') });
    } else {
      await modifierMarque(vue, marqueId, saisie);
    }
    return { message: 'Fiche enregistrée.' };
  });
  if (nouvelle !== '') redirect(`${LISTE}/${nouvelle}?avis=creee`);
  return etat.valeurs ? { ...etat, valeurs: { ...etat.valeurs, ...valeursDe(formData, ['demonstration']) } } : etat;
}

export async function enregistrerAccord(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const marqueId = texteDe(formData, 'marqueId');
  const etat = await enregistrer<SaisieAccord>(
    formData,
    CHAMPS_ACCORD,
    (saisie) => validerAccord(saisie, dateDuJour(new Date())),
    async (vue, saisie) => {
      await signerAccord(vue, marqueId, saisie);
      return { message: 'Accord noté.' };
    },
  );
  if (etat.reussi) redirect(`${LISTE}/${encodeURIComponent(marqueId)}?avis=accord`);
  return etat;
}

export async function enregistrerPartenariat(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return enregistrer<SaisiePartenariat>(formData, CHAMPS_PARTENARIAT, validerPartenariat, async (vue, saisie) => {
    await modifierPartenariat(vue, texteDe(formData, 'partenariatId'), saisie);
    return { message: 'Textes enregistrés.' };
  });
}

/** Ajoute un lot, ou corrige celui dont l'identifiant est donné. Le serveur vérifie que sa semaine existe. */
export async function enregistrerLotDeMarque(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const lotId = texteDe(formData, 'lotId');
  return enregistrer<SaisieLot>(
    formData,
    CHAMPS_LOT,
    (saisie) => validerLot(saisie, SEMAINES_MAX),
    async (vue, saisie) => {
      await enregistrerLot(vue, texteDe(formData, 'partenariatId'), lotId === '' ? null : lotId, saisie);
      return lotId === '' ? { message: 'Lot ajouté.', vider: true } : { message: 'Lot enregistré.' };
    },
  );
}

/** Ajoute un code, ou corrige celui dont l'identifiant est donné. */
export async function enregistrerCodeDeMarque(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const avantageId = texteDe(formData, 'avantageId');
  return enregistrer<SaisieAvantage>(formData, CHAMPS_CODE, validerAvantage, async (vue, saisie) => {
    await enregistrerAvantage(vue, texteDe(formData, 'partenariatId'), avantageId === '' ? null : avantageId, saisie);
    return avantageId === '' ? { message: 'Code ajouté.', vider: true } : { message: 'Code enregistré.' };
  });
}

/** Un geste sans formulaire à remplir. `terminer` rouvre la fiche en haut : tout son contenu change d'état. */
export async function gererMarque(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe', valeurs: valeursDe(formData, ['pseudo', 'campagneId']) }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const marqueId = texteDe(formData, 'marqueId');
    const id = texteDe(formData, 'id');
    const geste = texteDe(formData, 'geste');
    let message: string;
    try {
      switch (geste) {
        case 'terminer':
          await ecrire(() => terminerAccord(vue, marqueId));
          message = '';
          break;
        case 'ouvrir-acces':
          await ecrire(() => ouvrirAcces(vue, marqueId, texteDe(formData, 'pseudo')));
          message = 'Accès ouvert : la personne trouve l’espace partenaire dans Mon espace.';
          break;
        case 'fermer-acces':
          await ecrire(() => fermerAcces(vue, marqueId, id));
          message = 'Accès fermé.';
          break;
        case 'relier':
          await ecrire(() => proposerPartenariat(vue, marqueId, texteDe(formData, 'campagneId')));
          message = 'Challenge relié. Écrivez ses textes plus bas, puis approuvez le partenariat.';
          break;
        case 'approuver':
          await ecrire(() => approuverPartenariat(vue, id));
          message = 'Partenariat approuvé : la marque s’affiche sur la page du challenge.';
          break;
        case 'retirer':
          await ecrire(() => retirerPartenariat(vue, id));
          message = 'Partenariat retiré : la page du challenge ne le montre plus.';
          break;
        case 'supprimer-lot':
          await ecrire(() => supprimerLot(vue, id));
          message = 'Lot supprimé.';
          break;
        case 'supprimer-code':
          await ecrire(() => supprimerAvantage(vue, id));
          message = 'Code supprimé.';
          break;
        case 'confirmer':
        case 'deconfirmer': {
          const confirme = geste === 'confirmer';
          await ecrire(() =>
            confirmer(vue, { type: texteDe(formData, 'type') === 'lot' ? 'lot' : 'avantage', id, confirme }),
          );
          message = confirme ? 'Confirmation notée, d’après l’écrit de la marque.' : 'Confirmation retirée.';
          break;
        }
        default:
          return { message: GESTE_INCONNU };
      }
    } catch (erreur) {
      return refus(erreur, geste === 'ouvrir-acces' ? valeursDe(formData, ['pseudo']) : undefined);
    }
    rafraichir(marqueId);
    if (geste === 'terminer') redirect(`${LISTE}/${encodeURIComponent(marqueId)}?avis=termine`);
    return { reussi: true, message };
  });
}

/** Une demande reçue par le formulaire public : traitée, ou supprimée. */
export async function gererDemande(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'equipe' }, async (ecrire) => {
    const vue = await equipe();
    if (!vue) return { message: MESSAGE_EQUIPE };
    const id = texteDe(formData, 'id');
    const geste = texteDe(formData, 'geste');
    try {
      if (geste === 'traiter') await ecrire(() => traiterDemande(vue, id));
      else if (geste === 'supprimer') await ecrire(() => supprimerDemande(vue, id));
      else return { message: GESTE_INCONNU };
    } catch (erreur) {
      return refus(erreur);
    }
    rafraichir();
    return { reussi: true, message: geste === 'traiter' ? 'Demande marquée comme traitée.' : 'Demande supprimée.' };
  });
}
