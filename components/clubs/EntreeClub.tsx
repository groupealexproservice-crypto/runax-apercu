import { RejoindreClub } from '@/components/clubs/MonAdhesion';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { encadre } from '@/lib/domain/clubs';
import { versAvecSuite } from '@/lib/domain/comptes';
import type { Locale } from '@/lib/i18n/locales';
import { textesClubs } from '@/lib/i18n/textes/clubs';
import type { PageClub } from '@/lib/serveur/clubs';
import type { UsagerConnecte } from '@/lib/serveur/vue';

/**
 * Ce qui manque à une personne pour entrer dans un club : un compte, l'accord à la politique en vigueur ou une adresse
 * confirmée. Null si rien ne manque. Après chacune de ces étapes, elle revient à `suite`.
 */
export function EtapeAvantDentrer({
  compte,
  suite,
  langue,
}: {
  compte: UsagerConnecte | null;
  suite: string;
  langue: Locale;
}) {
  const t = textesClubs[langue].page;
  if (!compte) {
    return (
      <div className="btn-row">
        <Lien className="btn btn--primary" href={versAvecSuite('/compte/inscription', suite)}>
          {t.creerCompte}
        </Lien>
        <Lien className="btn btn--ghost" href={versAvecSuite('/compte/connexion', suite)}>
          {t.connexion}
        </Lien>
      </div>
    );
  }
  const [texte, href] = compte.politiqueAJour
    ? [t.confirmer, '/mon-espace/securite']
    : [t.politique, `/compte/politique?suite=${encodeURIComponent(suite)}`];
  return (
    <p className="callout callout--warn" role="note">
      {texteRiche(texte, { lien: (contenu) => <Lien href={href}>{contenu}</Lien> })}
    </p>
  );
}

/** Vrai quand rien ne manque à cette personne pour entrer dans un club. */
export function peutEntrer(compte: UsagerConnecte | null): compte is UsagerConnecte {
  return compte !== null && compte.politiqueAJour && compte.adresseConfirmee;
}

/**
 * L'entrée dans un club, selon la personne : créer un compte et revenir, accepter la politique, confirmer son adresse,
 * rejoindre ; et, pour qui l'encadre, proposer une sortie ou le gérer. Jamais un bouton qui échouerait.
 */
export function EntreeClub({ vue, compte, langue }: { vue: PageClub; compte: UsagerConnecte | null; langue: Locale }) {
  const t = textesClubs[langue].page;
  const { club } = vue;
  if (vue.exclu) {
    return (
      <p className="callout callout--warn" role="note">
        {t.exclu}
      </p>
    );
  }
  if (!vue.estMembre && !peutEntrer(compte)) {
    return <EtapeAvantDentrer compte={compte} suite={`/clubs/${club.slug}`} langue={langue} />;
  }
  return (
    <>
      <RejoindreClub club={{ id: club.id, slug: club.slug }} estMembre={vue.estMembre} />
      {encadre(vue.rang) ? (
        <div className="btn-row">
          <Lien className="btn btn--primary" href={`/clubs/${club.slug}/gestion#proposer`}>
            {t.proposer}
          </Lien>
          <Lien className="btn btn--ghost" href={`/clubs/${club.slug}/gestion`}>
            {t.gerer}
          </Lien>
        </div>
      ) : null}
    </>
  );
}
