import type { Metadata } from 'next';
import { FormulaireModule } from '@/components/academie/FormulaireModule';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { PageHero } from '@/components/ui/PageHero';
import {
  idsTermines,
  moduleDansLaLangue,
  modulesProposes,
  nombreModulesLus,
  suiteDuModule,
} from '@/lib/domain/academie';
import { libelleDiscipline, libelleNiveau } from '@/lib/domain/onboarding';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCoureur } from '@/lib/i18n/textes/coureur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { journalDe } from '@/lib/serveur/journal';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesCoureur[await langueDeLaRequete()].academie.metaTitre,
    robots: { index: false, follow: false },
  };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/academie');
  const langue = await langueDeLaRequete();
  const t = textesCoureur[langue].academie;
  const profil = await profilCoureurDe(usager.id);
  const sorties = await journalDe(usager.id);
  const vu = profil ? { discipline: profil.discipline, niveau: profil.niveau } : null;
  const modules = modulesProposes(vu);
  const lus = new Set(idsTermines(profil?.modulesTermines ?? ''));
  const termines = nombreModulesLus(profil?.modulesTermines ?? '', vu);
  const avecRpe = sorties.some((sortie) => sortie.rpe !== null);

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
        <div className="wrap pile">
          <p>
            {profil ? (
              remplir(t.profil, {
                discipline: libelleDiscipline(profil.discipline, langue),
                niveau: libelleNiveau(profil.niveau, langue),
                lus: termines,
                total: modules.length,
              })
            ) : (
              <>
                {t.sansProfil} <Lien href="/mon-espace/onboarding">{t.remplirProfil}</Lien>
              </>
            )}
          </p>
          <p>{texteRiche(t.bibliotheque, { lien: (contenu) => <Lien href="/apprendre">{contenu}</Lien> })}</p>
          <ul className="liste-modules">
            {modules.map((brut) => {
              const lecon = moduleDansLaLangue(brut, langue);
              const fait = lus.has(lecon.id);
              const suite = suiteDuModule(lecon, vu, avecRpe);
              return (
                <li key={lecon.id}>
                  <article className="carte-verre">
                    <h2>{lecon.titre}</h2>
                    <p>{lecon.resume}</p>
                    <ol>
                      {lecon.etapes.map((etape) => (
                        <li key={etape}>{etape}</li>
                      ))}
                    </ol>
                    {fait ? <p>{t.termine}</p> : null}
                    {!fait && suite.pret ? <FormulaireModule moduleId={lecon.id} /> : null}
                    {!fait && !suite.pret && suite.manque ? (
                      <p>
                        {t.manque[suite.manque]} <Lien href={suite.href}>{t.liens[suite.manque]}</Lien>
                      </p>
                    ) : null}
                  </article>
                </li>
              );
            })}
          </ul>
        </div>
      </section>
    </>
  );
}
