import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireContestation } from '@/components/compte/FormulaireContestation';
import { PageHero } from '@/components/ui/PageHero';
import { DECISION_HUMAINE, LIBELLES_CONTESTATION } from '@/lib/domain/moderation';
import { formaterDateLongue } from '@/lib/domain/validation';
import { decisionsPourAuteur, signalementsDe, type DecisionPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Modération',
  robots: { index: false, follow: false },
};

function date(iso: string): string {
  return formaterDateLongue(iso.slice(0, 10));
}

/** Suite possible quand la décision n'a pas été contestée. */
function sansContestation(x: DecisionPourAuteur): string {
  if (x.etat === 'levee') return 'La décision a été levée : le contenu est de nouveau visible.';
  if (!x.contenu.disponible) return 'Le contenu a été supprimé : il n’y a plus rien à contester.';
  return 'Le délai pour contester cette décision est passé.';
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
            Un contenu masqué n’est plus visible des autres membres, mais il n’est pas supprimé. Vous pouvez contester
            une décision pendant six mois : une personne de l’équipe la réexamine et vous répond ici. Vous gardez aussi
            la possibilité de vous adresser aux tribunaux ou, dans l’Union européenne, à un organisme certifié de
            règlement extrajudiciaire des litiges.
          </p>
          {decisions.length === 0 ? (
            <p className="callout">Aucune décision ne concerne vos contenus.</p>
          ) : (
            <ul className="liste-sorties">
              {decisions.map((x) => (
                <li key={x.id}>
                  <article className="carte-sortie" aria-labelledby={`decision-${x.id}`}>
                    <p className="carte-sortie__meta">
                      Décision du {date(x.decideLe)} ·{' '}
                      {x.etat === 'en-vigueur'
                        ? 'Contenu masqué'
                        : `Contenu rétabli le ${date(x.leveeLe ?? x.decideLe)}`}
                    </p>
                    <h3 id={`decision-${x.id}`} className="carte-sortie__titre">
                      {x.lienSortie ? <Link href={x.lienSortie}>{x.contenu.titre}</Link> : x.contenu.titre}
                    </h3>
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
                          <p className="small">Vous pouvez contester cette décision jusqu’au {date(x.finDelai)}.</p>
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
