import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireContestation } from '@/components/compte/FormulaireContestation';
import { PageHero } from '@/components/ui/PageHero';
import { DECISION_HUMAINE, LIBELLES_CONTESTATION } from '@/lib/domain/moderation';
import { formaterDateHeure, formaterJour } from '@/lib/domain/validation';
import { decisionsPourAuteur, signalementsDe, type DecisionPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Modération',
  robots: { index: false, follow: false },
};

function date(instant: string): string {
  return formaterJour(instant, 'fr');
}

/** Suite possible quand la décision n'a pas été contestée. */
function sansContestation(x: DecisionPourAuteur): string {
  if (x.etat === 'levee') {
    return x.contenu.type === 'membre'
      ? 'La décision a été levée.'
      : 'La décision a été levée : le contenu est de nouveau visible.';
  }
  if (!x.contenu.disponible) return 'Le contenu a été supprimé : il n’y a plus rien à contester.';
  return 'Le délai pour contester cette décision est passé.';
}

/** État de la décision, dans l'en-tête de sa carte. */
function etatDecision(x: DecisionPourAuteur): string {
  const profil = x.contenu.type === 'membre';
  if (x.etat === 'en-vigueur') return profil ? 'Mesure en vigueur sur votre profil' : 'Contenu masqué';
  return `${profil ? 'Mesure levée' : 'Contenu rétabli'} le ${date(x.leveeLe ?? x.decideLe)}`;
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/moderation');
  const [decisions, signalements] = await Promise.all([decisionsPourAuteur(usager.id), signalementsDe(usager.id)]);

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Modération"
        lead="Les décisions de l’équipe RUNAX sur vos contenus, et la suite donnée à vos signalements."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Modération' },
        ]}
      />
      <section className="sec" aria-labelledby="decisions-titre">
        <div className="wrap--narrow">
          <h2 id="decisions-titre">Décisions sur vos contenus</h2>
          <p className="small">
            Un contenu masqué n’est plus visible des autres membres, mais il n’est pas supprimé. Sur un profil, l’équipe
            peut remplacer le pseudo par un pseudo neutre ou retirer la présentation ; vous pouvez en choisir de
            nouveaux dans <Link href="/mon-espace/profil">Mon profil</Link>. Vous pouvez contester une décision pendant
            six mois : une personne de l’équipe la réexamine et vous répond ici. Vous gardez aussi la possibilité de
            vous adresser aux tribunaux ou, dans l’Union européenne, à un organisme certifié de règlement
            extrajudiciaire des litiges.
          </p>
          {decisions.length === 0 ? (
            <p className="callout">Aucune décision ne concerne vos contenus.</p>
          ) : (
            <ul className="liste-sorties">
              {decisions.map((x) => (
                <li key={x.id}>
                  <article className="carte-sortie" aria-labelledby={`decision-${x.id}`}>
                    <p className="carte-sortie__meta">
                      Décision du {date(x.decideLe)} · {etatDecision(x)}
                    </p>
                    <h3 id={`decision-${x.id}`} className="carte-sortie__titre">
                      {x.lienSortie ? (
                        <Link href={x.lienSortie}>{x.contenu.titre}</Link>
                      ) : x.contenu.type === 'membre' ? (
                        <Link href="/mon-espace/profil">{x.contenu.titre}</Link>
                      ) : (
                        x.contenu.titre
                      )}
                    </h3>
                    {x.contenu.profil ? (
                      <ul>
                        {x.contenu.profil.pseudoRemplace ? (
                          <li>
                            {x.contenu.profil.ancienPseudo
                              ? `Pseudo « ${x.contenu.profil.ancienPseudo} » remplacé par « ${x.contenu.profil.pseudoAttribue} ».`
                              : `Pseudo remplacé par « ${x.contenu.profil.pseudoAttribue} ».`}
                          </li>
                        ) : null}
                        {x.contenu.profil.presentationRetiree ? (
                          <li>
                            {x.contenu.extrait
                              ? 'Présentation retirée du profil ; la voici, gardée le temps de la contestation :'
                              : 'Présentation retirée du profil.'}
                          </li>
                        ) : null}
                      </ul>
                    ) : null}
                    {x.contenu.extrait ? <p className="texte-libre">{x.contenu.extrait}</p> : null}
                    <p>
                      <strong>Règle appliquée :</strong> {x.regle}. {x.regleDescription}
                    </p>
                    <p>
                      <strong>Explication de l’équipe :</strong>
                    </p>
                    <p className="texte-libre">{x.explication}</p>
                    <p className="small">{DECISION_HUMAINE}</p>
                    {x.contestation === 'aucune' ? (
                      x.contestable ? (
                        <>
                          {/* Le délai finit à une heure précise : le jour seul en promettrait davantage. */}
                          <p className="small">
                            Vous pouvez contester cette décision jusqu’au {formaterDateHeure(x.finDelai, 'fr')} (heure
                            de Montréal).
                          </p>
                          <FormulaireContestation decisionId={x.id} />
                        </>
                      ) : (
                        <p className="small">{sansContestation(x)}</p>
                      )
                    ) : (
                      <>
                        <p>
                          <strong>Votre contestation du {date(x.contesteLe ?? x.decideLe)} :</strong>
                        </p>
                        <p className="texte-libre">{x.contestationTexte}</p>
                        <p>
                          <strong>{LIBELLES_CONTESTATION[x.contestation]}</strong>
                        </p>
                        {x.contestation === 'acceptee' && x.contenu.type === 'membre' ? (
                          <p className="small">
                            Ce qui avait été retiré vous a été rendu, sauf si vous l’aviez remplacé entre-temps : votre
                            nouveau choix a été gardé, et votre ancien pseudo peut de nouveau être choisi dans Mon
                            profil.
                          </p>
                        ) : null}
                        {x.reponse ? (
                          <>
                            <p>
                              <strong>Réponse de l’équipe du {date(x.reponduLe ?? x.decideLe)} :</strong>
                            </p>
                            <p className="texte-libre">{x.reponse}</p>
                          </>
                        ) : null}
                      </>
                    )}
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
      <section className="sec" aria-labelledby="signalements-titre">
        <div className="wrap--narrow">
          <h2 id="signalements-titre">Vos signalements</h2>
          <p className="small">
            Pour protéger les personnes concernées, vous voyez la suite donnée à vos signalements, sans le nom de
            l’auteur ni l’explication qui lui est adressée.
          </p>
          {signalements.length === 0 ? (
            <p className="callout">Vous n’avez envoyé aucun signalement.</p>
          ) : (
            // Sur un écran étroit, le tableau défile : la zone se rejoint au clavier pour le faire défiler.
            <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="signalements-legende">
              <table className="table">
                <caption id="signalements-legende">Signalements envoyés, du plus récent au plus ancien</caption>
                <thead>
                  <tr>
                    <th scope="col">Envoyé le</th>
                    <th scope="col">Contenu</th>
                    <th scope="col">Raison</th>
                    <th scope="col">Suite donnée</th>
                  </tr>
                </thead>
                <tbody>
                  {signalements.map((g) => (
                    <tr key={g.id}>
                      <td>{date(g.creeLe)}</td>
                      <td>{g.type}</td>
                      <td>{g.motif}</td>
                      <td>
                        {g.statut}
                        {g.fermeLe ? ` (le ${date(g.fermeLe)})` : ''}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
