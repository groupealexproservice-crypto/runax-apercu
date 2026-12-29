import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireCommentaire } from '@/components/communaute/FormulaireCommentaire';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import { basculerBravo, bloquerMembre, supprimerCommentaire } from '@/lib/actions/communaute';
import { formaterKm } from '@/lib/domain/formats';
import { libelleNature } from '@/lib/domain/sorties';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue, formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import { sortieCommunautaire } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesCommunaute[await langueDeLaRequete()].sortie.metaTitre,
    robots: { index: false, follow: false },
  };
}

/** Le titre, les notes et les commentaires restent tels que les membres les ont écrits, dans chaque langue. */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await usagerCourant();
  const sortie = await sortieCommunautaire(vueDe(usager), id);
  if (!sortie) notFound();
  const langue = await langueDeLaRequete();
  const { metaTitre: communaute, sortie: t, blocage } = textesCommunaute[langue];
  // Chemin français : la connexion rend le retour dans la langue de la page.
  const adresse = `/communaute/sorties/${sortie.id}`;

  return (
    <>
      <PageHero
        kicker={libelleNature(sortie, langue)}
        title={sortie.titre}
        lead={remplir(t.lead, { pseudo: sortie.auteur.pseudo, date: formaterDateLongue(sortie.date, langue) })}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute', label: communaute },
          { label: sortie.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {sortie.masquee && sortie.estAuteur ? (
            <p className="callout callout--warn">
              {t.masquee} <Lien href="/mon-espace/moderation">{t.contester}</Lien>
            </p>
          ) : null}

          <ul className="resume-grille">
            <li>
              <strong>{formaterKm(sortie.distanceM, langue)} km</strong>
              <span>{t.distance}</span>
            </li>
            <li>
              <strong>{formaterTemps(sortie.dureeS)}</strong>
              <span>{t.duree}</span>
            </li>
            <li>
              <strong>{sortie.allure}</strong>
              <span>{t.allure}</span>
            </li>
            <li>
              <strong>{sortie.deniveleM === null ? '—' : `+${sortie.deniveleM} m`}</strong>
              <span>{t.denivele}</span>
            </li>
          </ul>

          {sortie.notes ? (
            <section aria-labelledby="notes-titre">
              <h2 id="notes-titre">{t.notes}</h2>
              <p className="texte-libre">{sortie.notes}</p>
            </section>
          ) : null}

          <section aria-labelledby="reactions-titre">
            <h2 id="reactions-titre">{t.reactions}</h2>
            <p>{accorder(t.bravosRecus, sortie.nbBravos, langue)}</p>
            {usager ? (
              sortie.peutBravo ? (
                <form action={basculerBravo} className="ligne-formulaire">
                  <input type="hidden" name="sortieId" value={sortie.id} />
                  <button type="submit" className="btn btn--ghost bravo" aria-pressed={sortie.aBravo}>
                    {t.direBravo}
                  </button>
                </form>
              ) : null
            ) : (
              <p className="small">
                {texteRiche(t.connexion, {
                  lien: (contenu) => (
                    <Lien href={`/compte/connexion?suite=${encodeURIComponent(adresse)}`}>{contenu}</Lien>
                  ),
                })}
              </p>
            )}
          </section>

          <section aria-labelledby="commentaires-titre">
            <h2 id="commentaires-titre">{remplir(t.commentaires, { n: sortie.commentaires.length })}</h2>
            {sortie.commentaires.length === 0 ? <p>{t.aucunCommentaire}</p> : null}
            <ul className="liste-commentaires">
              {sortie.commentaires.map((c) => (
                <li key={c.id} className={c.masque ? 'commentaire commentaire--masque' : 'commentaire'}>
                  <p className="commentaire__entete">
                    <strong>{c.auteur.pseudo}</strong> ·{' '}
                    <time dateTime={c.creeLe}>{formaterJour(c.creeLe, langue)}</time>
                    {c.masque ? <span className="badge badge--neutral">{t.masque}</span> : null}
                    {c.masque && c.estMoi ? (
                      <>
                        {' '}
                        <Lien href="/mon-espace/moderation">{t.lireDecision}</Lien>
                      </>
                    ) : null}
                    {c.suspendu ? <span className="badge badge--neutral">{t.suspendu}</span> : null}
                    {c.suspendu && c.estMoi ? (
                      <>
                        {' '}
                        <Lien href="/mon-espace/confidentialite#suspendus-titre">{t.remettreOuEffacer}</Lien>
                      </>
                    ) : null}
                  </p>
                  <p className="texte-libre">{c.texte}</p>
                  <div className="commentaire__actions">
                    {c.peutSupprimer ? (
                      <form action={supprimerCommentaire} className="ligne-formulaire">
                        <input type="hidden" name="sortieId" value={sortie.id} />
                        <input type="hidden" name="commentaireId" value={c.id} />
                        <button type="submit" className="btn btn--ghost btn--sm">
                          {t.supprimer}
                        </button>
                      </form>
                    ) : null}
                    {usager && !c.estMoi ? (
                      <FormulaireSignalement cibleType="commentaire" cibleId={c.id} sortieId={sortie.id} />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {usager && sortie.peutCommenter ? <FormulaireCommentaire sortieId={sortie.id} /> : null}
          </section>

          {usager && !sortie.estAuteur ? (
            <section aria-labelledby="signaler-titre">
              <h2 id="signaler-titre">{blocage.titre}</h2>
              <FormulaireSignalement cibleType="sortie" cibleId={sortie.id} />
              <form action={bloquerMembre} className="ligne-formulaire">
                <input type="hidden" name="cibleId" value={sortie.auteur.id} />
                <button type="submit" className="btn btn--ghost btn--sm">
                  {remplir(blocage.bouton, { pseudo: sortie.auteur.pseudo })}
                </button>
              </form>
              <p className="small">{blocage.effet}</p>
            </section>
          ) : null}
        </div>
      </section>
    </>
  );
}
