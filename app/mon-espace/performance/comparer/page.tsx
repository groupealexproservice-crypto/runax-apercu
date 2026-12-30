import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { ComparerPeriodes } from '@/components/performance/ComparerPeriodes';
import { ComparerSorties } from '@/components/performance/ComparerSorties';
import { ComparerTests } from '@/components/performance/ComparerTests';
import { MessageForm } from '@/components/ui/Champs';
import { PageHero } from '@/components/ui/PageHero';
import { dateDuJour } from '@/lib/domain/validation';
import { getT } from '@/lib/i18n/messages';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesEspace } from '@/lib/i18n/textes/espace';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { textesPerformance } from '@/lib/i18n/textes/performance';
import { choixDesPeriodes, comparerBlocs } from '@/lib/performance-lab/blocs';
import { lireComparateur } from '@/lib/serveur/lab-comparer';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/performance/comparer';
const CHOIX = ['sorties', 'tests', 'periodes'] as const;

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  return { title: textesComparer[await langueDeLaRequete()].metaTitre, robots: { index: false, follow: false } };
}

interface Props {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}

export default async function Page({ searchParams }: Props) {
  const usager = await exigerUsager(CHEMIN);
  const langue = await langueDeLaRequete();
  const t = textesComparer[langue];
  const demande = await searchParams;
  const lire = (nom: string) => [demande[nom]].flat()[0] ?? '';
  const quoi = CHOIX.find((choix) => choix === lire('quoi')) ?? 'sorties';
  const { sorties, tests, gardees } = await lireComparateur(usager.id);
  const [a, b] = [lire('a'), lire('b')];
  const aujourdhui = dateDuJour(new Date());
  const periodes = choixDesPeriodes(
    { debutA: lire('debutA'), debutB: lire('debutB'), semaines: lire('semaines') },
    aujourdhui,
    langue,
  );
  const blocs = periodes.choix.ok ? comparerBlocs(sorties, periodes.choix.valeur, aujourdhui) : null;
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
          <nav className="btn-row" aria-label={t.menu.label}>
            {CHOIX.map((choix) => (
              <Lien
                key={choix}
                className="btn btn--ghost"
                href={`${CHEMIN}?quoi=${choix}`}
                aria-current={choix === quoi ? 'page' : undefined}
              >
                {t.menu[choix]}
              </Lien>
            ))}
          </nav>
          {lire('avis') === 'retiree' ? (
            <MessageForm etat={{ reussi: true, message: getT(langue)('lab.comparisonRemoved') }} id="comparer-avis" />
          ) : null}
          {quoi === 'sorties' ? (
            <ComparerSorties sorties={sorties} gardees={gardees} a={a} b={b} langue={langue} />
          ) : quoi === 'tests' ? (
            <ComparerTests tests={tests} a={a} b={b} langue={langue} />
          ) : (
            <ComparerPeriodes
              demande={periodes}
              blocs={blocs}
              caches={{ quoi }}
              suite={
                blocs && (
                  <p>
                    <Lien
                      href={`/mon-espace/performance/rapports?debut=${blocs.apres.debut}&semaines=${periodes.saisie.semaines}`}
                    >
                      {t.periodes.garder}
                    </Lien>
                  </p>
                )
              }
              langue={langue}
            />
          )}
          <p className="small">{t.exclus}</p>
        </div>
      </section>
    </>
  );
}
