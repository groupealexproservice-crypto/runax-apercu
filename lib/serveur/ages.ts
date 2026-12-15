/**
 * Configuration des âges minimaux de l'instance (lib/domain/age.ts), lue dans l'environnement. Une valeur invalide
 * arrête le serveur au démarrage (lib/serveur/demarrage.ts) : ici, la lecture ne peut donc plus échouer.
 */
import { choixDePaysAffiches, lireConfigurationAges, type ConfigurationAges } from '@/lib/domain/age';
import type { Locale } from '@/lib/i18n/locales';

export function configurationAges(): ConfigurationAges {
  return lireConfigurationAges(process.env);
}

/**
 * Choix proposés à l'inscription, nommés dans la langue de la page : code et nom seulement. L'âge exigé n'est pas
 * envoyé à la page (filtre d'âge neutre) ; il n'apparaît qu'en cas de refus.
 */
export function paysProposes(langue: Locale): { code: string; nom: string }[] {
  return choixDePaysAffiches(configurationAges(), langue).map(({ code, nom }) => ({ code, nom }));
}
