import { creerPageEspace } from '@/components/ecosysteme/pages';
import { Lien } from '@/components/i18n/Langue';
import { moduleDansLaLangue, MODULES, PARCOURS } from '@/lib/domain/academie';
import { accorder } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import { nombreDeQuestions } from '@/lib/serveur/academie';

const page = creerPageEspace('academy');

export const generateMetadata = page.generateMetadata;

/** Ce que l'Académie contient vraiment : ses parcours et leurs quiz, les cours écrits, et ce qui n'existe pas encore. */
export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesAcademie[langue];
  return (
    <>
      {await page.Page()}
      <section className="sec sec--tight" aria-labelledby="parcours">
        <div className="wrap pile">
          <h2 id="parcours">{t.vitrine.titre}</h2>
          <p>{t.vitrine.texte}</p>
          <ul className="grid grid--2 liste-simple">
            {PARCOURS.map((parcours) => (
              <li key={parcours.id} className="card">
                <h3>{t.parcours[parcours.id].titre}</h3>
                <p>{t.parcours[parcours.id].but}</p>
                <ul className="liste-regles">
                  {MODULES.filter(({ id }) => (parcours.modules as readonly string[]).includes(id)).map((lecon) => (
                    <li key={lecon.id}>
                      {moduleDansLaLangue(lecon, langue).titre} (
                      {accorder(t.vitrine.questions, nombreDeQuestions(lecon.id), langue)})
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p>
            <Lien href="/apprendre">{t.vitrine.cours}</Lien>
          </p>
          <p>
            <Lien href="/outils/nutrition-sportive">{t.calculateur}</Lien>
          </p>
          <p>{t.relecture}</p>
          <h2>{t.vitrine.productionTitre}</h2>
          <ul className="liste-regles">
            {t.vitrine.production.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
          <h2>{t.vitrine.limitesTitre}</h2>
          <ul className="liste-regles">
            {t.vitrine.limites.map((limite) => (
              <li key={limite}>{limite}</li>
            ))}
          </ul>
        </div>
      </section>
    </>
  );
}
