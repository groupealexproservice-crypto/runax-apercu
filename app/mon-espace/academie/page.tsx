import type { Metadata } from 'next';
import Link from 'next/link';
import { FormulaireModule } from '@/components/academie/FormulaireModule';
import { PageHero } from '@/components/ui/PageHero';
import { idsTermines, modulesProposes, nombreModulesLus, suiteDuModule } from '@/lib/domain/academie';
import { libelleDiscipline, libelleNiveau } from '@/lib/domain/onboarding';
import { journalDe } from '@/lib/serveur/journal';
import { profilCoureurDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Académie',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/academie');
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
        kicker="Académie"
        title="Modules de méthode"
        lead="Chaque module décrit une façon de lire votre journal. Le marquer comme lu enregistre votre progression. Aucune vidéo n’est proposée : elles ne sont pas tournées."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Académie' }]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p>
            {profil ? (
              <>
                Profil : {libelleDiscipline(profil.discipline)}, {libelleNiveau(profil.niveau)}. {termines} module
                {termines > 1 ? 's' : ''} lu{termines > 1 ? 's' : ''} sur {modules.length} proposé
                {modules.length > 1 ? 's' : ''}.
              </>
            ) : (
              <>
                Sans profil de coureur, seuls les modules communs sont affichés, et aucun n’est enregistré.{' '}
                <Link href="/mon-espace/onboarding">Remplir le profil de coureur</Link>
              </>
            )}
          </p>
          <p>
            Les cours écrits déjà publiés restent dans la <Link href="/apprendre">bibliothèque</Link>.
          </p>
          <ul className="liste-modules">
            {modules.map((module) => {
              const fait = lus.has(module.id);
              const suite = suiteDuModule(module, vu, avecRpe);
              return (
                <li key={module.id}>
                  <article className="carte-verre">
                    <h2>{module.titre}</h2>
                    <p>{module.resume}</p>
                    <ol>
                      {module.etapes.map((etape) => (
                        <li key={etape}>{etape}</li>
                      ))}
                    </ol>
                    {fait ? <p>Terminé.</p> : null}
                    {!fait && suite.pret ? <FormulaireModule moduleId={module.id} /> : null}
                    {!fait && !suite.pret ? (
                      <p>
                        {suite.message} <Link href={suite.href}>{suite.lien}</Link>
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
