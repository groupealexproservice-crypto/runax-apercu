import type { Metadata } from 'next';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { FormulairePolitique } from '@/components/compte/FormulairePolitique';
import { PageHero } from '@/components/ui/PageHero';
import { seDeconnecter } from '@/lib/actions/compte';
import { POLITIQUE_CHANGEMENTS, POLITIQUE_VERSION, suiteSure } from '@/lib/domain/comptes';
import { usagerConnecte } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Nouvelle politique de confidentialité',
  description: 'Nouvel accord à la politique de confidentialité de RUNAX.',
  robots: { index: false, follow: false },
};

/** La version est la date de son texte (AAAA-MM-JJ). */
const formatVersion = new Intl.DateTimeFormat('fr-CA', { dateStyle: 'long', timeZone: 'UTC' });

/**
 * Nouvel accord demandé à un compte qui avait accepté une version antérieure de la politique (docs/decisions.md,
 * « Nouvel accord à la politique »). Sans cet accord, les pages de Mon espace et les fonctions des membres restent
 * fermées ; l'export, le retrait d'un accord, la suppression du compte et la déconnexion restent possibles.
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ suite?: string | string[] }> }) {
  const { suite } = await searchParams;
  const destination = suiteSure(typeof suite === 'string' ? suite : '');
  const usager = await usagerConnecte();
  if (!usager) redirect(`/compte/connexion?suite=${encodeURIComponent(destination)}`);
  if (usager.politiqueAJour) redirect(destination);
  const dateVersion = formatVersion.format(new Date(`${POLITIQUE_VERSION}T00:00:00Z`));
  return (
    <>
      <PageHero
        kicker="Compte membre"
        title="La politique de confidentialité a changé"
        lead={`Pour continuer à utiliser votre compte, lisez ce qui change et acceptez la version du ${dateVersion}.`}
        crumbs={[{ href: '/', label: 'Accueil' }, { label: 'Nouvelle politique' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          <section aria-labelledby="changements-titre">
            <h2 id="changements-titre">Ce qui change</h2>
            <ul className="liste-regles">
              {POLITIQUE_CHANGEMENTS.map((changement) => (
                <li key={changement}>{changement}</li>
              ))}
            </ul>
            <p>
              <Link href="/legal/confidentialite">Lire la politique de confidentialité complète</Link>
            </p>
          </section>

          <section aria-labelledby="accord-titre">
            <h2 id="accord-titre">Mon accord</h2>
            <FormulairePolitique version={POLITIQUE_VERSION} dateVersion={dateVersion} suite={destination} />
          </section>

          <section aria-labelledby="refus-titre">
            <h2 id="refus-titre">Si je ne l’accepte pas</h2>
            <p>
              Votre compte et vos sorties restent tels quels. Tant que vous n’avez pas accepté cette version, Mon espace
              et les fonctions des membres vous restent fermés, mais vous pouvez toujours :
            </p>
            <ul>
              <li>
                <a href="/mon-espace/export" download>
                  télécharger vos données (JSON)
                </a>
                ;
              </li>
              <li>
                <Link href="/mon-espace/confidentialite">retirer un accord ou supprimer votre compte</Link>, sur la page
                Confidentialité et données ;
              </li>
              <li>vous déconnecter.</li>
            </ul>
            <form action={seDeconnecter}>
              <div className="btn-row">
                <button type="submit" className="btn btn--ghost">
                  Me déconnecter
                </button>
              </div>
            </form>
          </section>
        </div>
      </section>
    </>
  );
}
