import type { Metadata } from 'next';
import { FormulaireChangementMotDePasse } from '@/components/compte/FormulaireChangementMotDePasse';
import { FormulaireLangueCourriels } from '@/components/compte/FormulaireLangueCourriels';
import { FormulaireRenvoiConfirmation } from '@/components/compte/FormulaireRenvoiConfirmation';
import { PageHero } from '@/components/ui/PageHero';
import { formaterDateLongue } from '@/lib/domain/validation';
import { profilDe } from '@/lib/serveur/comptes';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Sécurité du compte',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/securite');
  const profil = await profilDe(usager.id);

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Sécurité du compte"
        lead="Adresse courriel, langue des courriels et mot de passe."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Sécurité' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <section aria-labelledby="adresse-titre">
            <h2 id="adresse-titre">Adresse courriel</h2>
            <p>{usager.courriel}</p>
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
          </section>

          <section aria-labelledby="langue-titre">
            <h2 id="langue-titre">Langue des courriels</h2>
            <FormulaireLangueCourriels langue={profil?.langue ?? 'fr'} />
          </section>

          <section aria-labelledby="mdp-titre">
            <h2 id="mdp-titre">Mot de passe</h2>
            <FormulaireChangementMotDePasse />
          </section>
        </div>
      </section>
    </>
  );
}
