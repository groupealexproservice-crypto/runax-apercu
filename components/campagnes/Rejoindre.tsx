import { FormulaireParticipation } from '@/components/campagnes/FormulaireParticipation';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesCampagnes } from '@/lib/i18n/textes/campagnes';
import type { PageCampagne } from '@/lib/serveur/campagnes';
import type { UsagerConnecte } from '@/lib/serveur/vue';

/**
 * L'entrée dans le challenge, selon la personne : créer un compte et revenir ici, accepter la politique, confirmer son
 * adresse, rejoindre, ou ajouter une sortie si elle participe déjà. Un seul bouton principal à la fois, jamais un bouton
 * qui échouerait.
 */
export function Rejoindre({
  challenge,
  compte,
  langue,
}: {
  challenge: PageCampagne;
  compte: UsagerConnecte | null;
  langue: Locale;
}) {
  const t = textesCampagnes[langue];
  const suite = encodeURIComponent(`/challenges/${challenge.slug}`);
  const inscrit = challenge.moi?.statut === 'active';
  const reglement = (
    <Lien className="btn btn--ghost" href={`/challenges/${challenge.slug}/reglement`}>
      {t.rejoindre.reglement}
    </Lien>
  );
  const attente =
    challenge.phase === 'a-venir' ? (
      <p className="small">{remplir(t.rejoindre.avant, { date: formaterDateLongue(challenge.debut, langue) })}</p>
    ) : null;

  // Un brouillon ne se rejoint pas : seule l'équipe le voit.
  if (challenge.statut === 'brouillon') return null;
  if (challenge.phase === 'terminee') {
    return (
      <>
        <p>{t.rejoindre.termine}</p>
        <div className="btn-row">{reglement}</div>
      </>
    );
  }
  if (!compte) {
    return (
      <>
        <div className="btn-row">
          <Lien className="btn btn--primary" href={`/compte/inscription?suite=${suite}`}>
            {t.rejoindre.bouton}
          </Lien>
          <Lien className="btn btn--ghost" href={`/compte/connexion?suite=${suite}`}>
            {t.rejoindre.compte}
          </Lien>
        </div>
        {attente}
      </>
    );
  }
  if (!inscrit && (!compte.politiqueAJour || !compte.adresseConfirmee)) {
    const [texte, href] = compte.politiqueAJour
      ? [t.rejoindre.confirmer, '/mon-espace/securite']
      : [t.rejoindre.politique, `/compte/politique?suite=${suite}`];
    return (
      <p className="callout callout--warn" role="note">
        {texteRiche(texte, { lien: (contenu) => <Lien href={href}>{contenu}</Lien> })}
      </p>
    );
  }
  return (
    <>
      <FormulaireParticipation campagneId={challenge.id} slug={challenge.slug} statut={challenge.moi?.statut ?? null} />
      {attente}
      {inscrit ? (
        <div className="btn-row">
          <Lien className="btn btn--primary" href="/mon-espace/sorties/nouvelle">
            {t.moi.ajouter}
          </Lien>
          <Lien className="btn btn--ghost" href="/outils/import">
            {t.moi.importer}
          </Lien>
        </div>
      ) : null}
    </>
  );
}
