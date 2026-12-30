import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { RapportFormulaire } from '@/components/performance/RapportFormulaire';
import { datesDuRapport, titreDuRapport } from '@/components/performance/RapportLibelles';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { debutDePeriode, periodesParDefaut, semainesDePeriode } from '@/lib/performance-lab/blocs';
import { rapportsDe } from '@/lib/serveur/lab-rapports';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/performance/rapports';

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesRapports[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  const usager = await exigerUsager(CHEMIN);
  const langue = await langueDeLaRequete();
  const t = textesRapports[langue];
  const demande = await searchParams;
  const lire = (nom: string) => [demande[nom]].flat()[0] ?? '';
  const aujourdhui = dateDuJour(new Date());
  // La page des deux périodes propose sa seconde période ; sinon, les quatre dernières semaines finies.
  const parDefaut = periodesParDefaut(aujourdhui);
  const debut = debutDePeriode(lire('debut'), aujourdhui) ?? parDefaut.debutB;
  const semaines = semainesDePeriode(lire('semaines')) ?? parDefaut.semaines;
  const rapports = await rapportsDe(usager.id);
  return (
    <>
      <PageHero
        kicker={t.kicker}
        title={t.metaTitre}
        lead={t.lead}
        crumbs={[
          { href: '/', label: getT(langue)('nav.home') },
          { href: '/mon-espace', label: textesEspace[langue].fil.espace },
          { href: '/mon-espace/performance', label: textesPerformance[langue].metaTitre },
          { label: t.metaTitre },
        ]}
      />
      <section className="sec">
        <div className="wrap--narrow pile">
          {lire('avis') === 'supprime' ? (
            <MessageForm etat={{ reussi: true, message: getT(langue)('lab.reportDeleted') }} id="rapports-avis" />
          ) : null}
          <section className="pile" aria-labelledby="rapports-liste-titre">
            <h2 id="rapports-liste-titre">{t.liste.titre}</h2>
            {rapports.length === 0 ? (
              <p>{t.liste.vide}</p>
            ) : (
              <ul className="liste-simple">
                {rapports.map((rapport) => (
                  <li key={rapport.id}>
                    <Lien href={`${CHEMIN}/${rapport.id}`}>{titreDuRapport(rapport, langue)}</Lien>
                    <br />
                    <span className="muted">{datesDuRapport(t.liste.ligne, rapport, langue)}</span>
                    {rapport.partageLe ? (
                      <>
                        <br />
                        <strong>{t.liste.partage}</strong>
                      </>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </section>
          <section className="pile" aria-labelledby="rapport-nouveau-titre">
            <h2 id="rapport-nouveau-titre">{t.liste.nouveau}</h2>
            <RapportFormulaire debut={debut} semaines={semaines} />
          </section>
        </div>
      </section>
    </>
  );
}
