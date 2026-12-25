import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { cache } from 'react';
import { SortieDuClub } from '@/components/clubs/SortieDuClub';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { BoutonSuppression } from '@/components/social/BoutonSuppression';
import { FormulaireEvenement } from '@/components/social/Formulaires';
import { PageHero } from '@/components/ui/PageHero';
import { actionEvenement, actionSupprimerEvenement } from '@/lib/actions/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import { textesSocial } from '@/lib/i18n/textes/social';
import { pageEvenement } from '@/lib/serveur/social';
import { pageSortieClub } from '@/lib/serveur/sorties-club';
import { exigerUsager, usagerCourant } from '@/lib/serveur/vue';

type Parametres = { params: Promise<{ id: string }> };

/** Sortie de club, si la personne en est membre ; lue une fois par requête, pour les métadonnées et pour la page. */
const lireSortie = cache(async (id: string) => {
  const usager = await usagerCourant();
  return usager && pageSortieClub(usager.id, id);
});

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata({ params }: Parametres): Promise<Metadata> {
  const langue = await langueDeLaRequete();
  const sortie = await lireSortie((await params).id);
  return {
    title: sortie ? textesClubs[langue].sortie.kicker : textesSocial[langue].evenements.kicker,
    robots: { index: false, follow: false },
  };
}

/** Un événement ouvert à tous les membres du site, ou la sortie d'un club, réservée aux siens. */
export default async function Page({ params }: Parametres) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/evenements/${id}`);
  const langue = await langueDeLaRequete();
  const sortie = await lireSortie(id);
  if (sortie) return <SortieDuClub vue={sortie} langue={langue} />;
  const textes = textesSocial[langue];
  const t = textes.evenements;
  const vue = await pageEvenement(usager.id, id);
  if (!vue) notFound();
  const { evenement } = vue;
  const ligne = remplir(t.ligne, { lieu: evenement.lieu, date: formaterDateLongue(evenement.debutLe, langue) });
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={evenement.titre}
        lead={
          <>
            <p>{ligne}.</p>
            <p className="texte-libre">{evenement.description || textes.aucuneDescription}</p>
          </>
        }
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute/evenements', label: t.metaTitre },
          { label: evenement.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>
            {accorder(t.inscriptions, vue.participants, langue)} {t.gratuit}
          </p>
          <BoutonAdhesion
            action={actionEvenement}
            champ="evenementId"
            id={evenement.id}
            inscrit={vue.participe}
            libelleRejoindre={t.rejoindre}
            libelleQuitter={t.quitter}
          />
          {vue.estCreateur ? (
            <section aria-labelledby="evenement-modifier">
              <h2 id="evenement-modifier">{textes.modifierTitre}</h2>
              <FormulaireEvenement
                evenement={{
                  id: evenement.id,
                  titre: evenement.titre,
                  lieu: evenement.lieu,
                  debutLe: evenement.debutLe,
                  description: evenement.description,
                }}
              />
              <BoutonSuppression
                action={actionSupprimerEvenement}
                champ="evenementId"
                id={evenement.id}
                titre={t.supprimer}
                avertissement={textes.supprimerAvertissement}
              />
            </section>
          ) : (
            <FormulaireSignalement cibleType="evenement" cibleId={evenement.id} />
          )}
        </div>
      </section>
    </>
  );
}
