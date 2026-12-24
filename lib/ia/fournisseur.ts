/**
 * Interface d'abstraction pour une éventuelle couche LLM optionnelle dans BENEX ATHLETIC.
 *
 * Par défaut, le fournisseur est STRICTEMENT DÉSACTIVÉ :
 * - aucun appel réseau,
 * - zéro coût API,
 * - aucune donnée membre transmise à un tiers.
 *
 * Toute activation future exige l'accord explicite d'Alexandre, une EFVP, une mise à jour
 * de la politique de confidentialité et un consentement exprès distinct des membres.
 */

export type ModeFournisseurIa = 'desactive' | 'local_regles';

export interface RequeteIa {
  /** Identifiant de cas d'usage (ex. 'explication-plan', 'resume-charge'). */
  tache: string;
  /** Données minimisées, sans identifiant direct et sans provenance Strava. */
  contexteMinimise: Record<string, string | number | boolean>;
  langue: 'fr-CA' | 'en';
}

export type ReponseIa =
  | {
      ok: true;
      mode: ModeFournisseurIa;
      texte: string;
    }
  | {
      ok: false;
      mode: 'desactive';
      raison: 'desactive_par_defaut';
      message: string;
    };

export interface FournisseurIa {
  readonly id: string;
  readonly mode: ModeFournisseurIa;
  readonly actif: boolean;
  generer(requete: RequeteIa): Promise<ReponseIa>;
}

export const fournisseurIaDesactive: FournisseurIa = {
  id: 'aucun-desactive',
  mode: 'desactive',
  actif: false,
  async generer(_requete: RequeteIa): Promise<ReponseIa> {
    return {
      ok: false,
      mode: 'desactive',
      raison: 'desactive_par_defaut',
      message:
        'La couche LLM est désactivée par défaut dans BENEX ATHLETIC (zéro appel externe, zéro coût API).',
    };
  },
};

/**
 * Retourne le fournisseur IA actif.
 * Tant qu'aucune validation produit, juridique et EFVP n'a eu lieu, retourne toujours le mode désactivé.
 */
export function obtenirFournisseurIa(): FournisseurIa {
  return fournisseurIaDesactive;
}
