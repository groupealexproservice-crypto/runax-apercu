import type { Metadata } from 'next';
import { GenerateurPlan } from '@/components/entrainement/GenerateurPlan';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesPlans } from '@/lib/i18n/textes/plans';
import { journalPourPlan, parametresDepuisJournal } from '@/lib/domain/aide-plan';
import type { ParametresPlan } from '@/lib/domain/plan';
import { dateDuJour } from '@/lib/domain/validation';
import { journalDe } from '@/lib/serveur/journal';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { usagerCourant } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts) : titre, description et adresse canonique dans la langue de la requête. */
export async function generateMetadata(): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const t = textesPlans[langue];
  return {
    title: t.metaTitre,
    description: t.description,
    alternates: alternatesDe('/entrainement/plans', langue, config.langues),
  };
}

export default async function Page() {
  const langue = await langueDeLaRequete();
  const t = textesPlans[langue];
  const usager = await usagerCourant();
  const defaut: ParametresPlan = {
    discipline: 'route',
    objectif: '10km',
    niveau: 'intermediaire',
    semaines: 8,
    joursDisponibles: [1, 3, 5, 6],
    sortieLongueJour: 6,
    dureeDepartMin: 60,
  };
  let depart = defaut;
  let journal:
    { minutes: number; metres: number; courses: number; source: 'journal' | 'profil' | 'defaut' } | undefined;
  if (usager) {
    const sorties = await journalDe(usager.id);
    const profil = await profilCoureurDe(usager.id);
    const lu = journalPourPlan(sorties, dateDuJour(new Date()));
    depart = parametresDepuisJournal(defaut, lu, profil);
    const source = lu.minutes > 0 ? 'journal' : profil && profil.volumeHebdoMin > 0 ? 'profil' : 'defaut';
    journal = {
      minutes: source === 'profil' ? (profil?.volumeHebdoMin ?? 0) : lu.minutes,
      metres: lu.metres,
      courses: lu.courses,
      source,
    };
  }
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/entrainement', label: t.fil.entrainement },
          { label: t.fil.page },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <GenerateurPlan connecte={usager !== null} depart={usager ? depart : undefined} journal={journal} />
        </div>
      </section>
    </>
  );
}
