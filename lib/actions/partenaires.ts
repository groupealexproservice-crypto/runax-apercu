'use server';

import { revalidatePath } from 'next/cache';
import { estSlug } from '@/lib/domain/campagnes';
import { formaterEntier } from '@/lib/domain/formats';
import {
  ENTREPRISE_MAX,
  MESSAGE_DEMANDE_MAX,
  MESSAGE_DEMANDE_MIN,
  NOM_CONTACT_MAX,
  validerDemande,
  type ChampDemande,
} from '@/lib/domain/partenaires';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import { autoriser } from '@/lib/serveur/limitation';
import { confirmer, envoyerDemande, lireCode, noterUtilisations } from '@/lib/serveur/partenaires';
import { adresseClient } from '@/lib/serveur/requete';
import { vueDe } from '@/lib/serveur/vue';
import { compteOuConnexion, refusDeLimite, refusDeSaisie, refusTraduit, sousLaLimite } from './aides-social';
import { caseCochee, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Partenaires des challenges collectifs (docs/partenaires.md) : demande publique, code d'une personne inscrite, gestes
 * d'une marque dans son espace. Réponses dans la langue de la page. Les gestes de l'équipe sont dans
 * ./partenaires-equipe.ts.
 */
const UNE_HEURE = 60 * 60 * 1000;
/** Demandes gardées par heure : depuis une même connexion, puis pour tout le site. */
const LIMITE_CONNEXION = 5;
const LIMITE_SITE = 40;
const ESPACE = '/mon-espace/partenaire';

const BORNES: Partial<Record<ChampDemande, [number, number]>> = {
  entreprise: [2, ENTREPRISE_MAX],
  nom: [2, NOM_CONTACT_MAX],
  message: [MESSAGE_DEMANDE_MIN, MESSAGE_DEMANDE_MAX],
};

/** Demande d'une marque, sans compte. Rien ne part par courriel : l'équipe la lit dans l'administration. */
export async function demanderPartenariat(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const t = getT(langue);
  const valeurs = valeursDe(formData, ['entreprise', 'nom', 'courriel', 'message', 'accord']);
  const saisie = {
    entreprise: texteDe(formData, 'entreprise'),
    nom: texteDe(formData, 'nom'),
    courriel: texteDe(formData, 'courriel'),
    message: texteDe(formData, 'message'),
    accord: caseCochee(formData, 'accord'),
  };
  const validation = validerDemande(saisie);
  if (!validation.ok) {
    const { erreurs: phrases } = textesPartenaires[langue].page.demande;
    const erreurs = Object.fromEntries(
      (validation.erreurs as { champ: ChampDemande }[]).map(({ champ }) => {
        const [min, max] = (BORNES[champ] ?? [0, 0]).map((borne) => formaterEntier(borne, langue)) as [string, string];
        return [champ, remplir(phrases[champ], { min, max })];
      }),
    );
    return { message: t('forms.fixFields'), erreurs, valeurs };
  }
  return sousPanne({ sujet: 'demandePartenariat', valeurs }, async (ecrire) => {
    const permise =
      (await autoriser(`partenariat-ip:${await adresseClient()}`, LIMITE_CONNEXION, UNE_HEURE)) &&
      (await autoriser('partenariat-site', LIMITE_SITE, UNE_HEURE));
    if (!permise) return { message: t('partners.requestLimited'), valeurs };
    try {
      await ecrire(() => envoyerDemande(saisie, langue));
    } catch (erreur) {
      return { ...(await refusTraduit(erreur)), valeurs };
    }
    return { reussi: true, message: t('partners.requestSent') };
  });
}

/** Donne son code à une personne inscrite. Le code lui-même se lit ensuite sur la page. */
export async function lireMonCode(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const slug = texteDe(formData, 'slug');
  const page = estSlug(slug) ? `/challenges/${slug}` : '/challenges';
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await compteOuConnexion(page);
    if (!(await sousLaLimite('partenaire-geste', usager.id)))
      return { message: await refusDeLimite('partenaire-geste') };
    try {
      await ecrire(() => lireCode(usager.id, texteDe(formData, 'avantageId')));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(page);
    return { reussi: true, message: getT(await langueDeLaRequete())('partners.codeShown') };
  });
}

/** Une marque confirme qu'un lot ou un code est disponible, ou retire sa confirmation. */
export async function confirmerDisponibilite(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await compteOuConnexion(ESPACE);
    if (!(await sousLaLimite('partenaire-geste', usager.id)))
      return { message: await refusDeLimite('partenaire-geste') };
    const confirme = texteDe(formData, 'geste') === 'confirmer';
    const type = texteDe(formData, 'type') === 'lot' ? 'lot' : 'avantage';
    try {
      await ecrire(() => confirmer(vueDe(usager), { type, id: texteDe(formData, 'id'), confirme }));
    } catch (erreur) {
      return refusTraduit(erreur);
    }
    revalidatePath(ESPACE);
    const t = getT(await langueDeLaRequete());
    return { reussi: true, message: t(confirme ? 'partners.confirmed' : 'partners.unconfirmed') };
  });
}

/** Nombre d'utilisations d'un code, donné par la marque. */
export async function enregistrerUtilisations(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  return sousPanne({ sujet: 'saisie', valeurs: valeursDe(formData, ['utilisations']) }, async (ecrire) => {
    const usager = await compteOuConnexion(ESPACE);
    if (!(await sousLaLimite('partenaire-geste', usager.id)))
      return { message: await refusDeLimite('partenaire-geste') };
    try {
      await ecrire(() =>
        noterUtilisations(vueDe(usager), texteDe(formData, 'avantageId'), texteDe(formData, 'utilisations')),
      );
    } catch (erreur) {
      return refusDeSaisie(erreur, formData, ['utilisations']);
    }
    revalidatePath(ESPACE);
    return {
      reussi: true,
      message: getT(await langueDeLaRequete())('partners.usesSaved'),
      valeurs: valeursDe(formData, ['utilisations']),
    };
  });
}
