import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { DemandesEtFermeture, etatPourEquipe, RelectureEtEtat } from '@/components/stages/FicheEquipe';
import { FormulaireProgramme, FormulaireStage } from '@/components/stages/FormulairesEquipe';
import { periodeDuStage } from '@/components/stages/libelles';
import { MessageForm } from '@/components/ui/Champs';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { gererStage } from '@/lib/actions/stages-equipe';
import { joursDuStage, saisieDuStage, TEXTES_JOUR, type JourStage } from '@/lib/domain/stages';
import { formaterDateLongue } from '@/lib/domain/validation';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { stagePourEquipe } from '@/lib/serveur/stages';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

export const metadata: Metadata = { title: 'Fiche d’un stage', robots: { index: false, follow: false } };

/** Ce qui vient de changer, après un geste qui rouvre la fiche (lib/actions/stages-equipe.ts). */
const AVIS: Readonly<Record<string, string>> = {
  cree: 'Brouillon créé. Complétez la fiche et le programme de chaque jour, puis relisez la page.',
  relu: 'Relecture notée.',
  publie: 'Stage publié : sa page est ouverte à tous.',
  ferme: 'C’est fait : la page ne prend plus de demande.',
  rouvert: 'Demandes rouvertes.',
  archive: 'Stage archivé : sa page a quitté le site.',
};

const SANS_TEXTE = Object.fromEntries(TEXTES_JOUR.map((champ) => [champ, ''])) as Omit<JourStage, 'numero'>;

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ avis?: string | string[] }>;
}) {
  const { id } = await params;
  const usager = await usagerCourant();
  if (!usager) redirect(`/compte/connexion?suite=/administration/stages/${encodeURIComponent(id)}`);
  if (!usager.estAdmin) notFound();
  const stage = await stagePourEquipe(vueDe(usager), id);
  if (!stage) notFound();
  const { avis } = await searchParams;
  const message = typeof avis === 'string' ? AVIS[avis] : undefined;
  const brouillon = stage.statut === 'brouillon';
  const archive = stage.statut === 'archive';
  const jours = joursDuStage(stage).map((date, i) => ({
    ...(stage.jours.find((jour) => jour.numero === i + 1) ?? SANS_TEXTE),
    numero: i + 1,
    date: formaterDateLongue(date, 'fr'),
  }));

  return (
    <>
      <PageHero
        kicker={`Équipe ${MARQUE}`}
        title={stage.titreFr}
        lead={`${etatPourEquipe(stage)}. ${periodeDuStage(stage, 'fr')}.`}
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/administration/stages', label: 'Stages' },
          { label: stage.titreFr },
        ]}
      />
      <section className="sec">
        <div className="wrap pile fiche-equipe">
          {message ? <MessageForm etat={{ reussi: true, message }} id="avis-stage" /> : null}
          <p>
            <Link href={`/espaces/camps/${stage.slug}`}>
              {brouillon || archive ? 'Voir la page, ouverte à l’équipe seulement' : 'Voir la page publique'}
            </Link>
          </p>
          <RelectureEtEtat stage={stage} />
          {brouillon ? null : <DemandesEtFermeture stage={stage} />}
          {archive ? null : (
            <>
              <section aria-labelledby="fiche-titre">
                <h2 id="fiche-titre">Fiche</h2>
                {brouillon ? null : (
                  <p className="small">
                    Un changement de dates, de lieu ou de niveau est dit aux personnes qui ont signalé leur intérêt :
                    elles relisent le stage, puis confirment ou retirent leur demande.
                  </p>
                )}
                <FormulaireStage
                  stageId={stage.id}
                  vuLe={stage.modifieLe}
                  valeurs={saisieDuStage(stage)}
                  publie={!brouillon}
                />
              </section>
              <section aria-labelledby="programme-titre">
                <h2 id="programme-titre">Programme</h2>
                {stage.aEcrire.length > 0 ? (
                  <p className="callout">Journées à finir d’écrire : {stage.aEcrire.join(', ')}.</p>
                ) : null}
                <FormulaireProgramme
                  // Les journées suivent les dates : un stage allongé en ajoute.
                  key={jours.length}
                  stageId={stage.id}
                  vuLe={stage.modifieLe}
                  jours={jours}
                />
              </section>
            </>
          )}
          {brouillon ? (
            <GesteConfirme
              action={gererStage}
              champs={{ stageId: stage.id, geste: 'supprimer' }}
              titre="Supprimer le brouillon"
              avertissement="Sa fiche et son programme seront effacés. Personne ne les a vus hors de l’équipe."
              bouton="Supprimer définitivement"
            />
          ) : null}
        </div>
      </section>
    </>
  );
}
