import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { PropositionAllure } from '@/components/coaching/PropositionAllure';
import { FormulaireProgramme } from '@/components/coaching/FormulaireProgramme';
import { MessageForm } from '@/components/ui/Champs';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero } from '@/components/ui/PageHero';
import { changerStatutProgrammeCoach } from '@/lib/actions/coaching';
import { deciderAlerteCoach } from '@/lib/actions/pilotage';
import { TexteMarkdown } from '@/components/contenu/TexteMarkdown';
import { alerteOuverte } from '@/lib/domain/pilotage';
import { posteDe } from '@/lib/serveur/pilotage';
import {
  avisCoaching,
  libelleActionProgramme,
  libelleStatutProgramme,
  statutsAccessibles,
} from '@/lib/domain/coaching';
import { formaterDateLongue } from '@/lib/domain/validation';
import { espaceCoachPour } from '@/lib/serveur/coaching';
import { plansPourCoach } from '@/lib/serveur/plans-enregistres';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Suivi athlète',
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avis?: string | string[] }>;
}) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/coach/athletes/${id}`);
  const espace = await espaceCoachPour(usager.id, id);
  // Hors d'un suivi actif de ce coach, la page n'existe pas.
  if (!espace) notFound();
  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis);
  const poste = await posteDe(espace.athleteId);
  const ouvertes = poste.alertes.filter((alerte) => alerteOuverte(alerte.statut));
  const plans = await plansPourCoach(usager.id, id);

  return (
    <>
      <PageHero
        kicker="Espace coach"
        title={`Suivi de ${espace.athletePseudo}`}
        lead="Rédigez un programme, puis publiez-le quand il est prêt. L’athlète ne le voit qu’une fois publié, tant que le suivi est actif."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace/coach', label: 'Espace coach' },
          { label: espace.athletePseudo },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-coaching" /> : null}
          <HealthNote />

          <h2>Alertes à valider</h2>
          <p>
            Valider, ajuster ou ignorer n’écrit rien dans le programme. Ajuster ouvre un brouillon, sans rien publier.
          </p>
          {ouvertes.length === 0 ? (
            <p>Aucune alerte ouverte.</p>
          ) : (
            <ul>
              {ouvertes.map((alerte) => (
                <li key={alerte.id}>
                  <p>{alerte.detail}</p>
                  <form action={deciderAlerteCoach} className="btn-row">
                    <input type="hidden" name="athleteId" value={id} />
                    <input type="hidden" name="alerteId" value={alerte.id} />
                    <button className="btn btn--primary" type="submit" name="decision" value="validee">
                      Valider
                    </button>
                  </form>
                  <form action={deciderAlerteCoach} className="btn-row">
                    <input type="hidden" name="athleteId" value={id} />
                    <input type="hidden" name="alerteId" value={alerte.id} />
                    <label>
                      Motif
                      <select name="note" required defaultValue="">
                        <option value="" disabled>
                          Choisir
                        </option>
                        <option value="Déjà vu avec l’athlète">Déjà vu avec l’athlète</option>
                        <option value="Hors sujet">Hors sujet</option>
                        <option value="Données insuffisantes">Données insuffisantes</option>
                      </select>
                    </label>
                    <button className="btn btn--ghost" type="submit" name="decision" value="ignoree">
                      Ignorer
                    </button>
                  </form>
                  <form action={deciderAlerteCoach}>
                    <input type="hidden" name="athleteId" value={id} />
                    <input type="hidden" name="correspondant" value={espace.athleteId} />
                    <input type="hidden" name="alerteId" value={alerte.id} />
                    <input type="hidden" name="decision" value="ajustee" />
                    <button className="btn btn--ghost" type="submit">
                      Ajuster
                    </button>
                  </form>
                </li>
              ))}
            </ul>
          )}

          <PropositionAllure
            affectationId={id}
            plans={plans.map((plan) => ({
              id: plan.id,
              titre: plan.titre,
              seances: plan.plan.seancesStructurees?.length ?? 0,
              proposition: plan.plan.proposition?.statut === 'proposee',
            }))}
          />

          <h2>Nouveau programme</h2>
          <FormulaireProgramme affectationId={id} />

          <h2>Programmes</h2>
          {espace.programmes.length === 0 ? (
            <p className="callout">Aucun programme pour l’instant.</p>
          ) : (
            <ul className="liste-sorties">
              {espace.programmes.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {libelleStatutProgramme(p.statut)} · modifié le {formaterDateLongue(p.modifieLe.slice(0, 10))}
                      {p.publieLe ? ` · dernière publication le ${formaterDateLongue(p.publieLe.slice(0, 10))}` : ''}
                    </p>
                    <h3 className="carte-sortie__titre">{p.titre}</h3>
                    <TexteMarkdown source={p.contenu} />
                    <div className="btn-row">
                      {statutsAccessibles(p.statut).map((statut) => (
                        <BoutonCoaching
                          key={statut}
                          action={changerStatutProgrammeCoach}
                          champs={{ affectationId: id, programmeId: p.id, statut, versionLue: p.modifieLe }}
                          libelle={libelleActionProgramme(statut)}
                          variante={statut === 'publie' ? 'primaire' : 'secondaire'}
                        />
                      ))}
                    </div>
                    <details>
                      <summary>Modifier ce programme</summary>
                      <p className="small">
                        Un programme publié se modifie en direct : l’athlète voit tout de suite la nouvelle version.
                      </p>
                      <FormulaireProgramme
                        affectationId={id}
                        programme={{ id: p.id, titre: p.titre, contenu: p.contenu, version: p.modifieLe }}
                      />
                    </details>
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
