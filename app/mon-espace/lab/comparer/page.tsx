import type { Metadata } from 'next';
import { Lien } from '@/components/i18n/Langue';
import { ComparaisonsGardees, GarderComparaison } from '@/components/lab/ComparaisonsGardees';
import { Comparaison } from '@/components/lab/Comparaison';
import { nomDeSortie } from '@/components/lab/libelles';
import { PageLab } from '@/components/lab/PageLab';
import { ChampChoix } from '@/components/ui/Champs';
import { formaterEntier } from '@/lib/domain/formats';
import { formaterDateLongue } from '@/lib/domain/validation';
import { remplir } from '@/lib/i18n/remplir';
import { langueDeLaRequete } from '@/lib/i18n/serveur';
import { textesLab } from '@/lib/i18n/textes/lab';
import { choixPourComparer, comparaisonDe, comparaisonsDe } from '@/lib/serveur/lab';
import { exigerUsager } from '@/lib/serveur/vue';

const CHEMIN = '/mon-espace/lab/comparer';
/** Une liste plus longue ne se parcourt plus. Une sortie plus ancienne se compare depuis sa page. */
const SORTIES_PROPOSEES = 200;
const RESSEMBLANTES = 6;

/** Page traduite (lib/i18n/pages.ts), hors indexation dans chaque langue. */
export async function generateMetadata(): Promise<Metadata> {
  const { nom, comparer } = textesLab[await langueDeLaRequete()];
  return { title: `${comparer.titre}, ${nom}`, robots: { index: false, follow: false } };
}

const texte = (valeur: unknown) => (typeof valeur === 'string' ? valeur : '');
const adresseDe = (a: string, b: string) => `${CHEMIN}?a=${encodeURIComponent(a)}&b=${encodeURIComponent(b)}`;

/** Deux sorties côte à côte. L'adresse porte les deux : la page se recharge et se garde en favori telle quelle. */
export default async function Page({ searchParams }: { searchParams: Promise<Record<string, unknown>> }) {
  const usager = await exigerUsager(CHEMIN);
  const langue = await langueDeLaRequete();
  const { comparer: t } = textesLab[langue];
  const demande = await searchParams;
  const [a, b] = [texte(demande.a), texte(demande.b)];
  const { accord, sorties, choisie } = await choixPourComparer(usager.id, a || null);
  const comparaison = a && b ? await comparaisonDe(usager.id, a, b) : null;
  const gardees = await comparaisonsDe(usager.id);
  const proposees = sorties.filter(({ id }, rang) => rang < SORTIES_PROPOSEES || id === a || id === b);
  const options = [
    { valeur: '', libelle: t.choisir },
    ...proposees.map((sortie) => ({ valeur: sortie.id, libelle: nomDeSortie(sortie, langue) })),
  ];
  const connue = (id: string) => (sorties.some((sortie) => sortie.id === id) ? id : '');
  const perdue = [a, b].some((id) => id && !connue(id));
  const dejaGardee = gardees.find(({ comparaison: { avant, apres } }) =>
    [a, b].every((id) => id === avant.id || id === apres.id),
  );

  return (
    <PageLab langue={langue} titre={t.titre} lead={t.lead} fil={[{ label: t.fil }]}>
      {sorties.length < 2 ? (
        <p>{t.vide}</p>
      ) : (
        <form method="get" className="form form--rangee">
          <ChampChoix id="comparer-a" nom="a" label={t.premiere} defaut={connue(a)} options={options} />
          <ChampChoix id="comparer-b" nom="b" label={t.seconde} defaut={connue(b)} options={options} />
          <div className="btn-row">
            <button className="btn btn--primary" type="submit">
              {t.voir}
            </button>
          </div>
        </form>
      )}
      {sorties.length > SORTIES_PROPOSEES ? (
        <p className="small">{remplir(t.limite, { n: formaterEntier(SORTIES_PROPOSEES, langue) })}</p>
      ) : null}
      {perdue ? <p className="callout callout--warn">{t.introuvable}</p> : null}

      {choisie && !comparaison ? (
        <section aria-labelledby="ressemblantes-titre">
          <h2 id="ressemblantes-titre">{t.proposees}</h2>
          {choisie.comparables.length > 0 ? (
            <ul className="liste-lab">
              {choisie.comparables.slice(0, RESSEMBLANTES).map(({ sortie, niveau }) => (
                <li key={sortie.id}>
                  <p>
                    <Lien href={adresseDe(choisie.sortie.id, sortie.id)}>{nomDeSortie(sortie, langue)}</Lien>
                  </p>
                  <p className="muted">{t.niveaux[niveau]}</p>
                </li>
              ))}
            </ul>
          ) : (
            <p>{t.aucuneProposee}</p>
          )}
        </section>
      ) : null}

      {comparaison ? (
        <>
          <section aria-labelledby="resultat-titre">
            <h2 id="resultat-titre">
              {remplir(t.gardees.ligne, {
                avant: formaterDateLongue(comparaison.avant.date, langue),
                apres: formaterDateLongue(comparaison.apres.date, langue),
              })}
            </h2>
            <Comparaison comparaison={comparaison} langue={langue} accord={accord} />
          </section>
          {a === b ? null : (
            <section aria-labelledby="garder-titre" className="lab__formulaire">
              <h2 id="garder-titre">{t.garder.titre}</h2>
              <GarderComparaison key={`${a}-${b}`} a={a} b={b} note={dejaGardee?.note ?? ''} />
            </section>
          )}
        </>
      ) : null}

      <section aria-labelledby="gardees-titre">
        <h2 id="gardees-titre">{t.gardees.titre}</h2>
        <ComparaisonsGardees
          paires={gardees.map(({ id, note, comparaison: { avant, apres, niveau } }) => ({
            id,
            note,
            href: adresseDe(avant.id, apres.id),
            sorties: [nomDeSortie(avant, langue), nomDeSortie(apres, langue)],
            niveau: t.niveaux[niveau],
          }))}
        />
      </section>
    </PageLab>
  );
}
