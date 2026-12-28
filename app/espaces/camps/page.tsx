import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { CarteStage } from '@/components/stages/CarteStage';
import { MesDemandes } from '@/components/stages/Interet';
import { ecrit, jourDuStage, periodeDuStage } from '@/components/stages/libelles';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { HUB_HREF, TITRE_HUB } from '@/lib/ecosysteme/espaces';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesStages } from '@/lib/i18n/textes/stages';
import { catalogueStages, mesDemandes } from '@/lib/serveur/stages';
import { usagerConnecte } from '@/lib/serveur/vue';

export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesStages[langue];
  return {
    title: t.titre,
    description: t.metaDescription,
    alternates: alternatesDe('/espaces/camps', langue, config.langues),
  };
}

/** Catalogue des stages publiés. Vide tant que l'équipe n'a rien publié : la page mène alors à ce qui existe. */
export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesStages[langue];
  const compte = await usagerConnecte();
  const stages = await catalogueStages();
  const demandes = compte ? await mesDemandes(compte.id) : [];
  const { videLiens } = t.catalogue;

  return (
    <>
      <PageHero
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: HUB_HREF, label: TITRE_HUB[langue] },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {compte ? (
            <MesDemandes
              demandes={demandes.map(({ stage, demande }) => ({
                stageId: stage.id,
                slug: stage.slug,
                titre: ecrit(stage, 'titre', langue),
                periode: periodeDuStage(stage, langue),
                lisible: stage.phase !== 'archive',
                aJour: demande.aJour,
                suspendue: demande.suspendue,
                faite: remplir(t.mesDemandes.faite, { date: jourDuStage(demande.creeLe, stage, langue) }),
                contactee:
                  demande.contacteLe &&
                  remplir(t.mesDemandes.contactee, { date: jourDuStage(demande.contacteLe, stage, langue) }),
              }))}
            />
          ) : null}
          <h2>{t.catalogue.titre}</h2>
          {stages.length === 0 ? (
            <div className="callout">
              <p>
                <strong>{t.catalogue.vide}</strong> {t.catalogue.videSuite}
              </p>
              <ul>
                <li>
                  <Lien href="/apprendre">{videLiens.cours}</Lien>
                </li>
                <li>
                  <Lien href="/entrainement/plans">{videLiens.plan}</Lien>
                </li>
                <li>
                  <Lien href="/clubs">{videLiens.clubs}</Lien>
                </li>
              </ul>
            </div>
          ) : (
            <>
              <p>{t.sansEngagement}</p>
              <ul className="liste-challenges">
                {stages.map((stage) => (
                  <li key={stage.id}>
                    <CarteStage stage={stage} langue={langue} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  );
}
