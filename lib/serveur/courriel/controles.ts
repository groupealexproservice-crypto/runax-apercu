/**
 * Contrôles appliqués à chaque message, quel que soit l'adaptateur : une seule adresse bien formée, aucun saut de
 * ligne dans les en-têtes, un texte non vide, et la liste blanche des essais lorsqu'elle est active.
 */
import { courrielValide } from '@/lib/domain/comptes';
import { ErreurEnvoiCourriel, type EnvoiCourriel, type MessageCourriel } from './types';

const SUJET_MAX = 200;
/** Caractères qui permettraient plusieurs destinataires ou une injection d'en-tête. */
const CARACTERES_INTERDITS = /[\s<>(),;:"\\[\]]/;

/** Domaine d'une adresse, en minuscules. */
export function domaineDe(adresse: string): string {
  return adresse.slice(adresse.lastIndexOf('@') + 1).toLowerCase();
}

/** Adresse seule, depuis « Nom <adresse> » ou « adresse ». Retourne undefined si elle est invalide. */
export function extraireAdresse(expediteur: string): string | undefined {
  const entreChevrons = /<([^<>]+)>\s*$/.exec(expediteur);
  const adresse = (entreChevrons ? entreChevrons[1] : expediteur)?.trim() ?? '';
  return adresseSimple(adresse) ? adresse : undefined;
}

function adresseSimple(adresse: string): boolean {
  return courrielValide(adresse) && !CARACTERES_INTERDITS.test(adresse);
}

/** Refuse un message mal formé avant tout envoi. */
export function verifierMessage(message: MessageCourriel): void {
  if (!adresseSimple(message.a))
    throw new ErreurEnvoiCourriel('Adresse du destinataire invalide : message non envoyé.');
  if (message.sujet.trim() === '' || message.sujet.length > SUJET_MAX || /[\r\n]/.test(message.sujet)) {
    throw new ErreurEnvoiCourriel('Sujet invalide : message non envoyé.');
  }
  if (message.texte.trim() === '') throw new ErreurEnvoiCourriel('Texte vide : message non envoyé.');
}

/** Enveloppe un adaptateur : contrôles du message, puis liste blanche si elle n'est pas vide. */
export function avecControles(base: EnvoiCourriel, domainesAutorises: readonly string[]): EnvoiCourriel {
  const permis = new Set(domainesAutorises.map((d) => d.toLowerCase()));
  return {
    mode: base.mode,
    async envoyer(message) {
      verifierMessage(message);
      if (permis.size > 0 && !permis.has(domaineDe(message.a))) {
        throw new ErreurEnvoiCourriel('Destinataire hors de la liste blanche des essais : message non envoyé.');
      }
      return base.envoyer(message);
    },
  };
}
