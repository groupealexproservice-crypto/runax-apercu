import type { Locale } from '@/lib/i18n/locales';

const TEXTES = {
  fr: {
    titre: 'Rapport scientifique privé (essai)',
    explication:
      'Générer un rapport JSON de charge dérivée et de volume de course des sept derniers jours, sur vos seules courses retenues. Aucun résultat médical, aucun partage ni conservation supplémentaire.',
    bouton: 'Télécharger mon rapport charge et volume (JSON)',
  },
  en: {
    titre: 'Private scientific report (test)',
    explication:
      'Generate a JSON report of derived running load and volume over the last seven days, from your retained runs only. No medical result, sharing or additional storage.',
    bouton: 'Download my load and volume report (JSON)',
  },
} as const;

/** Affiché uniquement derrière le garde propriétaire et environnement d'essai de la page. */
export function RapportChargeVolumePrive({ langue }: { langue: Locale }) {
  const t = TEXTES[langue];
  return (
    <section className="pile" aria-labelledby="rapport-charge-volume-titre">
      <h2 id="rapport-charge-volume-titre">{t.titre}</h2>
      <p>{t.explication}</p>
      <form method="post" action="/api/rapport-charge-volume">
        <button className="btn btn--ghost" type="submit" name="rapport" value="charge-volume">
          {t.bouton}
        </button>
      </form>
    </section>
  );
}
