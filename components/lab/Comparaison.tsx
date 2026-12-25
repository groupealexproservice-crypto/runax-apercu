import { GrapheLab } from './GrapheLab';
import { allureSeule, insecable, lignesDesSorties, type LigneComparee } from './libelles';
import { Lien } from '@/components/i18n/Langue';
import { texteRiche } from '@/components/i18n/riche';
import type { ComparaisonSorties } from '@/lib/domain/comparateur';
import { axeRond } from '@/lib/domain/graphe';
import { formaterAllure } from '@/lib/domain/temps';
import { formaterDateLongue } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { remplir } from '@/lib/i18n/remplir';
import { textesLab } from '@/lib/i18n/textes/lab';
import type { SortieDuLab } from '@/lib/serveur/lab';

/** Deux colonnes et leur écart ; une case sans écart reste vide, et le dit à un lecteur d'écran. */
export function TableauCompare({
  id,
  legende,
  entete,
  colonnes,
  ecart,
  lignes,
}: {
  id: string;
  legende: string;
  entete: string;
  colonnes: readonly [string, string];
  ecart: string;
  lignes: readonly LigneComparee[];
}) {
  return (
    <div className="table-wrap" tabIndex={0} role="region" aria-labelledby={id}>
      <table className="table table--compare">
        <caption id={id}>{legende}</caption>
        <thead>
          <tr>
            <th scope="col">{entete}</th>
            <th scope="col">{colonnes[0]}</th>
            <th scope="col">{colonnes[1]}</th>
            <th scope="col">{ecart}</th>
          </tr>
        </thead>
        <tbody>
          {lignes.map((ligne) => (
            <tr key={ligne.cle}>
              <th scope="row">{ligne.nom}</th>
              <td>{ligne.avant}</td>
              <td>{ligne.apres}</td>
              <td>{ligne.ecart}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Kilometres({ comparaison, langue }: { comparaison: ComparaisonSorties<SortieDuLab>; langue: Locale }) {
  const t = textesLab[langue].comparer;
  const sorties = [comparaison.avant, comparaison.apres].filter(({ passages }) => (passages?.secondes.length ?? 0) > 1);
  if (sorties.length === 0) return null;
  const secondes = sorties.flatMap(({ passages }) => passages?.secondes ?? []);
  const longueur = Math.max(...sorties.map(({ passages }) => passages?.secondes.length ?? 0));
  const pas = longueur > 24 ? 10 : longueur > 12 ? 5 : longueur > 6 ? 2 : 1;
  return (
    <GrapheLab
      titre={t.graphe}
      unite="min/km"
      inverse
      axeX={{
        min: 0.5,
        max: longueur + 0.5,
        reperes: Array.from({ length: longueur }, (_, rang) => rang + 1)
          .filter((km) => km === 1 || km % pas === 0)
          .map((km) => ({ valeur: km, texte: String(km) })),
      }}
      axeY={axeRond(secondes, allureSeule, { temps: true })}
      series={sorties.map((sortie) => ({
        nom: `${formaterDateLongue(sortie.date, langue)}, ${sortie.titre}`,
        points: (sortie.passages?.secondes ?? []).map((valeur, rang) => ({
          x: rang + 1,
          y: valeur,
          nature: 'mesuree' as const,
          groupe: sortie.id,
          texte: remplir(t.point, { km: rang + 1, allure: insecable(formaterAllure(valeur)) }),
        })),
      }))}
    />
  );
}

/** Deux sorties côte à côte : si elles se comparent, pourquoi, ce que l'écart permet de dire, puis chaque chiffre. */
export function Comparaison({
  comparaison,
  langue,
  accord,
}: {
  comparaison: ComparaisonSorties<SortieDuLab>;
  langue: Locale;
  /** Sans accord, la fréquence cardiaque n'est pas lue : la page le dit plutôt que de la croire absente. */
  accord: boolean;
}) {
  const t = textesLab[langue].comparer;
  const { avant, apres, niveau, refus, reserves, constat } = comparaison;
  const lignes = lignesDesSorties(comparaison, langue);
  const colonne = (sortie: SortieDuLab) => formaterDateLongue(sortie.date, langue);
  return (
    <>
      <div className={niveau === 'non-comparables' ? 'verdict verdict--non' : 'verdict'}>
        <p className="verdict__niveau">{t.niveaux[niveau]}</p>
        {refus.length + reserves.length > 0 ? (
          <ul>
            {refus.map((raison) => (
              <li key={raison}>{t.refus[raison]}</li>
            ))}
            {reserves.map((reserve) => (
              <li key={reserve}>{t.reserves[reserve]}</li>
            ))}
          </ul>
        ) : null}
        {constat ? (
          <p>
            <strong>{t.constats[constat]}</strong> {t.prudence}
          </p>
        ) : null}
      </div>
      <TableauCompare
        id="comparaison-legende"
        legende={t.legende}
        entete={t.ligne}
        colonnes={[colonne(avant), avant.date === apres.date ? `${colonne(apres)} (2)` : colonne(apres)]}
        ecart={t.ecart}
        lignes={lignes}
      />
      {lignes.some(({ cle }) => cle === 'metres') ? <p className="small">{t.aideMetres}</p> : null}
      {lignes.some(({ cle }) => cle === 'moitie') ? <p className="small">{t.aideMoitie}</p> : null}
      {accord ? null : (
        <p className="small">
          {texteRiche(t.sansAccord, { lien: (contenu) => <Lien href="/mon-espace/lab/mesures">{contenu}</Lien> })}
        </p>
      )}
      <Kilometres comparaison={comparaison} langue={langue} />
      <ul className="liens-lab">
        {[avant, apres].map((sortie) => (
          <li key={sortie.id}>
            <Lien href={`/mon-espace/sorties/${sortie.id}`}>{`${colonne(sortie)}, ${sortie.titre}`}</Lien>
          </li>
        ))}
      </ul>
    </>
  );
}
