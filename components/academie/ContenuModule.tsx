import { Lien } from '@/components/i18n/Langue';
import type { ModuleAcademie } from '@/lib/domain/academie';
import type { Locale } from '@/lib/i18n/locales';
import { textesAcademie } from '@/lib/i18n/textes/academie';

/** Leçon, étapes, sources et mention de relecture. Aucune bonne réponse de quiz n’y figure. */
export function ContenuModule({ lecon, langue }: { lecon: ModuleAcademie; langue: Locale }) {
  const t = textesAcademie[langue];
  return (
    <div className="pile">
      <p className="small">{t.relecture}</p>
      {lecon.lecons && lecon.lecons.length > 0 ? (
        <>
          <p>{t.lecon}</p>
          <ul className="liste-regles">
            {lecon.lecons.map((phrase) => (
              <li key={phrase}>{phrase}</li>
            ))}
          </ul>
        </>
      ) : null}
      <ol>
        {lecon.etapes.map((etape) => (
          <li key={etape}>{etape}</li>
        ))}
      </ol>
      {lecon.references && lecon.references.length > 0 ? (
        <>
          <p>{t.sources}</p>
          <ul className="liste-regles">
            {lecon.references.map((reference) => (
              <li key={reference.url}>
                <a href={reference.url} rel="noreferrer">
                  {reference.titre}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : null}
      {lecon.id === 'nutrition-autour-effort' ? (
        <p>
          <Lien href="/outils/nutrition-sportive">{t.calculateur}</Lien>
        </p>
      ) : null}
    </div>
  );
}
