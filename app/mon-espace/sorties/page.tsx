import type { Metadata } from 'next';
import Link from 'next/link';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { PageHero } from '@/components/ui/PageHero';
import { journalDe } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Mon journal',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/sorties');
  const sorties = await journalDe(usager.id);

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Activités"
        lead={`${sorties.length} sortie${sorties.length > 1 ? 's' : ''}. Chaque sortie reste privée jusqu’à ce que vous la partagiez. Un tracé simplifié, sans coordonnées, s’affiche seulement s’il a été gardé.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Activités' }]}
      />
      <section className="sec">
        <div className="wrap">
          <div className="btn-row">
            <Link className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
              Enregistrer une sortie
            </Link>
            <Link className="btn btn--ghost" href="/outils/import">
              Importer GPX / FIT
            </Link>
            <Link className="btn btn--ghost" href="/mon-espace/sorties/direct">
              Chronomètre et suivi
            </Link>
          </div>
          <p className="small">
            Repères indicatifs d’entraînement — ne remplacent pas un avis médical. Votre coach valide tout ajustement.
          </p>
          {sorties.length === 0 ? (
            <p className="callout">
              Aucune activité enregistrée. Importez un fichier GPX/FIT ou saisissez votre première sortie.
            </p>
          ) : (
            <ul className="liste-sorties">
              {sorties.map((s) => (
                <li key={s.id}>
                  <CarteSortie
                    href={`/mon-espace/sorties/${s.id}`}
                    titre={s.titre}
                    type={s.typeLibelle}
                    date={s.date}
                    distanceM={s.distanceM}
                    dureeS={s.dureeS}
                    allure={s.allure}
                    rpe={s.rpe}
                    deniveleM={s.deniveleM}
                    trace={s.traceGps}
                    traceMasquee={s.traceMasquee}
                    pied={<span>{s.partage === 'membres' ? 'Partagée avec les membres' : 'Privée'}</span>}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
