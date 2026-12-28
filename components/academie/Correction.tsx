import { Badge } from '@/components/ui/Badge';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import type { PageQuiz } from '@/lib/serveur/academie';

/**
 * Correction du dernier essai : le résultat, puis chaque question avec la réponse donnée, la bonne si elle diffère, son
 * explication et la phrase du module dont elle vient. Rendue par le serveur, après l'envoi seulement.
 */
export function Correction({ page, langue }: { page: PageQuiz; langue: Locale }) {
  const t = textesAcademie[langue];
  const [dernier] = page.corriges;
  if (!dernier) return null;
  const { numero: n, correctes, total } = dernier;
  return (
    <section aria-labelledby="correction">
      <h2 id="correction">{remplir(t.correction.titre, { n, correctes, total })}</h2>
      {page.detail.length === 0 ? <p>{t.correction.changee}</p> : null}
      <ol className="liste-modules">
        {page.detail.map((ligne, rang) => (
          <li key={ligne.id} className="carte-verre pile">
            <h3>
              {rang + 1}. {ligne.question}
            </h3>
            <div>
              <Badge variant={ligne.juste ? 'example' : 'confirm'}>
                {ligne.juste ? t.correction.juste : t.correction.aRevoir}
              </Badge>
            </div>
            <p>{remplir(t.correction.votre, { texte: ligne.reponse })}</p>
            {ligne.juste ? null : (
              <p>
                <strong>{remplir(t.correction.bonne, { texte: ligne.bonne })}</strong>
              </p>
            )}
            <p>{ligne.explication}</p>
            <p className="small">{remplir(t.correction.source, { texte: ligne.source })}</p>
          </li>
        ))}
      </ol>
      <p>{t.quiz.portee}</p>
    </section>
  );
}
