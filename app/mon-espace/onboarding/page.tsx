import type { Metadata } from 'next';
import { FormulaireOnboarding } from '@/components/espace/FormulaireOnboarding';
import { PageHero } from '@/components/ui/PageHero';
import { exigerUsager } from '@/lib/serveur/vue';
import { profilCoureurDe } from '@/lib/serveur/suivi';

export const metadata: Metadata = {
  title: 'Profil de coureur',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/onboarding');
  const profil = await profilCoureurDe(usager.id);
  return (
    <>
      <PageHero
        kicker="Athlète"
        title="Profil de coureur"
        lead="Discipline, objectif, niveau, volume, disponibilités et historique. Votre coach assigné peut lire ce profil. Rien n’est inventé à votre place."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Profil de coureur' },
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
