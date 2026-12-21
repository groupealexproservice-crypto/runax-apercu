import type { Metadata } from 'next';
import { texteRiche } from '@/components/i18n/riche';
import { FormulaireAnnulationChangementAdresse } from '@/components/compte/FormulaireAnnulationChangementAdresse';
import { FormulaireChangementAdresse } from '@/components/compte/FormulaireChangementAdresse';
import { FormulaireChangementMotDePasse } from '@/components/compte/FormulaireChangementMotDePasse';
import { FormulaireLangueCourriels } from '@/components/compte/FormulaireLangueCourriels';
import { FormulaireRenvoiConfirmation } from '@/components/compte/FormulaireRenvoiConfirmation';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesReglages } from '@/lib/i18n/textes/reglages';
import { VALIDITE_LIEN_MINUTES } from '@/lib/serveur/courriel/gabarits';
import { profilDe } from '@/lib/serveur/comptes';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesReglages[await langueDeLaRequete()].securite;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

/** Validité du lien envoyé à l'ancienne adresse après un changement, en jours. */
const JOURS_RETABLISSEMENT = VALIDITE_LIEN_MINUTES['retablissement-adresse'] / (24 * 60);

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/securite');
  const langue = await langueDeLaRequete();
  const t = textesReglages[langue].securite;
  const profil = await profilDe(usager.id);
  const enGras = (contenu: string) => <strong>{contenu}</strong>;

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <section aria-labelledby="adresse-titre">
            <h2 id="adresse-titre">{t.adresse}</h2>
            <p className="adresse-courriel">{usager.courriel}</p>
            {profil?.courrielVerifieLe ? (
              <p className="small">
                {remplir(t.confirmee, { date: formaterDateLongue(profil.courrielVerifieLe.slice(0, 10), langue) })}
              </p>
            ) : (
              <>
                <p className="callout callout--warn" role="note">
                  {texteRiche(t.aConfirmer, { fort: enGras })}
                </p>
                <FormulaireRenvoiConfirmation />
              </>
            )}
            {profil?.courrielEnAttente && profil.courrielEnAttenteLe ? (
              <div className="callout" role="note">
                <p>
                  {/* L'adresse demandée n'entre pas dans le texte analysé : elle remplace la balise à l'affichage. */}
                  {texteRiche(
                    remplir(t.enAttente, {
                      date: formaterDateLongue(profil.courrielEnAttenteLe.slice(0, 10), langue),
                    }),
                    {
                      fort: enGras,
                      adresse: () => <span className="adresse-courriel">{profil.courrielEnAttente}</span>,
                    },
                  )}
                </p>
                <FormulaireAnnulationChangementAdresse />
              </div>
            ) : null}
            <h3 id="changer-adresse-titre">{t.changer}</h3>
            <FormulaireChangementAdresse titreId="changer-adresse-titre" joursRetablissement={JOURS_RETABLISSEMENT} />
          </section>

          <section aria-labelledby="langue-titre">
            <h2 id="langue-titre">{t.langue}</h2>
            <FormulaireLangueCourriels langue={profil?.langue ?? 'fr'} pagesTraduites={config.langues.includes('en')} />
          </section>

          <section aria-labelledby="mdp-titre">
            <h2 id="mdp-titre">{t.motDePasse}</h2>
            <FormulaireChangementMotDePasse titreId="mdp-titre" />
          </section>
        </div>
      </section>
    </>
  );
}
