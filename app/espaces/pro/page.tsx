import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { PageHero } from '@/components/ui/PageHero';
import { config } from '@/lib/config';
import { espaceParId, HUB_HREF, TITRE_HUB } from '@/lib/ecosysteme/espaces';
import { MARQUE } from '@/lib/ecosysteme/marque';
import { getT } from '@/lib/i18n/messages';
import { alternatesDe } from '@/lib/i18n/pages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspaces } from '@/lib/i18n/textes/espaces';
import { estCoach } from '@/lib/serveur/coaching';
import { espacePartenaire } from '@/lib/serveur/partenaires';
import { usagerCourant } from '@/lib/serveur/vue';

function espacePro() {
  const espace = espaceParId('pro');
  if (!espace) throw new Error('Espace pro inconnu');
  return espace;
}

export async function generateMetadata(): Promise<Metadata> {
  const espace = espacePro();
  const langue = await langueDeLaRequete();
  return {
    title: espace.titre[langue],
    description: espace.resume[langue],
    alternates: alternatesDe(espace.href, langue, config.langues),
  };
}

/** Espace des entraîneurs : parcours déjà construits, sans facturation coach ni paiement ouvert. */
export default async function Page() {
  const espace = espacePro();
  const langue = await langueDeLaRequete();
  const t = textesEspaces[langue];
  const usager = await usagerCourant();
  const coach = usager ? await estCoach(usager.id) : false;
  const marques = usager ? await espacePartenaire(usager.id) : [];
  const etat = espace.etat === 'apercu' && config.indexable ? null : t.etats[espace.etat];

  return (
    <>
      <PageHero
        kicker={MARQUE}
        title={espace.titre[langue]}
        lead={espace.resume[langue]}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: HUB_HREF, label: TITRE_HUB[langue] },
          { label: espace.titre[langue] },
        ]}
      >
        {etat ? (
          <p>
            <Badge>{etat}</Badge>
          </p>
        ) : null}
      </PageHero>
      <div className="sec">
        <div className="wrap pile">
          <p>{t.pro.lead}</p>
          <section className="panel pile" aria-labelledby="pro-coach">
            <h2 id="pro-coach">{t.pro.coachTitre}</h2>
            <p>{t.pro.coachTexte}</p>
            {usager ? (
              coach ? (
                <p>
                  <Lien className="btn btn--primary" href="/mon-espace/coach">
                    {t.pro.ouvrirCoach}
                  </Lien>
                </p>
              ) : (
                <p>
                  {t.pro.pasCoach} <Lien href="/mon-espace/coaching">{t.pro.voirCoachingAthlete}</Lien>
                </p>
              )
            ) : (
              <p>
                <Lien className="btn btn--primary" href="/compte/connexion">
                  {t.pro.connexion}
                </Lien>
              </p>
            )}
          </section>
          <section className="panel pile" aria-labelledby="pro-partenaire">
            <h2 id="pro-partenaire">{t.pro.partenaireTitre}</h2>
            <p>{t.pro.partenaireTexte}</p>
            {usager ? (
              <p>
                <Lien className="btn btn--ghost" href="/mon-espace/partenaire">
                  {marques.length > 0 ? t.pro.ouvrirPartenaire : t.pro.voirPartenaire}
                </Lien>
              </p>
            ) : (
              <p>
                <Lien href="/partenaires">{t.pro.pagePartenaires}</Lien>
              </p>
            )}
          </section>
          <section className="panel pile" aria-labelledby="pro-reseau">
            <h2 id="pro-reseau">{t.pro.reseauTitre}</h2>
            <p>{t.pro.reseauTexte}</p>
            <p>
              <Lien href="/reseau-professionnels">{t.pro.ouvrirReseau}</Lien>
            </p>
          </section>
          <p className="small">{t.pro.limites}</p>
        </div>
      </div>
    </>
  );
}
