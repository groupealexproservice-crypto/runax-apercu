import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { BoutonSuppression, FormulaireCreation } from '@/components/social/FormulaireCreation';
import { ChampTexte, ChampZone } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { actionEvenement, actionModifierEvenement, actionSupprimerEvenement } from '@/lib/actions/social';
import { DESCRIPTION_SOCIALE_MAX, NOM_SOCIAL_MAX } from '@/lib/domain/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { pageEvenement } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesSocial[await langueDeLaRequete()].evenements.kicker,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/evenements/${id}`);
  const langue = await langueDeLaRequete();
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
        lead={`${ligne}. ${evenement.description || textes.aucuneDescription}`}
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
              <FormulaireCreation action={actionModifierEvenement} libelle={textes.enregistrer}>
                <input type="hidden" name="evenementId" value={evenement.id} />
                <ChampTexte
                  id="evenement-titre"
                  nom="titre"
                  label={textes.champs.titre}
                  defaut={evenement.titre}
                  requis
                  maxLength={NOM_SOCIAL_MAX}
                  indice={remplir(textes.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
                />
                <ChampTexte
                  id="evenement-lieu"
                  nom="lieu"
                  label={textes.champs.lieu}
                  defaut={evenement.lieu}
                  requis
                  maxLength={NOM_SOCIAL_MAX}
                />
                <ChampTexte
                  id="evenement-date"
                  nom="debutLe"
                  type="date"
                  label={textes.champs.date}
                  defaut={evenement.debutLe}
                  requis
                />
                <ChampZone
                  id="evenement-description"
                  nom="description"
                  label={textes.champs.description}
                  defaut={evenement.description}
                  maxLength={DESCRIPTION_SOCIALE_MAX}
                  rows={3}
                />
              </FormulaireCreation>
              <BoutonSuppression
                action={actionSupprimerEvenement}
                champ="evenementId"
                id={evenement.id}
                libelle={textes.supprimer}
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
