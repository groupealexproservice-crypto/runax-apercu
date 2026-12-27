import type { Metadata } from 'next';
import { AcceptationCoaching } from '@/components/coaching/AcceptationCoaching';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { PartagesSuivi } from '@/components/coaching/PartagesSuivi';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { TexteDuPlan } from '@/components/entrainement/PlanAffiche';
import { DecisionAllure } from '@/components/entrainement/SeancesStructurees';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { MessageForm } from '@/components/ui/Champs';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero } from '@/components/ui/PageHero';
import { repondreProposition, terminerMonSuivi } from '@/lib/actions/coaching';
import { avisCoaching } from '@/lib/domain/coaching';
import { droitsCoaching } from '@/lib/domain/droits-coaching';
import { paiementPret } from '@/lib/domain/paiement';
import { LIMITES_PLAN } from '@/lib/domain/plan';
import { planDansLaLangue } from '@/lib/domain/plans-enregistres';
import { formaterMontant, PRIX_ABONNEMENT_HT_CENTS } from '@/lib/domain/taxes';
import { formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCoaching } from '@/lib/i18n/textes/coaching';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMesPlans } from '@/lib/i18n/textes/mes-plans';
import { abonnementDe } from '@/lib/serveur/abonnement';
import { coachingDeAthlete, estCoach, programmesPubliesPour } from '@/lib/serveur/coaching';
import { plansDe } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesCoaching[await langueDeLaRequete()];
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace/coaching');
  const langue = await langueDeLaRequete();
  const t = textesCoaching[langue];
  const tm = textesMesPlans[langue].liste;
  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis, langue);
  const [{ propositions, actifs }, programmes, coach, plans, abonnement] = await Promise.all([
    coachingDeAthlete(usager.id),
    programmesPubliesPour(usager.id),
    estCoach(usager.id),
    plansDe(usager.id),
    abonnementDe(usager.id),
  ]);
  const droits = droitsCoaching({
    env: process.env,
    statutAbonnement: abonnement?.statut ?? 'aucun',
    affectation: actifs[0] ? { statut: 'active' } : propositions[0] ? { statut: 'proposee' } : null,
  });

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-coaching" /> : null}
          <HealthNote />
          <p className="callout">
            {remplir(t.prix, { prix: formaterMontant(PRIX_ABONNEMENT_HT_CENTS, langue) })}{' '}
            {paiementPret(process.env) ? null : `${t.paiementFerme} `}
            <Lien href="/abonnement">{t.detailPrix}</Lien>
          </p>
          <p className="small">
            {remplir(t.cycleAbonnement, { cycle: droits.cycle })} {droits.suiviAutorise ? t.suiviApercu : null}
          </p>
          {coach ? (
            <p className="small">
              {texteRiche(t.roleCoach, { lien: (contenu) => <Lien href="/mon-espace/coach">{contenu}</Lien> })}
            </p>
          ) : null}

          <h2>{t.plansTitre}</h2>
          <p>{remplir(t.plansTexte, { min: LIMITES_PLAN.semainesMin, max: LIMITES_PLAN.semainesMax })}</p>
          <div className="btn-row">
            <Lien className="btn btn--primary" href="/entrainement/plans">
              {tm.creer}
            </Lien>
            <Lien className="btn btn--ghost" href="/mon-espace/plans">
              {tm.titre}
            </Lien>
          </div>
          {plans.length > 0 ? (
            <ul className="liste-simple">
              {plans.map((enregistre) => {
                const montre = planDansLaLangue(enregistre, langue);
                const { proposition } = enregistre.plan;
                return (
                  <li key={enregistre.id}>
                    <Lien href={`/mon-espace/plans/${enregistre.id}`}>
                      <TexteDuPlan texte={montre.titre} langue={montre.langue} languePage={langue} />
                    </Lien>
                    <DecisionAllure
                      planId={enregistre.id}
                      proposition={proposition?.statut === 'proposee' ? { deltaSecKm: proposition.deltaSecKm } : null}
                    />
                  </li>
                );
              })}
            </ul>
          ) : null}

          <h2>{t.propositionsTitre}</h2>
          {propositions.length === 0 ? (
            <p className="callout">{t.aucuneProposition}</p>
          ) : (
            <ul className="liste-sorties">
              {propositions.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {remplir(t.proposeeLe, { date: formaterJour(p.proposeeLe, langue) })}
                    </p>
                    <h3 className="carte-sortie__titre">{remplir(t.coachPropose, { pseudo: p.coachPseudo })}</h3>
                    <p className="small">{t.rienPartage}</p>
                    <AcceptationCoaching affectationId={p.id} />
                    <div className="btn-row">
                      <BoutonCoaching
                        action={repondreProposition}
                        champs={{ affectationId: p.id, reponse: 'refuser' }}
                        libelle={t.refuser}
                        variante="secondaire"
                      />
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}

          <h2>{t.coachTitre}</h2>
          {actifs.length === 0 ? (
            <p className="callout">{t.aucunCoach}</p>
          ) : (
            <ul className="liste-sorties">
              {actifs.map((a) => (
                <li key={a.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">{t.suiviActif}</p>
                    <h3 className="carte-sortie__titre">{a.coachPseudo}</h3>
                    <p>
                      <Lien href="/mon-espace/messages">{t.messages}</Lien>
                    </p>
                    <PartagesSuivi affectationId={a.id} partages={a.partages} />
                    <BoutonCoaching
                      action={terminerMonSuivi}
                      champs={{ affectationId: a.id }}
                      libelle={t.terminer}
                      variante="secondaire"
                    />
                  </article>
                </li>
              ))}
            </ul>
          )}

          <h2>{t.programmesTitre}</h2>
          {programmes.length === 0 ? (
            <p className="callout">{t.aucunProgramme}</p>
          ) : (
            <ul className="liste-sorties">
              {programmes.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {remplir(t.publiePar, {
                        pseudo: p.coachPseudo,
                        date: formaterJour(p.publieLe, langue),
                      })}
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
