import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { BoutonSuppression, FormulaireCreation } from '@/components/social/FormulaireCreation';
import { ChampTexte, ChampZone } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { actionChallenge, actionModifierChallenge, actionSupprimerChallenge } from '@/lib/actions/social';
import { formaterKm } from '@/lib/domain/formats';
import { DESCRIPTION_SOCIALE_MAX, NOM_SOCIAL_MAX } from '@/lib/domain/social';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { classementChallenge, pageChallenge } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesSocial[await langueDeLaRequete()].challenges.kicker,
    robots: { index: false, follow: false },
  };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/challenges/${id}`);
  const langue = await langueDeLaRequete();
  const textes = textesSocial[langue];
  const t = textes.challenges;
  const vue = await pageChallenge(usager.id, id);
  if (!vue) notFound();
  const { challenge } = vue;
  const rangs = await classementChallenge(id, usager.id);
  const periode = remplir(t.periode, {
    debut: formaterDateLongue(challenge.debut, langue),
    fin: formaterDateLongue(challenge.fin, langue),
  });

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={challenge.titre}
        lead={`${periode}. ${challenge.description || textes.aucuneDescription}`}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute/challenges', label: t.titre },
          { label: challenge.titre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>{accorder(t.participants, vue.participants, langue)}</p>
          <BoutonAdhesion
            action={actionChallenge}
            champ="challengeId"
            id={challenge.id}
            inscrit={vue.participe}
            libelleRejoindre={t.rejoindre}
            libelleQuitter={t.quitter}
          />
          <h2>{textes.classement}</h2>
          {rangs.length === 0 ? (
            <p>{t.aucuneSortie}</p>
          ) : (
            <ol>
              {rangs.map((rang) => (
                <li key={rang.usagerId}>
                  {remplir(accorder(textes.rang, rang.sorties, langue), {
                    pseudo: rang.pseudo,
                    km: formaterKm(rang.distanceM, langue),
                  })}
                </li>
              ))}
            </ol>
          )}
          {vue.estCreateur ? (
            <section aria-labelledby="challenge-modifier">
              <h2 id="challenge-modifier">{textes.modifierTitre}</h2>
              <FormulaireCreation action={actionModifierChallenge} libelle={textes.enregistrer}>
                <input type="hidden" name="challengeId" value={challenge.id} />
                <ChampTexte
                  id="challenge-titre"
                  nom="titre"
                  label={textes.champs.titre}
                  defaut={challenge.titre}
                  requis
                  maxLength={NOM_SOCIAL_MAX}
                  indice={remplir(textes.champs.nomIndice, { max: NOM_SOCIAL_MAX })}
                />
                <ChampZone
                  id="challenge-description"
                  nom="description"
                  label={textes.champs.description}
                  defaut={challenge.description}
                  maxLength={DESCRIPTION_SOCIALE_MAX}
                  rows={3}
                />
                <ChampTexte
                  id="challenge-debut"
                  nom="debut"
                  type="date"
                  label={textes.champs.debut}
                  defaut={challenge.debut}
                  requis
                />
                <ChampTexte
                  id="challenge-fin"
                  nom="fin"
                  type="date"
                  label={textes.champs.fin}
                  defaut={challenge.fin}
                  requis
                />
              </FormulaireCreation>
              <BoutonSuppression
                action={actionSupprimerChallenge}
                champ="challengeId"
                id={challenge.id}
                libelle={textes.supprimer}
                avertissement={textes.supprimerAvertissement}
              />
            </section>
          ) : (
            <FormulaireSignalement cibleType="challenge" cibleId={challenge.id} />
          )}
        </div>
      </section>
    </>
  );
}
