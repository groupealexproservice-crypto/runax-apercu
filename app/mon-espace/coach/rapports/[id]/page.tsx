import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { RapportFige } from '@/components/performance/RapportFige';
import { datesDuRapport, titreDuRapport } from '@/components/performance/RapportLibelles';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { rapportPourCoach } from '@/lib/serveur/lab-rapports';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesRapports[await langueDeLaRequete()].coach.titre, robots: { index: false, follow: false } };
}

/**
 * Un rapport que l'athlète suivi montre à son coach. Une seule lecture, d'un seul instant : repris avant elle, le rapport
 * n'existe pas ici ; repris après, la page suivante ne l'a plus.
 */
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/coach/rapports/${id}`);
  const rapport = await rapportPourCoach(usager.id, id);
  if (!rapport) notFound();
  const langue = await langueDeLaRequete();
  const t = textesRapports[langue].coach;
  const titre = titreDuRapport(rapport, langue);
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={titre}
        lead={remplir(datesDuRapport(t.rapport, rapport, langue), { pseudo: rapport.athletePseudo })}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/coach', label: t.kicker },
          {
            href: `/mon-espace/coach/athletes/${rapport.affectationId}`,
            label: remplir(t.retour, { pseudo: rapport.athletePseudo }),
          },
          { label: titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <RapportFige contenu={rapport.contenu} langue={langue} />
        </div>
      </section>
    </>
  );
}
