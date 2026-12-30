import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { ComparerPeriodes } from '@/components/performance/ComparerPeriodes';
import { PageHero } from '@/components/ui/PageHero';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { choixDesPeriodes } from '@/lib/performance-lab/blocs';
import { periodesPourCoach } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const { titre } = textesRapports[await langueDeLaRequete()].coach.periodes;
  return { title: titre, robots: { index: false, follow: false } };
}

interface Props {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

/**
 * Deux périodes d'un athlète, pour son coach. Une seule lecture, d'un seul instant, qui ne rend que des sommes : le suivi fini
 * avant elle, la page n'existe plus. Rien n'est gardé, parce qu'une copie chez le coach survivrait au suivi.
 */
export default async function Page({ params, searchParams }: Props) {
  const { id } = await params;
  const usager = await exigerUsager(`/mon-espace/coach/athletes/${encodeURIComponent(id)}/periodes`);
  const langue = await langueDeLaRequete();
  const demande = await searchParams;
  const lire = (nom: string) => [demande[nom]].flat()[0] ?? '';
  const maintenant = new Date();
  const periodes = choixDesPeriodes(
    { debutA: lire('debutA'), debutB: lire('debutB'), semaines: lire('semaines') },
    dateDuJour(maintenant),
    langue,
  );
  const lues = await periodesPourCoach(usager.id, id, periodes.choix.ok ? periodes.choix.valeur : null, { maintenant });
  if (!lues) notFound();
  const { kicker, retour, periodes: t } = textesRapports[langue].coach;
  return (
    <>
      <PageHero
        kicker={kicker}
        title={t.titre}
        lead={remplir(t.lead, { pseudo: lues.pseudo })}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/coach', label: kicker },
          { href: `/mon-espace/coach/athletes/${id}`, label: remplir(retour, { pseudo: lues.pseudo }) },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <ComparerPeriodes demande={periodes} blocs={lues.blocs} langue={langue} />
          <p className="small">{t.aide}</p>
        </div>
      </section>
    </>
  );
}
