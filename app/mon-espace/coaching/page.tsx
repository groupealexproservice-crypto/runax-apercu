import type { Metadata } from 'next';
import { AcceptationCoaching } from '@/components/coaching/AcceptationCoaching';
import { BoutonCoaching } from '@/components/coaching/BoutonCoaching';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import { MessageForm } from '@/components/ui/Champs';
import { HealthNote } from '@/components/ui/HealthNote';
import { PageHero } from '@/components/ui/PageHero';
import { repondreProposition, terminerMonSuivi } from '@/lib/actions/coaching';
import { avisCoaching } from '@/lib/domain/coaching';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesCoaching } from '@/lib/i18n/textes/coaching';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { coachingDeAthlete, estCoach, programmesPubliesPour } from '@/lib/serveur/coaching';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. L'espace coach, lui, reste en français. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesCoaching[await langueDeLaRequete()];
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ avis?: string | string[] }> }) {
  const usager = await exigerUsager('/mon-espace/coaching');
  const langue = await langueDeLaRequete();
  const t = textesCoaching[langue];
  const { avis } = await searchParams;
  const avisTexte = avisCoaching(avis, langue);
  const [{ propositions, actifs }, programmes, coach] = await Promise.all([
    coachingDeAthlete(usager.id),
    programmesPubliesPour(usager.id),
    estCoach(usager.id),
  ]);

  return (
    <>
      <PageHero
        kicker={textesEspace[langue].fil.espace}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap">
          {avisTexte ? <MessageForm etat={{ reussi: true, message: avisTexte }} id="avis-coaching" /> : null}
          <HealthNote />
          {coach ? (
            <p className="small">
              {texteRiche(t.roleCoach, { lien: (contenu) => <Lien href="/mon-espace/coach">{contenu}</Lien> })}
            </p>
          ) : null}

          <h2>{t.propositionsTitre}</h2>
          {propositions.length === 0 ? (
            <p className="callout">{t.aucuneProposition}</p>
          ) : (
            <ul className="liste-sorties">
              {propositions.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {remplir(t.proposeeLe, { date: formaterDateLongue(p.proposeeLe.slice(0, 10), langue) })}
                    </p>
                    <h3 className="carte-sortie__titre">{remplir(t.coachPropose, { pseudo: p.coachPseudo })}</h3>
                    <p className="small">{t.rienPartage}</p>
                    <AcceptationCoaching affectationId={p.id} />
                    <div className="btn-row">
                      <BoutonCoaching
                        action={repondreProposition}
                        champs={{ affectationId: p.id, reponse: 'refuser' }}
                        libelle={t.refuser}
                        variante="secondaire"
                      />
                    </div>
                  </article>
                </li>
              ))}
            </ul>
          )}

          <h2>{t.coachTitre}</h2>
          {actifs.length === 0 ? (
            <p className="callout">{t.aucunCoach}</p>
          ) : (
            <ul className="liste-sorties">
              {actifs.map((a) => (
                <li key={a.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">{t.suiviActif}</p>
                    <h3 className="carte-sortie__titre">{a.coachPseudo}</h3>
                    <BoutonCoaching
                      action={terminerMonSuivi}
                      champs={{ affectationId: a.id }}
                      libelle={t.terminer}
                      variante="secondaire"
                    />
                  </article>
                </li>
              ))}
            </ul>
          )}

          <h2>{t.programmesTitre}</h2>
          {programmes.length === 0 ? (
            <p className="callout">{t.aucunProgramme}</p>
          ) : (
            <ul className="liste-sorties">
              {programmes.map((p) => (
                <li key={p.id}>
                  <article className="carte-sortie">
                    <p className="carte-sortie__meta">
                      {remplir(t.publiePar, {
                        pseudo: p.coachPseudo,
                        date: formaterDateLongue(p.publieLe.slice(0, 10), langue),
                      })}
                    </p>
                    <h3 className="carte-sortie__titre">{p.titre}</h3>
                    <p className="texte-libre">{p.contenu}</p>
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
