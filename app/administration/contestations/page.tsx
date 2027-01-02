import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { FormulaireReponseContestation } from '@/components/administration/FormulaireReponseContestation';
import { PageHero } from '@/components/ui/PageHero';
import { formaterJour } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { contestationsPourEquipe } from '@/lib/serveur/moderation';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Contestations',
  robots: { index: false, follow: false },
};

function date(instant: string): string {
  return formaterJour(instant, 'fr');
}

export default async function Page() {
  const usager = await usagerCourant();
  if (!usager) redirect('/compte/connexion?suite=/administration/contestations');
  // Hors de l'équipe, la page n'existe pas : on ne confirme pas son existence.
  if (!usager.estAdmin) notFound();

  const contestations = await contestationsPourEquipe(vueDe(usager));
  const nombre = contestations.length;

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title="Contestations"
        lead={`${nombre} contestation${nombre > 1 ? 's' : ''} à examiner. Relisez le contenu, la décision et l’argument de l’auteur.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Contestations' }]}
      />
      <section className="sec">
        <div className="wrap pile admin-bureau contestations-bureau">
          <p className="small">
            <Link href="/administration/signalements">Signalements</Link> ·{' '}
            <Link href="/administration/journal">Journal des décisions</Link>
          </p>
          <p className="small">
            Autant que possible, confiez la contestation à une autre personne que celle qui a pris la décision.
          </p>
          {nombre === 0 ? (
            <p className="callout">Aucune contestation à examiner.</p>
          ) : (
            <ul className="liste-sorties">
              {contestations.map((x) => (
                <li key={x.decisionId}>
                  <article className="carte-sortie" aria-labelledby={`contestation-${x.decisionId}`}>
                    <p className="carte-sortie__meta">
                      Décision du {date(x.decideLe)} · contestée le {date(x.contesteLe)}
                    </p>
                    <h2 id={`contestation-${x.decisionId}`} className="carte-sortie__titre">
                      {x.contenu.titre}
                    </h2>
                    <p className="small">Auteur : {x.auteur}</p>
                    {x.contenu.profil ? (
                      <ul className="small">
                        {x.contenu.profil.pseudoRemplace ? (
                          <li>
                            Pseudo retiré : {x.contenu.profil.ancienPseudo || '(plus gardé)'}, remplacé par{' '}
                            {x.contenu.profil.pseudoAttribue}
                          </li>
                        ) : null}
                        {x.contenu.profil.presentationRetiree ? <li>Présentation retirée :</li> : null}
                      </ul>
                    ) : null}
                    {x.contenu.extrait ? <p className="texte-libre">{x.contenu.extrait}</p> : null}
                    <p>
                      <strong>Règle appliquée :</strong> {x.regle}
                    </p>
                    <p>
                      <strong>Explication donnée :</strong>
                    </p>
                    <p className="texte-libre">{x.explication}</p>
                    <p>
                      <strong>Contestation de l’auteur :</strong>
                    </p>
                    <p className="texte-libre">{x.contestationTexte}</p>
                    <FormulaireReponseContestation
                      decisionId={x.decisionId}
                      profil={x.contenu.type === 'membre'}
                      langueAuteur={x.langueAuteur}
                    />
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
