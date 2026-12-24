import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireSignalement } from '@/components/communaute/FormulaireSignalement';
import { BoutonAdhesion } from '@/components/social/BoutonAdhesion';
import { BoutonSuppression } from '@/components/social/BoutonSuppression';
import { FormulaireClub } from '@/components/social/Formulaires';
import { PageHero } from '@/components/ui/PageHero';
import { actionClub, actionSupprimerClub } from '@/lib/actions/social';
import { formaterKm } from '@/lib/domain/formats';
import { ajouterJoursIso, dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesSocial } from '@/lib/i18n/textes/social';
import { classementClub, pageClub } from '@/lib/serveur/social';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesSocial[await langueDeLaRequete()].clubs.kicker, robots: { index: false, follow: false } };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usager = await exigerUsager(`/communaute/clubs/${id}`);
  const langue = await langueDeLaRequete();
  const textes = textesSocial[langue];
  const t = textes.clubs;
  const vue = await pageClub(usager.id, id);
  if (!vue) notFound();
  const { club } = vue;
  const moi = vue.estMembre;
  const fin = dateDuJour(new Date());
  const debut = ajouterJoursIso(fin, -27);
  const rangs = await classementClub(id, debut, fin, usager.id);
  // Avertissement avant un départ qui change le club : seul membre (le club part), ou créateur (il change de main).
  const avertissementDepart = !moi
    ? null
    : vue.estSeulMembre
      ? t.departSeul
      : vue.estCreateur
        ? t.departCreateur
        : null;

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={club.nom}
        lead={<p className="texte-libre">{club.description || textes.aucuneDescription}</p>}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/communaute/clubs', label: t.titre },
          { label: club.nom },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          <p>
            {accorder(t.membres, vue.membres, langue)} {t.classementLead}
          </p>
          {avertissementDepart ? (
            <p className="callout callout--warn" role="note">
              {avertissementDepart}
            </p>
          ) : null}
          <BoutonAdhesion
            action={actionClub}
            champ="clubId"
            id={club.id}
            inscrit={moi}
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
            <section aria-labelledby="club-modifier">
              <h2 id="club-modifier">{textes.modifierTitre}</h2>
              <FormulaireClub club={{ id: club.id, nom: club.nom, description: club.description }} />
              <BoutonSuppression
                action={actionSupprimerClub}
                champ="clubId"
                id={club.id}
                titre={t.supprimer}
                avertissement={t.supprimerAvertissement}
              />
            </section>
          ) : (
            <FormulaireSignalement cibleType="club" cibleId={club.id} />
          )}
        </div>
      </section>
    </>
  );
}
