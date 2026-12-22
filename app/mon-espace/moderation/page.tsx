import type { Metadata } from 'next';
import { FormulaireContestation } from '@/components/compte/FormulaireContestation';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { DECISION_HUMAINE, LIBELLES_CONTESTATION } from '@/lib/domain/moderation';
import { formaterDateHeure, formaterJour } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesModeration } from '@/lib/i18n/textes/moderation';
import { decisionsPourAuteur, signalementsDe, type DecisionPourAuteur } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesModeration[await langueDeLaRequete()].metaTitre,
    robots: { index: false, follow: false },
  };
}

/** Suite possible quand la décision n'a pas été contestée et ne peut plus l'être. */
function sansContestation(x: DecisionPourAuteur, langue: Locale): string {
  const t = textesModeration[langue].decisions;
  if (x.etat === 'levee') return x.contenu.type === 'membre' ? t.decisionLevee : t.decisionLeveeContenu;
  return x.contenu.disponible ? t.delaiPasse : t.contenuSupprime;
}

/** État de la décision, dans l'en-tête de sa carte. */
function etatDecision(x: DecisionPourAuteur, langue: Locale): string {
  const t = textesModeration[langue].decisions;
  const profil = x.contenu.type === 'membre';
  if (x.etat === 'en-vigueur') return profil ? t.mesureEnVigueur : t.contenuMasque;
  return remplir(profil ? t.mesureLevee : t.contenuRetabli, { date: formaterJour(x.leveeLe ?? x.decideLe, langue) });
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/moderation');
  const langue = await langueDeLaRequete();
  const { titre, lead, fil, decisions: t, signalements: s } = textesModeration[langue];
  const date = (instant: string) => formaterJour(instant, langue);
  const [decisions, signalements] = await Promise.all([
    decisionsPourAuteur(usager.id, langue),
    signalementsDe(usager.id, langue),
  ]);

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={titre}
        lead={lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: fil },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <section aria-labelledby="decisions-titre">
            <h2 id="decisions-titre">{t.titre}</h2>
            <p className="small">
              {texteRiche(t.intro, { lien: (contenu) => <Lien href="/mon-espace/profil">{contenu}</Lien> })}
            </p>
            {decisions.length === 0 ? (
              <p className="callout">{t.aucune}</p>
            ) : (
              <ul className="liste-sorties">
                {decisions.map((x) => (
                  <li key={x.id}>
                    <article className="carte-sortie" aria-labelledby={`decision-${x.id}`}>
                      <p className="carte-sortie__meta">
                        {remplir(t.du, { date: date(x.decideLe) })} · {etatDecision(x, langue)}
                      </p>
                      <h3 id={`decision-${x.id}`} className="carte-sortie__titre">
                        {x.lienSortie ? (
                          <Lien href={x.lienSortie}>{x.contenu.titre}</Lien>
                        ) : x.contenu.type === 'membre' ? (
                          <Lien href="/mon-espace/profil">{x.contenu.titre}</Lien>
                        ) : (
                          x.contenu.titre
                        )}
                      </h3>
                      {x.contenu.profil ? (
                        <ul>
                          {x.contenu.profil.pseudoRemplace ? (
                            <li>
                              {remplir(x.contenu.profil.ancienPseudo ? t.pseudoRemplace : t.pseudoRemplaceSansAncien, {
                                ancien: x.contenu.profil.ancienPseudo ?? '',
                                nouveau: x.contenu.profil.pseudoAttribue ?? '',
                              })}
                            </li>
                          ) : null}
                          {x.contenu.profil.presentationRetiree ? (
                            <li>{x.contenu.extrait ? t.presentationGardee : t.presentationRetiree}</li>
                          ) : null}
                        </ul>
                      ) : null}
                      {x.contenu.extrait ? <p className="texte-libre">{x.contenu.extrait}</p> : null}
                      <p>
                        <strong>{t.regle}</strong> {x.regle}. {x.regleDescription}
                      </p>
                      {/* L'explication, la contestation et la réponse sont montrées telles qu'écrites, sans traduction. */}
                      <p>
                        <strong>{t.explication}</strong>
                      </p>
                      <p className="texte-libre">{x.explication}</p>
                      <p className="small">{DECISION_HUMAINE[langue]}</p>
                      {x.contestation === 'aucune' ? (
                        x.contestable ? (
                          <>
                            {/* Le délai finit à une heure précise : le jour seul en promettrait davantage. */}
                            <p className="small">{remplir(t.delai, { date: formaterDateHeure(x.finDelai, langue) })}</p>
                            <FormulaireContestation decisionId={x.id} />
                          </>
                        ) : (
                          <p className="small">{sansContestation(x, langue)}</p>
                        )
                      ) : (
                        <>
                          <p>
                            <strong>{remplir(t.contestation, { date: date(x.contesteLe ?? x.decideLe) })}</strong>
                          </p>
                          <p className="texte-libre">{x.contestationTexte}</p>
                          <p>
                            <strong>{LIBELLES_CONTESTATION[langue][x.contestation]}</strong>
                          </p>
                          {x.contestation === 'acceptee' && x.contenu.type === 'membre' ? (
                            <p className="small">{t.profilRendu}</p>
                          ) : null}
                          {x.reponse ? (
                            <>
                              <p>
                                <strong>{remplir(t.reponse, { date: date(x.reponduLe ?? x.decideLe) })}</strong>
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
          </section>
          <section aria-labelledby="signalements-titre">
            <h2 id="signalements-titre">{s.titre}</h2>
            <p className="small">{s.intro}</p>
            {signalements.length === 0 ? (
              <p className="callout">{s.aucun}</p>
            ) : (
              // Sur un écran étroit, le tableau défile : la zone se rejoint au clavier pour le faire défiler.
              <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="signalements-legende">
                <table className="table">
                  <caption id="signalements-legende">{s.legende}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{s.envoye}</th>
                      <th scope="col">{s.contenu}</th>
                      <th scope="col">{s.raison}</th>
                      <th scope="col">{s.suite}</th>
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
                          {g.fermeLe ? ` ${remplir(s.le, { date: date(g.fermeLe) })}` : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </section>
    </>
  );
}
