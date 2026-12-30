import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { RapportFige } from '@/components/performance/RapportFige';
import { RapportImprimer } from '@/components/performance/RapportImprimer';
import { datesDuRapport, titreDuRapport } from '@/components/performance/RapportLibelles';
import { GesteConfirme } from '@/components/ui/GesteConfirme';
import { PageHero } from '@/components/ui/PageHero';
import { partagerMonRapport, reprendreMonRapport, supprimerMonRapport } from '@/lib/actions/performance-lab';
import { formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { coachingDeAthlete } from '@/lib/serveur/coaching';
import { rapportDe } from '@/lib/serveur/lab-rapports';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/performance/rapports';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. Le titre écrit par la personne n'y est pas. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesRapports[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

/** Un rapport tel qu'il a été figé. La page s'imprime sans le reste du site (app/styles/lab.css). */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`${CHEMIN}/${id}`);
  const rapport = await rapportDe(usager.id, id);
  if (!rapport) notFound();
  const [suivi] = (await coachingDeAthlete(usager.id)).actifs;
  const langue = await langueDeLaRequete();
  const { kicker, metaTitre, rapport: t, partage } = textesRapports[langue];
  const titre = titreDuRapport(rapport, langue);
  const adresseCsv = await adresseDansLaLangue(`${CHEMIN}/${id}/export`);
  return (
    <div className="rapport-lab">
      <PageHero
        kicker={kicker}
        title={titre}
        lead={datesDuRapport(t.lead, rapport, langue)}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/performance', label: textesPerformance[langue].metaTitre },
          { href: CHEMIN, label: metaTitre },
          { label: titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <div className="btn-row hors-impression">
            <RapportImprimer libelle={t.imprimer} />
            {rapport.contenu ? (
              <a className="btn btn--ghost" href={adresseCsv} download>
                {t.csv}
              </a>
            ) : null}
          </div>
          {rapport.note ? (
            <section aria-labelledby="note-titre">
              <h2 id="note-titre">{t.note}</h2>
              <p className="texte-libre">{rapport.note}</p>
            </section>
          ) : null}
          <RapportFige contenu={rapport.contenu} langue={langue} />
          <section className="pile hors-impression" aria-labelledby="partage-titre">
            <h2 id="partage-titre">{partage.titre}</h2>
            {suivi === undefined ? (
              <p>{partage.sansCoach}</p>
            ) : rapport.partageLe ? (
              <>
                <p role="status">
                  {remplir(partage.ouvert, {
                    pseudo: suivi.coachPseudo,
                    date: formaterJour(rapport.partageLe, langue),
                  })}
                </p>
                <div className="btn-row"><BoutonCoaching
                  key="reprendre"
                  action={reprendreMonRapport}
                  champs={{ rapportId: id, affectationId: suivi.id }}
                  libelle={partage.reprendre}
                  variante="secondaire"
                /></div>
              </>
            ) : (
              <>
                <p>{remplir(partage.texte, { pseudo: suivi.coachPseudo })}</p>
                <div className="btn-row"><BoutonCoaching
                  key="partager"
                  action={partagerMonRapport}
                  champs={{ rapportId: id, affectationId: suivi.id }}
                  libelle={partage.partager}
                /></div>
              </>
            )}
          </section>
          <div className="hors-impression">
            <GesteConfirme
              action={supprimerMonRapport}
              champs={{ rapportId: id }}
              titre={t.supprimer.titre}
              avertissement={t.supprimer.texte}
              bouton={t.supprimer.bouton}
            />
          </div>
        </div>
      </section>
    </div>
  );
}
