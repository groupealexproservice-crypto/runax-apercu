import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { AccordLab } from '@/components/lab/AccordLab';
import { FormulaireMesure } from '@/components/lab/FormulaireMesure';
import { Mesures } from '@/components/lab/Mesures';
import { PageLab } from '@/components/lab/PageLab';
import { MessageForm } from '@/components/ui/Champs';
import { accordActif, accordEnCours } from '@/lib/domain/consentements';
import { dateDuJour, formaterDateHeure } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { consentementsDe } from '@/lib/serveur/consentements';
import { mesuresDe } from '@/lib/serveur/lab';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/lab/mesures';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const { nom, mesures } = textesLab[await langueDeLaRequete()];
  return { title: `${mesures.titre}, ${nom}`, robots: { index: false, follow: false } };
}

/** Les mesures de la personne. Sans son accord, la page ne montre que le texte de l'accord. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const usager = await exigerUsager(CHEMIN);
  const langue = await langueDeLaRequete();
  const { mesures: t, accord: ta } = textesLab[langue];
  const { corriger, avis } = await searchParams;
  const accords = await consentementsDe(usager.id);
  const accord = accordActif(accords, 'performance-lab');
  const aJour = accordEnCours(accords, 'performance-lab') !== null;
  const mesures = accord ? await mesuresDe(usager.id) : [];
  const aCorriger = mesures.find(({ id, retireeLe }) => id === corriger && retireeLe === null);
  const aujourdhui = dateDuJour(new Date());

  return (
    <PageLab langue={langue} titre={t.titre} lead={t.lead} fil={[{ label: t.fil }]}>
      <AccordLab
        accordeLe={accord ? formaterDateHeure(accord.accordeLe, langue) : null}
        aJour={aJour}
        mesuresGardees={mesures.length}
        titre="h2"
        suite={
          <>
            {avis === 'corrigee' ? (
              <MessageForm
                etat={{ reussi: true, message: getT(langue)('lab.done.measureCorrected') }}
                id="mesure-corrigee"
              />
            ) : null}
            {aCorriger ? (
              <section aria-labelledby="corriger-titre" className="lab__formulaire">
                <h2 id="corriger-titre">{t.corriger}</h2>
                <FormulaireMesure key={aCorriger.id} aujourdhui={aujourdhui} mesure={aCorriger} />
              </section>
            ) : null}
            {mesures.length > 0 && !aCorriger ? (
              <div className="btn-row">
                <a className="btn btn--primary" href="#ajouter-titre">
                  {t.ajouter}
                </a>
              </div>
            ) : null}
            <Mesures mesures={mesures} aujourdhui={aujourdhui} />
            {mesures.length > 0 ? (
              <p>
                {/* Un fichier, pas une page : le navigateur le télécharge sans passer par la navigation du site. */}
                <a href={`${CHEMIN}/export?langue=${langue}`} download>
                  {t.exporter}
                </a>
              </p>
            ) : null}
            {aCorriger ? null : (
              <section aria-labelledby="ajouter-titre" className="lab__formulaire">
                <h2 id="ajouter-titre">{t.ajouter}</h2>
                <FormulaireMesure aujourdhui={aujourdhui} />
              </section>
            )}
            <p>
              <Lien href="/mon-espace/confidentialite#lab-titre">{ta.gerer}</Lien>
            </p>
          </>
        }
      />
    </PageLab>
  );
}
