import type { Metadata } from 'next';
import { FormulaireAnnulationChangementAdresse } from '@/components/compte/FormulaireAnnulationChangementAdresse';
import { FormulaireChangementAdresse } from '@/components/compte/FormulaireChangementAdresse';
import { FormulaireChangementMotDePasse } from '@/components/compte/FormulaireChangementMotDePasse';
import { FormulaireLangueCourriels } from '@/components/compte/FormulaireLangueCourriels';
import { FormulaireRenvoiConfirmation } from '@/components/compte/FormulaireRenvoiConfirmation';
import { FormulaireSecondFacteur } from '@/components/compte/FormulaireSecondFacteur';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { profilDe } from '@/lib/serveur/comptes';
import { etatSecondFacteur } from '@/lib/serveur/second-facteur';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Sécurité du compte',
  robots: { index: false, follow: false },
};

export default async function Page({ searchParams }: { searchParams: Promise<{ facteur?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace/securite');
  const { facteur } = await searchParams;
  const t = getT(await langueDeLaRequete());
  const profil = await profilDe(usager.id);
  const secondFacteur = await etatSecondFacteur(usager.id);
  const avis =
    facteur === 'actif'
      ? t('account.secondFactor.enabled')
      : facteur === 'retire'
        ? t('account.secondFactor.disabled')
        : null;

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Sécurité du compte"
        lead="Adresse courriel, langue des courriels, mot de passe et second facteur."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Sécurité' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          {avis ? <MessageForm etat={{ reussi: true, message: avis }} id="second-facteur-avis" /> : null}
          <section aria-labelledby="adresse-titre">
            <h2 id="adresse-titre">Adresse courriel</h2>
            <p className="adresse-courriel">{usager.courriel}</p>
            {profil?.courrielVerifieLe ? (
              <p className="small">Adresse confirmée le {formaterDateLongue(profil.courrielVerifieLe.slice(0, 10))}.</p>
            ) : (
              <>
                <p className="callout callout--warn" role="note">
                  <strong>Adresse à confirmer.</strong> Ouvrez le lien reçu à l’inscription. Sans adresse confirmée,
                  vous ne pouvez ni partager vos sorties ni commenter dans la communauté.
                </p>
                <FormulaireRenvoiConfirmation />
              </>
            )}
            {profil?.courrielEnAttente && profil.courrielEnAttenteLe ? (
              <div className="callout" role="note">
                <p>
                  <strong>Changement d’adresse en attente.</strong> Le{' '}
                  {formaterDateLongue(profil.courrielEnAttenteLe.slice(0, 10))}, vous avez demandé à utiliser{' '}
                  <span className="adresse-courriel">{profil.courrielEnAttente}</span>. Ouvrez le lien envoyé à cette
                  adresse pour confirmer ; d’ici là, votre compte garde l’adresse ci-dessus.
                </p>
                <FormulaireAnnulationChangementAdresse />
              </div>
            ) : null}
            <h3 id="changer-adresse-titre">Changer d’adresse</h3>
            <FormulaireChangementAdresse titreId="changer-adresse-titre" />
          </section>

          <section aria-labelledby="langue-titre">
            <h2 id="langue-titre">Langue des courriels</h2>
            <FormulaireLangueCourriels langue={profil?.langue ?? 'fr'} />
          </section>

          <section aria-labelledby="mdp-titre">
            <h2 id="mdp-titre">Mot de passe</h2>
            <FormulaireChangementMotDePasse titreId="mdp-titre" />
          </section>

          <section aria-labelledby="second-facteur-titre">
            <h2 id="second-facteur-titre">Second facteur</h2>
            <FormulaireSecondFacteur etat={secondFacteur} />
          </section>
        </div>
      </section>
    </>
  );
}
