import type { Metadata } from 'next';
import { BoutonRappelLu, FormulaireRappel } from '@/components/espace/FormulairesPilotage';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier } from '@/lib/domain/formats';
import { alerteOuverte, libelleAlerte } from '@/lib/domain/pilotage';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPilotage } from '@/lib/i18n/textes/pilotage';
import { posteDe } from '@/lib/serveur/pilotage';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesPilotage[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

/** Motif d'un rappel, gardé en français (« Aucune séance notée depuis 3 jours. ») : redit dans la langue de la page. */
function motifDansLaLangue(motif: string, gabarit: string): string {
  const jours = /depuis (\d+) jours/.exec(motif)?.[1];
  return jours === undefined ? motif : remplir(gabarit, { n: jours });
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/pilotage');
  const langue = await langueDeLaRequete();
  const t = textesPilotage[langue];
  const poste = await posteDe(usager.id);
  const ouvertes = poste.alertes.filter((alerte) => alerteOuverte(alerte.statut));
  const nonLus = poste.rappels.filter((rappel) => rappel.luLe === null);

  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.titre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { label: t.fil },
        ]}
      />
      <section className="sec">
        <div className="wrap pile">
          <h2>{t.syntheseTitre}</h2>
          {poste.synthese.suffisant ? (
            <p>
              {remplir(t.synthese, {
                n: poste.synthese.seancesRpe,
                charge: formaterEntier(poste.synthese.charge, langue),
              })}
            </p>
          ) : (
            <>
              <p>
                <strong>{t.insuffisant}</strong> {remplir(t.insuffisantTexte, { n: poste.synthese.seancesRpe })}
              </p>
              <p>
                <Lien className="btn btn--primary" href="/mon-espace/sorties">
                  {t.completerRpe}
                </Lien>
              </p>
            </>
          )}

          <h2>{t.alertesTitre}</h2>
          {ouvertes.length === 0 ? (
            <p>{t.aucuneAlerte}</p>
          ) : (
            <ul>
              {ouvertes.map((alerte) => (
                <li key={alerte.id}>
                  {libelleAlerte(alerte, langue)} {alerte.statut === 'a_valider_coach' ? t.attenteCoach : t.sansCoach}
                </li>
              ))}
            </ul>
          )}
          <p>{t.alertesNote}</p>

          <h2>{t.rappelsTitre}</h2>
          <FormulaireRappel actif={poste.preference?.actif ?? false} delaiJours={poste.preference?.delaiJours ?? 3} />
          {nonLus.length === 0 ? (
            <p>{t.aucunRappel}</p>
          ) : (
            <ul>
              {nonLus.map((rappel) => (
                <li key={rappel.id}>
                  {motifDansLaLangue(rappel.motif, t.motifRappel)} <BoutonRappelLu rappelId={rappel.id} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>
    </>
  );
}
