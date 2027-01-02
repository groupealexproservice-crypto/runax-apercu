import type { Metadata } from 'next';
import {
  CoursesTerminees,
  Emporter,
  Marques,
  ObjectifsAtteints,
  Progression,
  Saisons,
  Sources,
} from '@/components/career/Passeport';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { getT } from '@/lib/i18n/messages';
import { adresseDansLaLangue, langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCarriere } from '@/lib/i18n/textes/carriere';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { lirePasseport } from '@/lib/serveur/carriere';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesCarriere[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

/** Passeport de carrière : ce que le journal et les objectifs disent d'une carrière, pour la personne seule. */
export default async function Page() {
  const usager = await exigerUsager('/mon-espace/carriere');
  const langue = await langueDeLaRequete();
  const t = textesCarriere[langue];
  const { passeport, horsDocument } = await lirePasseport(usager.id);
  const vide = passeport.saisons.length === 0;
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau carriere-bureau">
          {vide ? (
            <div className="etat-vide">
              <p>
                <strong>{t.vide.texte}</strong>
              </p>
              <div className="btn-row">
                <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  {t.vide.sortie}
                </Lien>
                <Lien className="btn btn--ghost" href="/outils/import">
                  {t.vide.importer}
                </Lien>
                <Lien className="btn btn--ghost" href="/mon-espace/objectifs/nouveau">
                  {t.vide.objectif}
                </Lien>
              </div>
            </div>
          ) : (
            <>
              <Marques passeport={passeport} langue={langue} />
              <CoursesTerminees passeport={passeport} langue={langue} maintenant={new Date()} />
              <ObjectifsAtteints passeport={passeport} langue={langue} />
              <Saisons passeport={passeport} langue={langue} />
              <Progression passeport={passeport} langue={langue} />
              <Emporter
                horsDocument={horsDocument}
                adresse={await adresseDansLaLangue('/mon-espace/carriere/document')}
                langue={langue}
              />
            </>
          )}
          <Sources langue={langue} />
        </div>
      </section>
    </>
  );
}
