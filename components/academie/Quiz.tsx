'use client';

import { useActionState, useId, type ReactNode } from 'react';
import { useLangue } from '@/components/i18n/Langue';
import { VoletDeGeste } from '@/components/ui/GesteConfirme';
import { ReponseDeListe } from '@/components/ui/ReponseDeListe';
import { gererQuiz } from '@/lib/actions/academie';
import { textesAcademie } from '@/lib/i18n/textes/academie';
import type { QuestionAffichee } from '@/lib/serveur/academie';

/**
 * Quiz d'un module : répondre, garder ses réponses, lire la correction, effacer ses essais. Le composant reste en place d'un
 * état à l'autre : la réponse du serveur se lit là où la personne a cliqué. La correction vient du serveur (`children`).
 */
export function Quiz({
  moduleId,
  version,
  questions,
  essai,
  avis,
  essais,
  children,
}: {
  moduleId: string;
  version: string;
  questions: readonly QuestionAffichee[];
  /** Essai à remplir ; vide quand la page montre une correction. */
  essai: { numero: number; reponses: Readonly<Record<string, string>> } | null;
  /** À savoir avant de répondre : essai repris, quiz changé. */
  avis: string | null;
  /** Essais gardés, en cours compris, dits dans la langue de la page. */
  essais: readonly { numero: number; ligne: string }[];
  children?: ReactNode;
}) {
  const [etat, envoyer, enCours] = useActionState(gererQuiz, {});
  const titreId = useId();
  const t = textesAcademie[useLangue()];
  return (
    <>
      <ReponseDeListe etat={etat.corrige && essai ? {} : etat} />
      {essai ? (
        <form action={envoyer} className="form" noValidate>
          {avis && !etat.message ? <p className="callout">{avis}</p> : null}
          <p>{t.quiz.intro}</p>
          {Object.entries({ module: moduleId, version, numero: String(essai.numero) }).map(([nom, valeur]) => (
            <input key={nom} type="hidden" name={nom} value={valeur} />
          ))}
          {questions.map((question, rang) => {
            const nom = `reponse-${question.id}`;
            return (
              <Question
                key={question.id}
                nom={nom}
                titre={`${rang + 1}. ${question.texte}`}
                choix={question.choix}
                choisi={etat.valeurs?.[nom] ?? essai.reponses[question.id]}
                erreur={etat.erreurs?.[nom]}
              />
            );
          })}
          <div className="btn-row">
            <button className="btn btn--primary" type="submit" name="geste" value="corriger" disabled={enCours}>
              {t.quiz.envoyer}
            </button>
            <button className="btn btn--ghost" type="submit" name="geste" value="garder" disabled={enCours}>
              {t.quiz.garder}
            </button>
          </div>
        </form>
      ) : null}
      {children}
      {essais.length > 0 ? (
        <section aria-labelledby={titreId}>
          <h2 id={titreId}>{t.essais.titre}</h2>
          <ul className="liste-simple">
            {essais.map((garde) => (
              <li key={garde.numero}>{garde.ligne}</li>
            ))}
          </ul>
          <VoletDeGeste
            envoyer={envoyer}
            enCours={enCours}
            champs={{ module: moduleId, geste: 'effacer' }}
            titre={t.essais.effacer}
            avertissement={t.essais.effacerTexte}
            bouton={t.essais.effacerBouton}
          />
        </section>
      ) : null}
    </>
  );
}

/** Une question et ses choix : le groupe porte l'erreur, dite avec la question par un lecteur d'écran. */
function Question({
  nom,
  titre,
  choix,
  choisi,
  erreur,
}: {
  nom: string;
  titre: string;
  choix: QuestionAffichee['choix'];
  choisi: string | undefined;
  erreur: string | undefined;
}) {
  const id = useId();
  return (
    <div
      role="radiogroup"
      className="carte-verre pile"
      aria-labelledby={`${id}-question`}
      aria-describedby={erreur ? `${id}-erreur` : undefined}
      aria-invalid={erreur ? true : undefined}
    >
      <p id={`${id}-question`}>
        <strong>{titre}</strong>
      </p>
      {choix.map((c) => (
        <label key={c.id} className="check">
          <input type="radio" name={nom} value={c.id} defaultChecked={c.id === choisi} />
          {c.texte}
        </label>
      ))}
      {erreur ? (
        <p id={`${id}-erreur`} className="field__error">
          {erreur}
        </p>
      ) : null}
    </div>
  );
}
