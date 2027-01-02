import { catalogueOffres } from '@/lib/domain/catalogue-offres';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { droitsDuForfait } from '@/lib/domain/permissions-forfait';
import { formaterMontant } from '@/lib/domain/taxes';
import type { Locale } from '@/lib/i18n/locales';
import { textesGestionAbonnement } from '@/lib/i18n/textes/gestion-abonnement';

/** Comparateur des quatre offres. Les prix viennent du catalogue, avant taxes. */
export function ComparateurOffres({ langue, forfaitActuel }: { langue: Locale; forfaitActuel?: string }) {
  const t = textesGestionAbonnement[langue];
  const offres = catalogueOffres();
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="comparateur-legende">
      <table className="table">
        <caption id="comparateur-legende">{t.comparateur}</caption>
        <thead>
          <tr>
            <th scope="col">{t.offre}</th>
            <th scope="col">{t.prix}</th>
            <th scope="col">{t.taxes}</th>
            <th scope="col">{t.droits}</th>
          </tr>
        </thead>
        <tbody>
          {offres.map((offre) => (
            <tr key={offre.code}>
              <th scope="row">
                {MARQUE} {langue === 'en' ? offre.nomEn : offre.nomFr}
                {forfaitActuel === offre.code ? ` · ${t.actuel}` : ''}
              </th>
              <td>{offre.gratuite ? t.gratuit : formaterMontant(offre.prixHtCents, langue)}</td>
              <td>
                {formaterMontant(offre.taxesQuebec.tpsCents, langue)} +{' '}
                {formaterMontant(offre.taxesQuebec.tvqCents, langue)}
              </td>
              <td>
                {droitsDuForfait(offre.code)
                  .map((droit) => t.droitsLibelles[droit])
                  .join(', ')}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
