import { Lien } from '@/components/i18n/Langue';
import type { Locale } from '@/lib/i18n/locales';
import { textesLab } from '@/lib/i18n/textes/lab';

/** Mon espace : la porte du Performance Lab. */
export function CarteLabEspace({ langue }: { langue: Locale }) {
  const { nom, carte } = textesLab[langue];
  return (
    <article className="seance-jour pile">
      <h2>{nom}</h2>
      <p>{carte.texte}</p>
      <div className="btn-row">
        <Lien className="btn btn--ghost" href="/mon-espace/lab">
          {carte.lien}
        </Lien>
      </div>
    </article>
  );
}
