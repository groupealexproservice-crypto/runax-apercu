import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { RapportChargeVolumePrive } from '@/components/recap/RapportChargeVolumePrive';
import { titreDePeriode } from '@/components/recap/libelles';
import { PageHero } from '@/components/ui/PageHero';
import { formaterKm } from '@/lib/domain/formats';
import type { PeriodeCourue } from '@/lib/domain/recap';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRecap } from '@/lib/i18n/textes/recap';
import { compteRapportEssai } from '@/lib/serveur/rapport-charge-volume-prive';
import { lirePeriodes } from '@/lib/serveur/recap';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesRecap[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/recap');
  const langue = await langueDeLaRequete();
  const t = textesRecap[langue].index;
  const annees = await lirePeriodes(usager.id);
  const total = ({ sorties, metres }: PeriodeCourue) =>
    remplir(accorder(t.ligne, sorties, langue), { km: formaterKm(metres, langue) });

  return (
    <>
      <PageHero
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: textesRecap[langue].metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {compteRapportEssai(usager.courriel) ? <RapportChargeVolumePrive langue={langue} /> : null}
          {annees.length === 0 ? (
            <>
              <p>{t.vide}</p>
              <p>{t.videSuite}</p>
              <div className="btn-row">
                <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
                  {t.ajouter}
                </Lien>
                <Lien className="btn btn--ghost" href="/outils/import">
                  {t.importer}
                </Lien>
              </div>
            </>
          ) : null}
          {annees.map((annee) => (
            <section key={annee.periode.cle} aria-labelledby={`recap-${annee.periode.cle}`}>
              <h2 id={`recap-${annee.periode.cle}`}>
                <Lien href={`/mon-espace/recap/${annee.periode.cle}`}>
                  {remplir(t.annee, { annee: annee.periode.cle })}
                </Lien>
              </h2>
              <p>{total(annee)}</p>
              <ul className="liste-recaps">
                {annee.mois.map((mois) => (
                  <li key={mois.periode.cle}>
                    <Lien href={`/mon-espace/recap/${mois.periode.cle}`}>{titreDePeriode(mois.periode, langue)}</Lien>
                    <span className="num">{total(mois)}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </section>
    </>
  );
}
