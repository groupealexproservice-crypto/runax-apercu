import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { PlanAffiche } from '@/components/entrainement/PlanAffiche';
import { SeancesStructurees } from '@/components/entrainement/SeancesStructurees';
import { PageHero } from '@/components/ui/PageHero';
import { dupliquerMonPlan, supprimerMonPlan } from '@/lib/actions/plans';
import { alluresDepuisReference, referenceDuJournal } from '@/lib/domain/allures';
import { NIVEAUX } from '@/lib/domain/onboarding';
import { LIMITE_PLANS_PAR_COMPTE } from '@/lib/domain/plans-enregistres';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { formaterKm } from '@/lib/domain/formats';
import { journalDe } from '@/lib/serveur/journal';
import { planDe, plansDe } from '@/lib/serveur/plans-enregistres';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Plan enregistré',
  robots: { index: false, follow: false },
};

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/plans/${id}`);
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();
  const nombre = (await plansDe(usager.id)).length;
  const journal = await journalDe(usager.id);
  const profil = await profilCoureurDe(usager.id);
  const reference = referenceDuJournal(journal);
  const allures = reference ? alluresDepuisReference(reference, enregistre.plan.parametres.objectif) : null;
  const niveau = NIVEAUX.find((item) => item.id === profil?.niveau)?.libelle ?? null;

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title={enregistre.titre}
        lead="Plan d'exemple enregistré. Il doit être validé par un entraîneur avant usage."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/plans', label: 'Mes plans' },
          { label: 'Plan enregistré' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <div className="btn-row">
            <Link className="btn btn--primary" href={`/mon-espace/plans/${enregistre.id}/calendrier`}>
              Placer dans un calendrier
            </Link>
            <Link className="btn btn--ghost" href={`/mon-espace/plans/${enregistre.id}/modifier`}>
              Modifier les paramètres
            </Link>
          </div>
          <section aria-labelledby="allures-titre">
            <h2 id="allures-titre">Allures calculées</h2>
            <p>
              Niveau déclaré : {niveau ?? 'non renseigné'}.{' '}
              <Link href="/mon-espace/onboarding">Mettre à jour le profil</Link>
            </p>
            {allures && reference ? (
              <>
                <p>
                  Référence du journal : {reference.titre}, {formaterKm(reference.distanceM)} km en{' '}
                  {formaterTemps(reference.dureeS)}. Les allures sont une estimation (formule de Riegel), à valider avec
                  un entraîneur. Elles ne remplacent pas un avis médical.
                </p>
                <ul>
                  {allures.zones.map((zone) => (
                    <li key={zone.id}>
                      {zone.label} : {formaterAllure(zone.allureSKm)}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>
                Aucune sortie d’au moins 1 km dans le journal. Les allures ne sont pas calculées tant qu’une sortie
                réelle n’est pas enregistrée.
              </p>
            )}
          </section>
          <PlanAffiche plan={enregistre.plan} />
          <SeancesStructurees
            planId={enregistre.id}
            version={enregistre.plan.version ?? 1}
            seances={enregistre.plan.seancesStructurees ?? []}
            proposition={
              enregistre.plan.proposition?.statut === 'proposee'
                ? { deltaSecKm: enregistre.plan.proposition.deltaSecKm }
                : null
            }
          />
          {nombre < LIMITE_PLANS_PAR_COMPTE ? (
            <form action={dupliquerMonPlan} className="form">
              <input type="hidden" name="planId" value={enregistre.id} />
              <p className="field__hint">
                La copie garde le même contenu et s&apos;ajoute à vos plans. Ce plan ne change pas.
              </p>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  Dupliquer ce plan
                </button>
              </div>
            </form>
          ) : (
            <p className="field__hint">
              Vous avez {LIMITE_PLANS_PAR_COMPTE} plans enregistrés. Supprimez-en un pour dupliquer celui-ci.
            </p>
          )}
          <details className="signalement">
            <summary>Supprimer ce plan</summary>
            <form action={supprimerMonPlan} className="form">
              <input type="hidden" name="planId" value={enregistre.id} />
              <p className="field__hint">Ce plan est effacé de Mon espace. Cette action est définitive.</p>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  Supprimer définitivement ce plan
                </button>
              </div>
            </form>
          </details>
        </div>
      </section>
    </>
  );
}
