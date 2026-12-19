import type { Metadata } from 'next';
import Link from 'next/link';
import { PageHero } from '@/components/ui/PageHero';
import { correspondantsDe } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Messages',
  robots: { index: false, follow: false },
};

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/messages');
  const correspondants = await correspondantsDe(usager.id);
  return (
    <>
      <PageHero
        kicker="Coach"
        title="Alexandre Ben Amor · Athlète et coach"
        lead="Un fil n’est ouvert qu’entre un athlète et le coach qui lui est assigné. Personne d’autre ne le lit, sauf l’équipe autorisée."
        crumbs={[{ href: '/', label: 'Accueil' }, { href: '/mon-espace', label: 'Mon espace' }, { label: 'Messages' }]}
      />
      <section className="sec">
        <div className="wrap--narrow">
          {correspondants.length === 0 ? (
            <p className="callout">
              Écrivez à votre coach pour partager votre objectif, vos disponibilités et vos sensations.
            </p>
          ) : (
            <ul className="liste-sorties">
              {correspondants.map((c) => (
                <li key={`${c.role}-${c.id}`}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {c.clos ? 'Suivi terminé' : c.role === 'coach' ? 'Coach' : 'Athlète'}
                    </p>
                    <h2 className="carte-sortie__titre">
                      <Link href={`/mon-espace/messages/${c.id}`}>{c.pseudo}</Link>
                    </h2>
                  </article>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
