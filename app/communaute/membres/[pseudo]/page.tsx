import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { CarteSortie } from '@/components/espace/CarteSortie';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { Lien } from '@/components/i18n/Langue';
import { BoutonDeGeste } from '@/components/ui/BoutonDeGeste';
import { PageHero } from '@/components/ui/PageHero';
import { bloquerMembre } from '@/lib/actions/communaute';
import { libelleNature } from '@/lib/domain/sorties';
import { formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCommunaute } from '@/lib/i18n/textes/communaute';
import { profilPublic } from '@/lib/serveur/communaute';
import { usagerCourant, vueDe } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts, chemin dynamique), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesCommunaute[await langueDeLaRequete()].profil.metaTitre,
    robots: { index: false, follow: false },
  };
}

/** Le pseudo, la présentation et le titre des sorties restent tels que la personne les a écrits. */
export default async function Page({ params }: { params: Promise<{ pseudo: string }> }) {
  const { pseudo } = await params;
  const usager = await usagerCourant();
  const vue = vueDe(usager);
  const profil = await profilPublic(vue, decodeURIComponent(pseudo));
  // Un profil fermé et un profil inexistant reçoivent la même réponse : on ne révèle pas qui existe.
  if (!profil) notFound();
  const langue = await langueDeLaRequete();
  const { metaTitre: communaute, profil: t, carte, blocage } = textesCommunaute[langue];

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={profil.pseudo}
        lead={profil.biographie || t.sansPresentation}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute', label: communaute },
          { label: profil.pseudo },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          <p className="small">{remplir(t.membreDepuis, { date: formaterJour(profil.creeLe, langue) })}</p>
          {profil.estMoi ? (
            <p className="callout">
              {t.pagePublique} <Lien href="/mon-espace/profil">{t.modifier}</Lien>
            </p>
          ) : null}

          <h2>{t.sorties}</h2>
          {profil.sorties.length === 0 ? (
            <p>{t.aucuneSortie}</p>
          ) : (
            <ul className="liste-sorties">
              {profil.sorties.map((s) => (
                <li key={s.id}>
                  <CarteSortie
                    niveau={3}
                    href={`/communaute/sorties/${s.id}`}
                    titre={s.titre}
                    type={libelleNature(s, langue)}
                    date={s.date}
                    distanceM={s.distanceM}
                    dureeS={s.dureeS}
                    allure={s.allure}
                    langue={langue}
                    pied={
                      <span>
                        {accorder(carte.bravos, s.nbBravos, langue)} ·{' '}
                        {accorder(carte.commentaires, s.nbCommentaires, langue)}
                      </span>
                    }
                  />
                </li>
              ))}
            </ul>
          )}

          {usager && !profil.estMoi ? (
            <section aria-labelledby="actions-titre">
              <h2 id="actions-titre">{blocage.titre}</h2>
              <FormulaireSignalement cibleType="membre" cibleId={profil.id} />
              <BoutonDeGeste
                action={bloquerMembre}
                champs={{ cibleId: profil.id }}
                className="btn btn--ghost btn--sm"
                enLigne
              >
                {remplir(blocage.bouton, { pseudo: profil.pseudo })}
              </BoutonDeGeste>
              <p className="small">{blocage.effet}</p>
            </section>
          ) : null}
        </div>
      </section>
    </>
  );
}
