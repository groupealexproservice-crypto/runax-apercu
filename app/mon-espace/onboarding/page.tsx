import type { Metadata } from 'next';
import { FormulaireOnboarding } from '@/components/espace/FormulaireOnboarding';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCoureur } from '@/lib/i18n/textes/coureur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesCoureur[await langueDeLaRequete()].profil.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/onboarding');
  const langue = await langueDeLaRequete();
  const t = textesCoureur[langue].profil;
  const profil = await profilCoureurDe(usager.id);
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <FormulaireOnboarding
            valeurs={{
              discipline: profil?.discipline ?? 'route',
              objectif: profil?.objectif ?? '',
              niveau: profil?.niveau ?? 'debut',
              volumeHebdoMin: profil ? String(profil.volumeHebdoMin) : '',
              disponibilites: profil?.disponibilites ?? '',
              historique: profil?.historique ?? '',
            }}
          />
        </div>
      </section>
    </>
  );
}
