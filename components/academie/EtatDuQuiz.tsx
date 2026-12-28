import { Lien } from '@/components/i18n/Langue';
import type { ModuleAcademie } from '@/lib/domain/academie';
import type { Locale } from '@/lib/i18n/locales';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import type { BilanQuiz } from '@/lib/serveur/academie';

/** Où en est la personne dans le quiz d'un module, et le lien pour le faire, le reprendre ou le revoir. */
export function EtatDuQuiz({ lecon, bilan, langue }: { lecon: ModuleAcademie; bilan: BilanQuiz; langue: Locale }) {
  const t = textesAcademie[langue].carte;
  const { questions, gardees, dernier } = bilan;
  if (questions === 0) return null;
  let etat = accorder(t.aFaire, questions, langue);
  let geste = t.faire;
  if (gardees !== null) {
    etat = remplir(t.enCours, { n: gardees, total: questions });
    geste = t.reprendre;
  } else if (dernier) {
    etat = remplir(t.dernier, { n: dernier.correctes, total: dernier.total });
    geste = t.revoir;
  }
  return (
    <p>
      {etat}{' '}
      <Lien href={`/mon-espace/academie/${lecon.id}`}>
        {geste}
        <span className="visually-hidden"> ({lecon.titre})</span>
      </Lien>
    </p>
  );
}
