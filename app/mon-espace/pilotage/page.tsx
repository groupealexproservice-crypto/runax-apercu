import type { Metadata } from 'next';
import { FormulaireRappel, RappelsALire } from '@/components/espace/FormulairesPilotage';
import { Lien } from '@/components/i18n/Langue';
import { PageHero } from '@/components/ui/PageHero';
import { formaterEntier } from '@/lib/domain/formats';
import { alerteOuverte, libelleAlerte, libelleRappel } from '@/lib/domain/pilotage';
import { formaterDateLongue } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { accorder, remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesPilotage } from '@/lib/i18n/textes/pilotage';
import { posteDe } from '@/lib/serveur/pilotage';
import { exigerUsager } from '@/lib/serveur/vue';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesPilotage[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

export default async function Page() {
  const usager = await exigerUsager('/mon-espace/pilotage');
  const langue = await langueDeLaRequete();
  const t = textesPilotage[langue];
  const poste = await posteDe(usager.id);
  const ouvertes = poste.alertes.filter((alerte) => alerteOuverte(alerte.statut));
  // Deux lectures distinctes : tout le journal, et ce qui date du suivi. Une décision du coach ne vaut que pour la seconde.
  const duJournal = ouvertes.filter((alerte) => !alerte.affectationId);
  const duSuivi = ouvertes.filter((alerte) => alerte.affectationId);
  const jour = (alerte: { fenetreFin: string }) => formaterDateLongue(alerte.fenetreFin, langue);
  const nonLus = poste.rappels
    .filter((rappel) => rappel.luLe === null)
    .map((rappel) => ({ id: rappel.id, texte: libelleRappel(rappel.motif, langue) }));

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
          {poste.synthese.suffisant && poste.synthese.charge !== null ? (
            <p>
              {remplir(t.synthese, {
                n: poste.synthese.seancesRpe,
                charge: formaterEntier(poste.synthese.charge, langue),
              })}
            </p>
          ) : (
            <>
              <p>
                <strong>{t.insuffisant}</strong> {accorder(t.insuffisantTexte, poste.synthese.seancesRpe, langue)}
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
            <>
              {duJournal.length > 0 ? (
                <>
                  <h3>{t.journalTitre}</h3>
                  <ul>
                    {duJournal.map((alerte) => (
                      <li key={alerte.id}>
                        {jour(alerte)}. {libelleAlerte(alerte, langue)}
                      </li>
                    ))}
                  </ul>
                  <p className="small">{t.journalNote}</p>
                </>
              ) : null}
              {duSuivi.length > 0 ? (
                <>
                  <h3>{t.suiviTitre}</h3>
                  <ul>
                    {duSuivi.map((alerte) => (
                      <li key={alerte.id}>
                        {jour(alerte)}. {libelleAlerte(alerte, langue)}{' '}
                        {alerte.statut === 'a_valider_coach' ? t.attenteCoach : t.sansCoach}
                      </li>
                    ))}
                  </ul>
                  <p className="small">{t.suiviNote}</p>
                </>
              ) : null}
            </>
          )}
          <p>{t.alertesNote}</p>

          <h2>{t.rappelsTitre}</h2>
          <FormulaireRappel actif={poste.preference?.actif ?? false} delaiJours={poste.preference?.delaiJours ?? 3} />
          <RappelsALire rappels={nonLus} />
        </div>
      </section>
    </>
  );
}
