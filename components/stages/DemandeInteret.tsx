import { MonInteret } from './Interet';
import { jourDuStage } from './libelles';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesStages } from '@/lib/i18n/textes/stages';
import type { PageStage } from '@/lib/serveur/stages';
import type { UsagerConnecte } from '@/lib/serveur/vue';

/**
 * Ce qu'une personne peut faire pour ce stage : créer un compte, accepter la politique, confirmer son adresse, signaler son
 * intérêt ou le retirer. Un seul bouton principal à la fois, jamais un bouton qui échouerait.
 */
export function DemandeInteret({
  stage,
  compte,
  langue,
}: {
  stage: PageStage;
  compte: UsagerConnecte | null;
  langue: Locale;
}) {
  const t = textesStages[langue];
  const { phase, moi } = stage;
  // Un brouillon et un stage archivé ne se montrent qu'à l'équipe, qui a l'avis en tête de page.
  if (phase === 'brouillon' || phase === 'archive') return null;

  const suite = encodeURIComponent(`/espaces/camps/${stage.slug}`);
  // Une demande à confirmer compte déjà : la limite ne la bloque pas. Suspendue, elle ne compte plus.
  const ferme = phase !== 'ouvert' && !(phase === 'limite' && moi && !moi.suspendue);
  const pret = compte?.politiqueAJour === true && compte.adresseConfirmee;

  let entree = null;
  if (ferme) entree = <p>{t.fermee[phase]}</p>;
  else if (!compte) {
    entree = (
      <>
        <p>{t.demande.visiteur}</p>
        <div className="btn-row">
          <Lien className="btn btn--primary" href={`/compte/inscription?suite=${suite}`}>
            {t.demande.creerCompte}
          </Lien>
          <Lien className="btn btn--ghost" href={`/compte/connexion?suite=${suite}`}>
            {t.demande.connexion}
          </Lien>
        </div>
      </>
    );
  } else if (!pret && !moi?.aJour) {
    const [texte, href] = compte.politiqueAJour
      ? [t.demande.confirmer, '/mon-espace/securite']
      : [t.demande.politique, `/compte/politique?suite=${suite}`];
    entree = (
      <p className="callout callout--warn" role="note">
        {texteRiche(texte, { lien: (contenu) => <Lien href={href}>{contenu}</Lien> })}
      </p>
    );
  }

  return (
    <section id="demande" className="panel pile" aria-labelledby="demande-titre">
      <h2 id="demande-titre">{moi ? t.demande.titreMoi : t.demande.titre}</h2>
      <p>{t.sansEngagement}</p>
      {entree}
      {compte ? (
        <MonInteret
          stage={{ id: stage.id, slug: stage.slug, version: stage.version }}
          moi={
            moi && {
              aJour: moi.aJour,
              suspendue: moi.suspendue,
              faite: remplir(t.demande.faite, { date: jourDuStage(moi.creeLe, stage, langue) }),
              contactee:
                moi.contacteLe && remplir(t.demande.contactee, { date: jourDuStage(moi.contacteLe, stage, langue) }),
            }
          }
          ouvert={pret && !ferme}
        />
      ) : null}
    </section>
  );
}
