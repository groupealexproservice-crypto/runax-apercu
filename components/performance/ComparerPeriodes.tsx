import { BlocsCompares } from './BlocsCompares';
import { periodeEnClair } from './RapportLibelles';
import { Lien } from '@/components/i18n/Langue';
import { ChampChoix, ChampTexte } from '@/components/ui/Champs';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import { comparerBlocs, periodesParDefaut, validerPeriodes } from '@/lib/performance-lab/blocs';
import { SEMAINES_PERIODE_MAX } from '@/lib/performance-lab/rapports-bornes';
import type { SortieDuComparateur } from '@/lib/serveur/lab-comparer';

/** Deux périodes de même longueur. Sans choix, les quatre dernières semaines finies et les quatre d'avant. */
export function ComparerPeriodes({
  sorties,
  saisie,
  aujourdhui,
  langue,
}: {
  sorties: SortieDuComparateur[];
  saisie: { debutA: string; debutB: string; semaines: string };
  aujourdhui: string;
  langue: Locale;
}) {
  const { periodes: t, voir } = textesComparer[langue];
  const { champs, semaines } = textesRapports[langue].liste;
  const parDefaut = periodesParDefaut(aujourdhui);
  const v = {
    debutA: saisie.debutA || parDefaut.debutA,
    debutB: saisie.debutB || parDefaut.debutB,
    semaines: saisie.semaines || String(parDefaut.semaines),
  };
  const choix = validerPeriodes(v, aujourdhui, langue);
  const erreur = (nom: string) => (choix.ok ? undefined : choix.erreurs.find(({ champ }) => champ === nom)?.message);
  const blocs = choix.ok ? comparerBlocs(sorties, choix.valeur, aujourdhui) : null;
  return (
    <>
      <section className="pile" aria-labelledby="choix-titre">
        <h2 id="choix-titre">{t.titre}</h2>
        <p>{t.texte}</p>
        <form method="get" action="#resultat" className="form" noValidate>
          <input type="hidden" name="quoi" value="periodes" />
          {(['debutA', 'debutB'] as const).map((nom) => (
            <ChampTexte
              key={nom}
              id={`comparer-${nom}`}
              nom={nom}
              type="date"
              label={nom === 'debutA' ? t.premiere : t.seconde}
              erreur={erreur(nom)}
              defaut={v[nom]}
              requis
            />
          ))}
          <ChampChoix
            id="comparer-semaines"
            nom="semaines"
            label={champs.semaines}
            erreur={erreur('semaines')}
            defaut={v.semaines}
            options={Array.from({ length: SEMAINES_PERIODE_MAX }, (_, rang) => ({
              valeur: String(rang + 1),
              libelle: accorder(semaines, rang + 1, langue),
            }))}
          />
          <div className="btn-row">
            <button className="btn btn--primary" type="submit">
              {voir}
            </button>
          </div>
        </form>
      </section>
      {blocs && choix.ok ? (
        <section className="panel pile" id="resultat" aria-labelledby="resultat-titre">
          <h2 id="resultat-titre">{periodeEnClair(blocs.avant.debut, blocs.apres.fin, langue)}</h2>
          <BlocsCompares blocs={blocs} langue={langue} />
          <p>
            <Lien
              href={`/mon-espace/performance/rapports?debut=${blocs.apres.debut}&semaines=${choix.valeur.semaines}`}
            >
              {t.garder}
            </Lien>
          </p>
        </section>
      ) : null}
    </>
  );
}
