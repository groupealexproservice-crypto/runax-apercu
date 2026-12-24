import type { Metadata } from 'next';
import { ConnecteurEssai } from '@/components/connexions/ConnecteurEssai';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { FOURNISSEURS } from '@/lib/connexions/fournisseurs';
import { connecteurOuvert } from '@/lib/domain/connecteurs';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesReglages } from '@/lib/i18n/textes/reglages';
import { etatConnexions } from '@/lib/serveur/connexions';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesReglages[await langueDeLaRequete()].connexions;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/connexions');
  const langue = await langueDeLaRequete();
  const t = textesReglages[langue].connexions;
  const connexion = (await etatConnexions(usager.id)).find((c) => c.fournisseur === 'essai') ?? null;
  const ouvert = connecteurOuvert('essai', process.env);
  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          {ouvert || connexion ? <ConnecteurEssai connexion={connexion} ouvert={ouvert} langue={langue} /> : null}
          <div className="grid grid--2">
            {FOURNISSEURS.map((f) => (
              <article className="card" key={f.id}>
                <h2 className="carte-titre">{f.marque ?? t.fichier}</h2>
                <p>
                  <span className={`badge ${f.etat === 'disponible' ? 'badge--solid' : 'badge--confirm'}`}>
                    {t.etats[f.etat]}
                  </span>
                </p>
                <p>{t.descriptions[f.texte]}</p>
                {f.etat === 'disponible' ? (
                  <p>
                    <Lien href="/outils/import">{t.importer}</Lien>
                  </p>
                ) : null}
              </article>
            ))}
          </div>
          <p className="small">{t.note}</p>
        </div>
      </section>
    </>
  );
}
