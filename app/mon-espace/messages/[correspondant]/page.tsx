import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { FormulaireMessage } from '@/components/espace/FormulaireMessage';
import { PageHero } from '@/components/ui/PageHero';
import { nomEquipe, texteMessageAutomatique } from '@/lib/domain/messages-coach';
import { formaterJour } from '@/lib/domain/validation';
import { filPour } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

export const metadata: Metadata = {
  title: 'Fil',
  robots: { index: false, follow: false },
};

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ correspondant: string }>;
  searchParams: Promise<{ brouillon?: string }>;
}) {
  const { correspondant } = await params;
  const { brouillon } = await searchParams;
  const usager = await exigerUsager(`/mon-espace/messages/${correspondant}`);
  const fil = await filPour(usager.id, correspondant, usager.estAdmin);
  if (!fil) notFound();
  return (
    <>
      <PageHero
        kicker="Message direct"
        title="Fil de suivi"
        lead="Seules les personnes de cette affectation, ou l’équipe autorisée, lisent ces messages."
        crumbs={[
          { href: '/', label: 'Accueil' },
          { href: '/mon-espace', label: 'Mon espace' },
          { href: '/mon-espace/messages', label: 'Messages' },
          { label: 'Fil' },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {fil.messages.length === 0 ? <p className="callout">Aucun message pour l’instant.</p> : null}
          <ol className="liste-sorties">
            {fil.messages.map((message) => (
              <li key={message.id}>
                <article className="carte-sortie">
                  <p className="carte-sortie__meta">
                    {message.auteurId === usager.id
                      ? 'Vous'
                      : message.auteur === 'coach'
                        ? 'Coach'
                        : message.auteur === 'athlete'
                          ? 'Athlète'
                          : nomEquipe('fr')}
                    {message.alerteCode ? ' · Message automatique' : ''} · {formaterJour(message.creeLe, 'fr')}
                  </p>
                  <p>
                    {message.alerteCode
                      ? texteMessageAutomatique(message.alerteCode, message.texte, 'fr')
                      : message.texte}
                  </p>
                </article>
              </li>
            ))}
          </ol>
          {brouillon === '1' ? (
            <p className="callout" role="status">
              Brouillon d’ajustement. Rien n’est envoyé tant que vous n’écrivez pas, et aucun programme n’est publié.{' '}
              {usager.id === fil.coachId ? (
                <Link href={`/mon-espace/coach/athletes/${fil.affectationId}`}>Modifier le programme</Link>
              ) : null}
            </p>
          ) : null}
          {fil.ecriture ? (
            <FormulaireMessage correspondant={correspondant} />
          ) : (
            <p className="small">Ce fil est en lecture : l’affectation n’est plus active.</p>
          )}
          <p>
            <Link href="/mon-espace/messages">Tous les fils</Link>
          </p>
        </div>
      </section>
    </>
  );
}
