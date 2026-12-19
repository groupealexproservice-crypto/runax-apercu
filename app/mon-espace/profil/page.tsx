import type { Metadata } from 'next';
import Link from 'next/link';
import { debloquerMembre } from '@/lib/actions/communaute';
import { FormulaireProfil } from '@/components/compte/FormulaireProfil';
import { PageHero } from '@/components/ui/PageHero';
import { avisMesuresProfil } from '@/lib/domain/moderation';
import { blocagesDe, profilDe } from '@/lib/serveur/comptes';
import { mesuresSurMonProfil } from '@/lib/serveur/moderation';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Mon profil',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/profil');
  const [profil, bloques, mesures] = await Promise.all([
    profilDe(usager.id),
    blocagesDe(usager.id),
    mesuresSurMonProfil(usager.id),
  ]);

  return (
    <>
      <PageHero
        kicker="Mon espace"
        title="Mon profil"
        lead="Votre profil n’est visible que si vous l’ouvrez aux membres connectés. Il est fermé par défaut."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { label: 'Mon profil' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          {mesures ? (
            <div className="callout" role="note">
              <p>{avisMesuresProfil(mesures)}</p>
              <p>
                <Link href="/mon-espace/moderation">Lire la décision et la contester</Link>
              </p>
            </div>
          ) : null}
          {profil ? (
            <FormulaireProfil
              prenom={profil.prenom}
              pseudo={profil.pseudo}
              biographie={profil.biographie}
              profilPublic={profil.profilPublic}
            />
          ) : null}
          {profil?.profilPublic ? (
            <p className="small">
              Votre page publique :{' '}
              <Link href={`/communaute/membres/${encodeURIComponent(profil.pseudo)}`}>
                voir comment les autres membres la voient
              </Link>
            </p>
          ) : null}

          <section aria-labelledby="bloques-titre">
            <h2 id="bloques-titre">Membres bloqués</h2>
            {bloques.length === 0 ? (
              <p>Aucun membre bloqué.</p>
            ) : (
              <ul className="liste-simple">
                {bloques.map((b) => (
                  <li key={b.id}>
                    <form action={debloquerMembre} className="ligne-formulaire">
                      <input type="hidden" name="cibleId" value={b.id} />
                      <input type="hidden" name="retour" value="/mon-espace/profil" />
                      <span>{b.pseudo}</span>
                      <button type="submit" className="btn btn--ghost btn--sm">
                        Débloquer
                      </button>
                    </form>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </section>
    </>
  );
}
