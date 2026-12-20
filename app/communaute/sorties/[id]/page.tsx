import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormulaireCommentaire } from '@/components/communaute/FormulaireCommentaire';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { PageHero } from '@/components/ui/PageHero';
import { basculerBravo, bloquerMembre, supprimerCommentaire } from '@/lib/actions/communaute';
import { formaterKm } from '@/lib/domain/formats';
import { libelleType } from '@/lib/domain/sorties';
import { formaterTemps } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import { sortieCommunautaire } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Sortie de la communauté',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await usagerCourant();
  const sortie = await sortieCommunautaire(vueDe(usager), id);
  if (!sortie) notFound();

  const adresse = `/communaute/sorties/${sortie.id}`;
  const pluriel = (n: number, mot: string) => `${n} ${mot}${n > 1 ? 's' : ''}`;

  return (
    <>
      <PageHero
        kicker={libelleType(sortie.type)}
        title={sortie.titre}
        lead={`Par ${sortie.auteur.pseudo} · ${formaterDateLongue(sortie.date)}`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/communaute', label: 'Communauté' },
          { label: sortie.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          {sortie.masquee && sortie.estAuteur ? (
            <p className="callout callout--warn">
              Cette sortie a été masquée par l’équipe RUNAX. Elle n’est plus visible des autres membres.{' '}
              <Link href="/mon-espace/moderation">Lire la décision et la contester</Link>
            </p>
          ) : null}

          <ul className="resume-grille">
            <li>
              <strong>{formaterKm(sortie.distanceM)} km</strong>
              <span>Distance</span>
            </li>
            <li>
              <strong>{formaterTemps(sortie.dureeS)}</strong>
              <span>Durée</span>
            </li>
            <li>
              <strong>{sortie.allure}</strong>
              <span>Allure moyenne</span>
            </li>
            <li>
              <strong>{sortie.deniveleM === null ? '—' : `+${sortie.deniveleM} m`}</strong>
              <span>Dénivelé positif</span>
            </li>
          </ul>

          {sortie.notes ? (
            <section aria-labelledby="notes-titre">
              <h2 id="notes-titre">Notes</h2>
              <p className="texte-libre">{sortie.notes}</p>
            </section>
          ) : null}

          <section aria-labelledby="reactions-titre">
            <h2 id="reactions-titre">Réactions</h2>
            <p>
              {pluriel(sortie.nbBravos, 'bravo')} reçu{sortie.nbBravos > 1 ? 's' : ''}
            </p>
            {usager ? (
              sortie.peutBravo ? (
                <form action={basculerBravo} className="ligne-formulaire">
                  <input type="hidden" name="sortieId" value={sortie.id} />
                  <button type="submit" className="btn btn--ghost bravo" aria-pressed={sortie.aBravo}>
                    Dire bravo
                  </button>
                </form>
              ) : null
            ) : (
              <p className="small">
                <Link href={`/compte/connexion?suite=${encodeURIComponent(adresse)}`}>Connectez-vous</Link> pour dire
                bravo ou commenter.
              </p>
            )}
          </section>

          <section aria-labelledby="commentaires-titre">
            <h2 id="commentaires-titre">Commentaires ({sortie.commentaires.length})</h2>
            {sortie.commentaires.length === 0 ? <p>Aucun commentaire pour l’instant.</p> : null}
            <ul className="liste-commentaires">
              {sortie.commentaires.map((c) => (
                <li key={c.id} className={c.masque ? 'commentaire commentaire--masque' : 'commentaire'}>
                  <p className="commentaire__entete">
                    <strong>{c.auteur.pseudo}</strong> ·{' '}
                    <time dateTime={c.creeLe}>{formaterDateLongue(c.creeLe.slice(0, 10))}</time>
                    {c.masque ? <span className="badge badge--neutral">Masqué par RUNAX</span> : null}
                    {c.masque && c.estMoi ? (
                      <>
                        {' '}
                        <Link href="/mon-espace/moderation">Lire la décision</Link>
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
                          Supprimer ce commentaire
                        </button>
                      </form>
                    ) : null}
                    {usager && !c.estMoi ? (
                      <FormulaireSignalement
                        cibleType="commentaire"
                        cibleId={c.id}
                        sortieId={sortie.id}
                        libelle="ce commentaire"
                      />
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
            {usager && sortie.peutCommenter ? <FormulaireCommentaire sortieId={sortie.id} /> : null}
          </section>

          {usager && !sortie.estAuteur ? (
            <section aria-labelledby="signaler-titre">
              <h2 id="signaler-titre">Signaler ou bloquer</h2>
              <FormulaireSignalement cibleType="sortie" cibleId={sortie.id} libelle="cette sortie" />
              <form action={bloquerMembre} className="ligne-formulaire">
                <input type="hidden" name="cibleId" value={sortie.auteur.id} />
                <input type="hidden" name="retour" value="/communaute" />
                <button type="submit" className="btn btn--ghost btn--sm">
                  Bloquer {sortie.auteur.pseudo}
                </button>
              </form>
              <p className="small">
                Un membre bloqué ne voit plus vos sorties, vos commentaires ni votre profil, et réciproquement.
              </p>
            </section>
          ) : null}
        </div>
      </section>
    </>
  );
}
