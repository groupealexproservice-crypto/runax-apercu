import type { Metadata } from 'next';
import Link from 'next/link';
import { AcceptationCoaching } from '@/components/coaching/AcceptationCoaching';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { MessageForm } from '@/components/ui/Champs';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero } from '@/components/ui/PageHero';
import { repondreProposition, terminerMonSuivi } from '@/lib/actions/coaching';
import { avisCoaching } from '@/lib/domain/coaching';
import { formaterDateLongue } from '@/lib/domain/validation';
import { coachingDeAthlete, estCoach, programmesPubliesPour } from '@/lib/serveur/coaching';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { SeancesStructurees } from '@/components/entrainement/SeancesStructurees';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Mon coaching',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace/coaching');
  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis);
  const [{ propositions, actifs }, programmes, coach, plans] = await Promise.all([
    coachingDeAthlete(usager.id),
    programmesPubliesPour(usager.id),
    estCoach(usager.id),
    plansDe(usager.id),
  ]);
  const propositionsAllure = plans.filter((enregistre) => enregistre.plan.proposition?.statut === 'proposee');

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Plan"
        lead="Le coaching est attribué par l’équipe BENEX ATHLETIC. Vous acceptez ou refusez chaque proposition, et vous pouvez mettre fin au suivi à tout moment."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Plan' }]}
      />
      <section className="sec">
        <div className="wrap">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-coaching" /> : null}
          <HealthNote />
          <p className="callout">
            Coaching humain : 35 $ CA/mois + taxes. Le paiement reste fermé sur cet aperçu.{' '}
            <Link href="/mon-espace/messages">Ouvrir les messages</Link>
          </p>
          {coach ? (
            <p className="small">
              Vous avez aussi le rôle coach : <Link href="/mon-espace/coach">ouvrir l’espace coach</Link>.
            </p>
          ) : null}

          <section aria-labelledby="moteur-titre">
            <h2 id="moteur-titre">Plan d’entraînement</h2>
            <p>
              Construisez un plan d’exemple de 4 à 24 semaines, du 5 km au marathon. Les allures se calculent à partir
              d’une sortie réelle d’au moins 1 km. Chaque séance à répétitions se compare au réalisé, répétition par
              répétition.
            </p>
            <div className="btn-row">
              <Link className="btn btn--primary" href="/entrainement/plans">
                Créer un plan de 4 à 24 semaines
              </Link>
              <Link className="btn btn--ghost" href="/mon-espace/plans">
                Mes plans et le calculateur d’allures
              </Link>
            </div>
            {plans.length > 0 ? (
              <ul className="liste-sorties">
                {plans.map((enregistre) => (
                  <li key={enregistre.id}>
                    <Link href={`/mon-espace/plans/${enregistre.id}`}>{enregistre.titre}</Link>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="small">Aucun plan enregistré pour l’instant.</p>
            )}
          </section>

          {propositionsAllure.map((enregistre) => (
            <SeancesStructurees
              key={enregistre.id}
              planId={enregistre.id}
              version={enregistre.plan.version ?? 1}
              seances={enregistre.plan.seancesStructurees ?? []}
              proposition={
                enregistre.plan.proposition?.statut === 'proposee'
                  ? { deltaSecKm: enregistre.plan.proposition.deltaSecKm }
                  : null
              }
            />
          ))}

          <h2>Propositions</h2>
          {propositions.length === 0 ? (
            <p className="callout">Aucune proposition en attente.</p>
          ) : (
            <ul className="liste-sorties">
              {propositions.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">Proposée le {formaterDateLongue(p.proposeeLe.slice(0, 10))}</p>
                    <h3 className="carte-sortie__titre">Coach proposé : {p.coachPseudo}</h3>
                    <p className="small">Rien n’est partagé avec ce coach tant que vous n’avez pas accepté.</p>
                    <AcceptationCoaching affectationId={p.id} />
                    <div className="btn-row">
                      <BoutonCoaching
                        action={repondreProposition}
                        champs={{ affectationId: p.id, reponse: 'refuser' }}
                        libelle="Refuser"
                        variante="secondaire"
                      />
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}

          <h2>Mon coach</h2>
          {actifs.length === 0 ? (
            <p className="callout">Aucun coach rattaché pour l’instant.</p>
          ) : (
            <ul className="liste-sorties">
              {actifs.map((a) => (
                <li key={a.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">Suivi actif</p>
                    <h3 className="carte-sortie__titre">{a.coachPseudo}</h3>
                    <BoutonCoaching
                      action={terminerMonSuivi}
                      champs={{ affectationId: a.id }}
                      libelle="Mettre fin au suivi"
                      variante="secondaire"
                    />
                  </article>
                </li>
              ))}
            </ul>
          )}

          <h2>Programmes publiés</h2>
          {programmes.length === 0 ? (
            <p className="callout">Votre plan personnalisé s’affichera ici dès validation par votre coach humain.</p>
          ) : (
            <ul className="liste-sorties">
              {programmes.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      Par {p.coachPseudo} · publié le {formaterDateLongue(p.publieLe.slice(0, 10))}
                    </p>
                    <h3 className="carte-sortie__titre">{p.titre}</h3>
                    <TexteMarkdown source={p.contenu} />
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
