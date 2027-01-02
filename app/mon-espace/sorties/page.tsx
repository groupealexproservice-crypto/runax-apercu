import type { Metadata } from 'next';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { EtatVide } from '@/components/espace/EtatVide';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { uneFois } from '@/lib/domain/comptage';
import { libelleNature } from '@/lib/domain/sorties';
import { getT } from '@/lib/i18n/messages';
import { accorder } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { journalDe } from '@/lib/serveur/journal';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesEspace[await langueDeLaRequete()].journal;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/sorties');
  const langue = await langueDeLaRequete();
  const textes = textesEspace[langue];
  const t = textes.journal;
  const sorties = await journalDe(usager.id);

  const actions = (
    <>
      <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
        {textes.tableau.ajouter}
      </Lien>
      <Lien className="btn btn--ghost" href="/outils/import">
        {t.importer}
      </Lien>
      <Lien className="btn btn--ghost" href="/mon-espace/sorties/direct">
        {t.direct}
      </Lien>
    </>
  );

  return (
    <>
      <PageHero
        kicker={textes.fil.espace}
        title={t.titre}
        lead={accorder(t.lead, uneFois(sorties).length, langue)}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textes.fil.espace },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile page-bureau journal-bureau">
          {sorties.length === 0 ? (
            <EtatVide espace="activites" texte={t.vide}>
              {actions}
            </EtatVide>
          ) : (
            <>
              <div className="btn-row">{actions}</div>
              <p className="small">{t.reperes}</p>
              <ul className="liste-sorties">
                {sorties.map((s) => (
                  <li key={s.id}>
                    <CarteSortie
                      niveau={2}
                      href={`/mon-espace/sorties/${s.id}`}
                      titre={s.titre}
                      type={libelleNature(s, langue)}
                      date={s.date}
                      distanceM={s.distanceM}
                      dureeS={s.dureeS}
                      allure={s.allure}
                      langue={langue}
                      rpe={s.rpe}
                      deniveleM={s.deniveleM}
                      trace={s.traceGps}
                      traceMasquee={s.traceMasquee}
                      pied={
                        <>
                          <p className="carte-sortie__note">{s.partage === 'membres' ? t.partagee : t.privee}</p>
                          {s.doublonDe === null ? null : <p className="carte-sortie__note">{t.repetee}</p>}
                        </>
                      }
                    />
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>
    </>
  );
}
