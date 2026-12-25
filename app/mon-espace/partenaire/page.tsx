import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { EspaceDeMarque } from '@/components/partenaires/EspaceDeMarque';
import { PageHero } from '@/components/ui/PageHero';
import { SEUIL_PUBLIC } from '@/lib/domain/campagnes';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPartenaires } from '@/lib/i18n/textes/partenaires';
import { espacePartenaire } from '@/lib/serveur/partenaires';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesPartenaires[await langueDeLaRequete()].espace.metaTitre,
    robots: { index: false, follow: false },
  };
}

/** Pour un compte à qui l'équipe a ouvert une marque ; tout autre compte y lit comment devenir partenaire. */
export default async function Page() {
  const usager = await exigerUsager('/mon-espace/partenaire');
  const langue = await langueDeLaRequete();
  const t = textesPartenaires[langue].espace;
  const marques = await espacePartenaire(usager.id);
  return (
    <>
      <PageHero
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap pile fiche-equipe espace-marque">
          {marques.length === 0 ? (
            <>
              <p className="callout">{t.vide}</p>
              <p>{texteRiche(t.videSuite, { lien: (contenu) => <Lien href="/partenaires">{contenu}</Lien> })}</p>
            </>
          ) : (
            <p className="callout">{remplir(t.limites, { n: SEUIL_PUBLIC })}</p>
          )}
          {marques.map((marque) => (
            <EspaceDeMarque key={marque.id} marque={marque} langue={langue} />
          ))}
        </div>
      </section>
    </>
  );
}
