import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { FormulaireRapport } from '@/components/lab/FormulaireRapport';
import { periodeDuBloc } from '@/components/lab/libelles';
import { PageLab } from '@/components/lab/PageLab';
import { MessageForm } from '@/components/ui/Champs';
import { blocsParDefaut } from '@/lib/domain/blocs';
import { dateDuJour, formaterJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { rapportsDe } from '@/lib/serveur/lab';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/lab/rapports';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const { nom, rapports } = textesLab[await langueDeLaRequete()];
  return { title: `${rapports.titre}, ${nom}`, robots: { index: false, follow: false } };
}

/** Rapports de la personne, le dernier d'abord, puis de quoi en créer un sur les quatre dernières semaines finies. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const usager = await exigerUsager(CHEMIN);
  const langue = await langueDeLaRequete();
  const { rapports: t } = textesLab[langue];
  const { avis } = await searchParams;
  const rapports = await rapportsDe(usager.id);
  const { debutB, semaines } = blocsParDefaut(dateDuJour(new Date()));

  return (
    <PageLab langue={langue} titre={t.titre} lead={t.lead} fil={[{ label: t.fil }]}>
      {avis === 'supprime' ? (
        <MessageForm etat={{ reussi: true, message: getT(langue)('lab.done.reportDeleted') }} id="rapport-supprime" />
      ) : null}
      <section aria-labelledby="liste-titre">
        <h2 id="liste-titre">{t.liste}</h2>
        {rapports.length === 0 ? (
          <p>{t.vide}</p>
        ) : (
          <ul className="liste-lab">
            {rapports.map(({ id, debut, fin, creeLe, contenu }) => (
              <li key={id}>
                <p>
                  <Lien href={`${CHEMIN}/${id}`}>
                    {contenu.titre || periodeDuBloc(t.sansTitre, { debut, fin }, langue)}
                  </Lien>
                </p>
                <p className="muted">
                  {periodeDuBloc(remplir(t.ligne, { date: formaterJour(creeLe, langue) }), { debut, fin }, langue)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="nouveau-titre" className="lab__formulaire">
        <h2 id="nouveau-titre">{t.nouveau}</h2>
        <FormulaireRapport debut={debutB} semaines={semaines} />
      </section>
    </PageLab>
  );
}
