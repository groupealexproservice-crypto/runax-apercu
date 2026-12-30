'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { ErreurMetier } from '@/lib/serveur/erreurs';
import { deciderAlerte, definirPreferenceRappel, lireDecision, marquerRappelLu } from '@/lib/serveur/pilotage';
import { exigerUsager, usagerCourant } from '@/lib/serveur/vue';
import { caseCochee, texteDe, valeursDe, type EtatForm } from './formulaire';
import { sousPanne } from './panne-stockage';

/**
 * Rappel de saisie : la réponse s'affiche sous le formulaire, dans la langue de la page. Un délai refusé se lit sous son
 * champ, et la saisie est rendue.
 */
export async function enregistrerPreference(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  const valeurs = valeursDe(formData, ['actif', 'delai']);
  return sousPanne({ sujet: 'reglage', valeurs }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/pilotage');
    try {
      await ecrire(() => definirPreferenceRappel(usager.id, caseCochee(formData, 'actif'), Number(valeurs.delai)));
    } catch (erreur) {
      if (!(erreur instanceof ErreurMetier)) throw erreur;
      const message = erreur.dans(langue);
      return erreur.cle === 'coaching.reminder.delay'
        ? { message: getT(langue)('forms.fixFields'), erreurs: { delai: message }, valeurs }
        : { message, valeurs };
    }
    revalidatePath('/mon-espace/pilotage');
    return { reussi: true, message: getT(langue)('coaching.reminder.saved') };
  });
}

export async function voirRappel(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'geste' }, async (ecrire) => {
    const usager = await exigerUsager('/mon-espace/pilotage');
    try {
      await ecrire(() => marquerRappelLu(usager.id, texteDe(formData, 'rappelId')));
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    revalidatePath('/mon-espace/pilotage');
    return { reussi: true, message: getT(langue)('coaching.reminder.read') };
  });
}

/**
 * Décision du coach sur une alerte. L'alerte décidée disparaît de la page : l'avis passe par l'adresse du suivi, dans la
 * langue de la page. « Ajuster » ouvre le fil avec un message à écrire. Un refus reste à côté des boutons.
 */
export async function deciderAlerteCoach(_etat: EtatForm, formData: FormData): Promise<EtatForm> {
  const langue = await langueDeLaRequete();
  return sousPanne({ sujet: 'choix', valeurs: valeursDe(formData, ['note']) }, async (ecrire) => {
    const usager = await usagerCourant();
    if (!usager) return { message: getT(langue)('coaching.signIn') };
    const choix = texteDe(formData, 'decision');
    let suivi;
    try {
      suivi = await ecrire(() =>
        deciderAlerte(usager.id, texteDe(formData, 'alerteId'), lireDecision(choix), texteDe(formData, 'note')),
      );
    } catch (erreur) {
      if (erreur instanceof ErreurMetier) return { message: erreur.dans(langue) };
      throw erreur;
    }
    const page = `/mon-espace/coach/athletes/${suivi.affectationId}`;
    for (const chemin of [page, '/mon-espace/coach', '/mon-espace/pilotage']) revalidatePath(chemin);
    if (choix === 'ajustee' || choix === 'ajustee_envoyee') {
      redirect(await adresseDansLaLangue(`/mon-espace/messages/${suivi.athleteId}?brouillon=1`));
    }
    redirect(await adresseDansLaLangue(`${page}?avis=${choix === 'ignoree' ? 'alerte-ignoree' : 'alerte-validee'}`));
  });
}
