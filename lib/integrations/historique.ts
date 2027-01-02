/**
 * Import historique autorisé. Les fenêtres viennent des pages officielles lues le 2 janvier 2027.
 * Garmin Starter : historique non inclus. Garmin Enterprise : « 1 mois + » ; 31 jours est une borne prudente,
 * le détail exact attend le portail. COROS : 30 jours par demande, retour de 3 mois.
 */
import { consentementActif } from './consentement';
import { lireConfigPartenaire, partenaireOuvert, type Partenaire } from './partenaires';

export interface FenetreHistorique {
  autorise: boolean;
  joursMax: number;
  retourJours: number;
  raison: string | null;
}

export function fenetreHistorique(
  partenaire: Partenaire,
  env: Record<string, string | undefined> = process.env,
): FenetreHistorique {
  if (partenaire === 'garmin') {
    const palier = lireConfigPartenaire('garmin', env).palierGarmin;
    if (palier !== 'enterprise') {
      return {
        autorise: false,
        joursMax: 0,
        retourJours: 0,
        raison:
          'Garmin Starter : l’historique n’est pas inclus. Enterprise : 1 mois ou plus, détail en attente du portail.',
      };
    }
    return { autorise: true, joursMax: 31, retourJours: 31, raison: null };
  }
  return { autorise: true, joursMax: 30, retourJours: 92, raison: null };
}

export function importHistoriqueAutorise(
  usagerId: string,
  partenaire: Partenaire,
  debut: Date,
  fin: Date,
  maintenant: Date,
  env: Record<string, string | undefined> = process.env,
): { ok: true } | { ok: false; raison: string } {
  if (!partenaireOuvert(partenaire, env)) return { ok: false, raison: 'connecteur-ferme' };
  if (!consentementActif(usagerId, partenaire)) return { ok: false, raison: 'consentement-absent' };
  const fenetre = fenetreHistorique(partenaire, env);
  if (!fenetre.autorise) return { ok: false, raison: fenetre.raison ?? 'historique-refuse' };
  if (!(debut.getTime() < fin.getTime())) return { ok: false, raison: 'fenetre-invalide' };
  const jours = (fin.getTime() - debut.getTime()) / 86_400_000;
  if (jours > fenetre.joursMax) return { ok: false, raison: 'fenetre-trop-longue' };
  const retour = (maintenant.getTime() - debut.getTime()) / 86_400_000;
  if (retour > fenetre.retourJours) return { ok: false, raison: 'hors-retour-autorise' };
  return { ok: true };
}
