import type { Metadata } from 'next';
import { AccordRecuperation } from '@/components/compte/AccordRecuperation';
import { AccordSante } from '@/components/compte/AccordSante';
import { CommentairesSuspendus } from '@/components/compte/CommentairesSuspendus';
import { FormulaireSuppression } from '@/components/compte/FormulaireSuppression';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { accordActif, accordEnCours, TEXTES_CONSENTEMENT } from '@/lib/domain/consentements';
import { formaterDateHeure } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesConfidentialite } from '@/lib/i18n/textes/confidentialite';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { LIEN_EXPORT_LISIBLE, textesExportLisible } from '@/lib/i18n/textes/export-lisible';
import { commentairesSuspendusDe } from '@/lib/serveur/commentaires-suspendus';
import { consentementsDe } from '@/lib/serveur/consentements';
import { journalDe } from '@/lib/serveur/journal';
import { bilansDe } from '@/lib/serveur/recuperation';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const t = textesConfidentialite[await langueDeLaRequete()].page;
  return { title: t.metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  // Ouverte même sans accord à la politique en vigueur : export, retrait d'un accord et suppression du compte.
  const usager = await exigerUsager('/mon-espace/confidentialite', { memeSansAccord: true });
  const langue = await langueDeLaRequete();
  const t = textesConfidentialite[langue].page;
  const [historique, journal, bilans, suspendus] = await Promise.all([
    consentementsDe(usager.id),
    journalDe(usager.id),
    bilansDe(usager.id),
    commentairesSuspendusDe(usager.id),
  ]);
  const actif = accordActif(historique, 'sante');
  const recuperation = accordActif(historique, 'recuperation');
  const sortiesAvecFrequence = journal.filter((s) => s.fcMoyenne !== null || s.fcMax !== null).length;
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
        <div className="wrap pile page-bureau reglages-bureau">
          <section aria-labelledby="export-titre">
            <h2 id="export-titre">{t.exportTitre}</h2>
            <p>{t.exportTexte}</p>
            <div className="btn-row">
              {/* Route de téléchargement, la même dans les deux langues (app/mon-espace/export/route.ts). */}
              <a className="btn btn--primary" href="/mon-espace/export" download>
                {t.exportBouton}
              </a>
              <a className="btn btn--ghost" href={`${LIEN_EXPORT_LISIBLE}?lang=${langue}`} download>
                {textesExportLisible[langue].telecharger}
              </a>
            </div>
          </section>

          <CommentairesSuspendus nombre={suspendus} />

          <section aria-labelledby="sante-titre">
            <h2 id="sante-titre">{t.santeTitre}</h2>
            <p>{t.santeTexte}</p>
            <AccordSante
              accordeLe={actif ? formaterDateHeure(actif.accordeLe, langue) : null}
              aJour={accordEnCours(historique, 'sante') !== null}
              sortiesConcernees={sortiesAvecFrequence}
            />
          </section>

          <section aria-labelledby="recuperation-titre">
            <h2 id="recuperation-titre">{t.recuperationTitre}</h2>
            <p>{t.recuperationTexte}</p>
            <AccordRecuperation
              accordeLe={recuperation ? formaterDateHeure(recuperation.accordeLe, langue) : null}
              aJour={accordEnCours(historique, 'recuperation') !== null}
              bilansGardes={bilans.length}
            />
          </section>

          <section className="reglages-bureau__large" aria-labelledby="accords-titre">
            <h2 id="accords-titre">{t.historiqueTitre}</h2>
            {historique.length === 0 ? (
              <p className="small">{t.historiqueAucun}</p>
            ) : (
              // Sur un écran étroit, le tableau défile (en anglais, les dates sont plus longues) : la zone se rejoint
              // au clavier pour le faire défiler, comme le tableau des signalements de la page Modération.
              <div className="table-wrap" tabIndex={0} role="region" aria-labelledby="accords-legende">
                <table className="table">
                  <caption id="accords-legende">{t.historiqueLegende}</caption>
                  <thead>
                    <tr>
                      <th scope="col">{t.colonneAccord}</th>
                      <th scope="col">{t.colonneVersion}</th>
                      <th scope="col">{t.colonneDonne}</th>
                      <th scope="col">{t.colonneRetire}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {historique.map((c) => (
                      <tr key={c.id}>
                        <td>{TEXTES_CONSENTEMENT[c.type].textes[langue].titre}</td>
                        <td>{c.version}</td>
                        <td>{formaterDateHeure(c.accordeLe, langue)}</td>
                        <td>
                          {c.retireLe
                            ? remplir(
                                c.causeFin === 'renouvellement'
                                  ? t.finRemplacement
                                  : c.causeFin === 'retrait'
                                    ? t.finRetrait
                                    : t.finInconnue,
                                { date: formaterDateHeure(c.retireLe, langue) },
                              )
                            : t.enCours}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="reglages-bureau__large" aria-labelledby="visibilite-titre">
            <h2 id="visibilite-titre">{t.visibiliteTitre}</h2>
            <ul className="liste-regles">
              {t.visibilite.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>

          <section className="reglages-bureau__large" aria-labelledby="suppression-titre">
            <h2 id="suppression-titre">{t.suppressionTitre}</h2>
            <p>{t.suppressionTexte}</p>
            <FormulaireSuppression />
          </section>

          <p className="small">
            <Lien href="/legal/confidentialite">{t.politique}</Lien>
          </p>
        </div>
      </section>
    </>
  );
}
