import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { FormulaireMessage } from '@/components/espace/FormulaireMessage';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { nomEquipe, texteMessageAutomatique } from '@/lib/domain/messages-coach';
import { formaterDateHeure } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesMessagesCoach } from '@/lib/i18n/textes/messages-coach';
import { filPour } from '@/lib/serveur/suivi';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: textesMessagesCoach[await langueDeLaRequete()].fil.metaTitre,
    robots: { index: false, follow: false },
  };
}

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
  const langue = await langueDeLaRequete();
  const textes = textesMessagesCoach[langue];
  const t = textes.fil;
  const fil = await filPour(usager.id, correspondant);
  if (!fil) notFound();
  const pseudo = usager.id === fil.athleteId ? fil.pseudos.coach : fil.pseudos.athlete;
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={remplir(t.titre, { pseudo })}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/messages', label: textes.liste.fil },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {fil.messages.length === 0 ? (
            <p className="callout">{t.aucunMessage}</p>
          ) : (
            <ol className="liste-sorties">
              {fil.messages.map((message) => (
                <li key={message.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {message.auteurId === usager.id
                        ? t.vous
                        : message.auteur === 'coach'
                          ? t.coach
                          : message.auteur === 'athlete'
                            ? t.athlete
                            : nomEquipe(langue)}
                      {message.alerteCode ? ` · ${t.automatique}` : ''} · {formaterDateHeure(message.creeLe, langue)}
                    </p>
                    {/* Un message écrit est montré tel quel ; un message automatique, dans la langue de la page. */}
                    <p className="texte-libre">
                      {message.alerteCode
                        ? texteMessageAutomatique(message.alerteCode, message.texte, langue)
                        : message.texte}
                    </p>
                  </article>
                </li>
              ))}
            </ol>
          )}
          {brouillon === '1' ? (
            <p className="callout" role="status">
              {t.brouillon}{' '}
              {usager.id === fil.coachId ? (
                <Lien href={`/mon-espace/coach/athletes/${fil.affectationId}`}>{t.modifierProgramme}</Lien>
              ) : null}
            </p>
          ) : null}
          {fil.ecriture ? (
            <FormulaireMessage correspondant={correspondant} />
          ) : (
            <p className="small">{t.lectureSeule}</p>
          )}
          <p>
            <Lien href="/mon-espace/messages">{t.tousLesFils}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
