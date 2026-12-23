import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { PlanAffiche, TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { SeancesStructurees } from '@/components/entrainement/SeancesStructurees';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { dupliquerMonPlan, supprimerMonPlan } from '@/lib/actions/plans';
import { alluresDepuisReference, referenceDuJournal } from '@/lib/domain/allures';
import { formaterKm } from '@/lib/domain/formats';
import { libelleNiveau } from '@/lib/domain/onboarding';
import { LIMITE_PLANS_PAR_COMPTE, planDansLaLangue } from '@/lib/domain/plans-enregistres';
import { formaterAllure, formaterTemps } from '@/lib/domain/temps';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { journalDe } from '@/lib/serveur/journal';
import { planDe, plansDe } from '@/lib/serveur/plans-enregistres';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesMesPlans[await langueDeLaRequete()].plan;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/plans/${id}`);
  const langue = await langueDeLaRequete();
  const t = textesMesPlans[langue];
  // Un plan qui n'appartient pas à cette personne est traité comme inexistant.
  const enregistre = await planDe(usager.id, id);
  if (!enregistre) notFound();
  const nombre = (await plansDe(usager.id)).length;
  const montre = planDansLaLangue(enregistre, langue);
  const niveau = (await profilCoureurDe(usager.id))?.niveau ?? null;
  const reference = referenceDuJournal(await journalDe(usager.id));
  const allures = reference ? alluresDepuisReference(reference, enregistre.plan.parametres.objectif, langue) : null;
  const { proposition } = enregistre.plan;

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={<TexteDuPlan texte={montre.titre} langue={montre.langue} languePage={langue} />}
        lead={t.plan.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/plans', label: t.fil.plans },
          { label: t.fil.plan },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <div className="btn-row">
            <Lien className="btn btn--primary" href={`/mon-espace/plans/${enregistre.id}/calendrier`}>
              {t.plan.calendrier}
            </Lien>
            <Lien className="btn btn--ghost" href={`/mon-espace/plans/${enregistre.id}/modifier`}>
              {t.plan.modifier}
            </Lien>
          </div>
          {montre.langue === langue ? null : (
            <p className="callout" role="note">
              {t.plan.telQuEnregistre}
            </p>
          )}
          <section aria-labelledby="allures-titre">
            <h2 id="allures-titre">{t.plan.allures.titre}</h2>
            <p>
              {niveau
                ? remplir(t.plan.allures.niveau, { niveau: libelleNiveau(niveau, langue) })
                : t.plan.allures.sansNiveau}{' '}
              <Lien href="/mon-espace/onboarding">{t.plan.allures.profil}</Lien>
            </p>
            {allures ? (
              <>
                <p>
                  {remplir(t.plan.allures.reference, {
                    titre: allures.reference.titre,
                    km: formaterKm(allures.reference.distanceM, langue),
                    duree: formaterTemps(allures.reference.dureeS),
                  })}{' '}
                  {t.plan.allures.estimation}
                </p>
                <ul>
                  {allures.zones.map((zone) => (
                    <li key={zone.id}>
                      {remplir(t.plan.allures.zone, { zone: zone.label, allure: formaterAllure(zone.allureSKm) })}
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p>{t.plan.allures.aucune}</p>
            )}
          </section>
          <PlanAffiche plan={montre.plan} langue={montre.langue} languePage={langue} />
          <SeancesStructurees
            planId={enregistre.id}
            version={enregistre.plan.version ?? 1}
            seances={enregistre.plan.seancesStructurees ?? []}
            proposition={proposition?.statut === 'proposee' ? { deltaSecKm: proposition.deltaSecKm } : null}
          />
          {nombre < LIMITE_PLANS_PAR_COMPTE ? (
            <form action={dupliquerMonPlan} className="form">
              <input type="hidden" name="planId" value={enregistre.id} />
              <p className="field__hint">{t.plan.copieTexte}</p>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  {t.plan.copier}
                </button>
              </div>
            </form>
          ) : (
            <p className="field__hint">{remplir(t.plan.limite, { max: LIMITE_PLANS_PAR_COMPTE })}</p>
          )}
          <details className="signalement">
            <summary>{t.plan.supprimerTitre}</summary>
            <form action={supprimerMonPlan} className="form">
              <input type="hidden" name="planId" value={enregistre.id} />
              <p className="field__hint">{t.plan.supprimerTexte}</p>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  {t.plan.supprimer}
                </button>
              </div>
            </form>
          </details>
        </div>
      </section>
    </>
  );
}
