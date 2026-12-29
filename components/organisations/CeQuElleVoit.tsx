import type { Locale } from '@/lib/i18n/locales';
import { textesOrganisations } from '@/lib/i18n/textes/organisations';

/** Ce qu'une organisation connaît d'une personne : écrit avant « Accepter », et sur la page de l'organisation. */
export function CeQuElleVoit({ langue, id }: { langue: Locale; id?: string }) {
  const { connait, jamais, partage, journal } = textesOrganisations[langue].voit;
  return (
    <ul className="liste-regles" id={id}>
      {[connait, jamais, partage, journal].map((phrase) => (
        <li key={phrase}>{phrase}</li>
      ))}
    </ul>
  );
}
