import type { ReactNode } from 'react';
import { BlocsCompares } from './BlocsCompares';
import { periodeEnClair } from './RapportLibelles';
import { ChampChoix, ChampTexte } from '@/components/ui/Champs';
import type { Resultat } from '@/lib/domain/validation';
import type { Locale } from '@/lib/i18n/locales';
import { accorder } from '@/lib/i18n/remplir';
import { textesComparer } from '@/lib/i18n/textes/lab-comparer';
import { textesRapports } from '@/lib/i18n/textes/lab-rapports';
import type { ChoixPeriodes, ComparaisonBlocs, SaisiePeriodes } from '@/lib/performance-lab/blocs';
import { SEMAINES_PERIODE_MAX } from '@/lib/performance-lab/rapports-bornes';

/**
 * Deux périodes de même longueur : le formulaire (choixDesPeriodes), puis la comparaison. Le formulaire recharge la page où
 * il est ; `caches` y garde ce qu'elle a besoin de retrouver.
 */
export function ComparerPeriodes({
  demande: { saisie, choix },
  blocs,
  caches = {},
  suite,
  langue,
}: {
  demande: { saisie: SaisiePeriodes; choix: Resultat<ChoixPeriodes> };
  /** Null tant que le choix n'est pas valide. */
  blocs: ComparaisonBlocs | null;
  caches?: Readonly<Record<string, string>>;
  /** Sous le tableau : ce qui peut se faire de cette comparaison. */
  suite?: ReactNode;
  langue: Locale;
}) {
  const { periodes: t, voir } = textesComparer[langue];
  const { champs, semaines } = textesRapports[langue].liste;
  const erreur = (nom: string) => (choix.ok ? undefined : choix.erreurs.find(({ champ }) => champ === nom)?.message);
  return (
    <>
      <section className="pile" aria-labelledby="choix-titre">
        <h2 id="choix-titre">{t.titre}</h2>
        <p>{t.texte}</p>
        <form method="get" action="#resultat" className="form" noValidate>
          {Object.entries(caches).map(([nom, valeur]) => (
            <input key={nom} type="hidden" name={nom} value={valeur} />
          ))}
          {(['debutA', 'debutB'] as const).map((nom) => (
            <ChampTexte
              key={nom}
              id={`comparer-${nom}`}
              nom={nom}
              type="date"
              label={nom === 'debutA' ? t.premiere : t.seconde}
              erreur={erreur(nom)}
              defaut={saisie[nom]}
              requis
            />
          ))}
          <ChampChoix
            id="comparer-semaines"
            nom="semaines"
            label={champs.semaines}
            erreur={erreur('semaines')}
            defaut={saisie.semaines}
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
      {blocs ? (
        <section className="panel pile" id="resultat" aria-labelledby="resultat-titre">
          <h2 id="resultat-titre">{periodeEnClair(blocs.avant.debut, blocs.apres.fin, langue)}</h2>
          <BlocsCompares blocs={blocs} langue={langue} />
          {suite}
        </section>
      ) : null}
    </>
  );
}
