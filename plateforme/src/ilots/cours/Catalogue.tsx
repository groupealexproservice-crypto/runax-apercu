import { useEffect, useId, useState } from 'preact/hooks';
import {
  criteresVides,
  disciplinesCours,
  dureeTotale,
  durees,
  ecrireCriteres,
  filtrer,
  leconsTerminees,
  libelles,
  lireCriteres,
  niveauxCours,
  themesCours,
  tris,
  type Criteres,
  type ProgressionCours,
} from '@/domain/cours';
import type { CoursCatalogue } from '@/lib/catalogue';
import { lireProgressionCours } from './stockage';

interface Props {
  cours: CoursCatalogue[];
  base: string;
}

const minutes = (m: number) =>
  m < 1 ? 'moins d’une minute' : `${new Intl.NumberFormat('fr-CA').format(Math.round(m))} min`;

export default function Catalogue({ cours, base }: Props) {
  const id = useId();
  const [k, setK] = useState<Criteres>(criteresVides);
  const [progression, setProgression] = useState<ProgressionCours | null>(null);

  useEffect(() => {
    setK(lireCriteres(location.search));
    setProgression(lireProgressionCours());
  }, []);

  const changer = (patch: Partial<Criteres>) => {
    const suivant = { ...k, ...patch };
    setK(suivant);
    history.replaceState(null, '', `${location.pathname}${ecrireCriteres(suivant)}`);
  };

  const resultats = filtrer(cours, k);
  const actifs =
    [k.discipline, k.theme, k.niveau, k.duree].filter(Boolean).length +
    (k.recherche.trim() ? 1 : 0);

  const choix = <T extends string>(
    cle: 'discipline' | 'theme' | 'niveau' | 'duree',
    etiquette: string,
    valeurs: readonly T[],
    noms: Record<T, string>,
    tous: string,
  ) => (
    <div class="champ">
      <label for={`${id}-${cle}`}>{etiquette}</label>
      <select
        id={`${id}-${cle}`}
        value={k[cle] ?? ''}
        onChange={(e) => changer({ [cle]: e.currentTarget.value || null } as Partial<Criteres>)}
      >
        <option value="">{tous}</option>
        {valeurs.map((v) => (
          <option key={v} value={v}>
            {noms[v]}
          </option>
        ))}
      </select>
    </div>
  );

  return (
    <div class="catalogue">
      <form
        class="filtres"
        role="search"
        aria-label="Filtrer les cours"
        onSubmit={(e) => e.preventDefault()}
      >
        <div class="champ filtres__recherche">
          <label for={`${id}-q`}>Rechercher</label>
          <input
            id={`${id}-q`}
            type="search"
            value={k.recherche}
            placeholder="Côte, rivière, cadence…"
            onInput={(e) => changer({ recherche: e.currentTarget.value })}
          />
        </div>
        {choix(
          'discipline',
          'Discipline',
          disciplinesCours.filter((d) => d !== 'toutes'),
          libelles.discipline,
          'Toutes',
        )}
        {choix('theme', 'Thème', themesCours, libelles.theme, 'Tous')}
        {choix(
          'niveau',
          'Niveau',
          niveauxCours.filter((n) => n !== 'tous'),
          libelles.niveau,
          'Tous',
        )}
        {choix('duree', 'Durée', durees, libelles.duree, 'Toutes')}
        <div class="champ">
          <label for={`${id}-tri`}>Trier</label>
          <select
            id={`${id}-tri`}
            value={k.tri}
            onChange={(e) => changer({ tri: e.currentTarget.value as Criteres['tri'] })}
          >
            {tris.map((t) => (
              <option key={t} value={t}>
                {libelles.tri[t]}
              </option>
            ))}
          </select>
        </div>
      </form>

      <div class="catalogue__barre">
        <p role="status" class="catalogue__compte">
          {resultats.length === 0
            ? 'Aucun cours ne correspond'
            : `${resultats.length} cours${
                actifs > 0 ? (resultats.length > 1 ? ' correspondent' : ' correspond') : ''
              }`}
        </p>
        {actifs > 0 && (
          <button
            type="button"
            class="bouton bouton--discret"
            onClick={() => changer({ ...criteresVides, tri: k.tri })}
          >
            Effacer les filtres
          </button>
        )}
      </div>

      {resultats.length === 0 ? (
        <p class="vide">
          Essayez un autre mot, ou retirez un filtre. Les cours « Toutes disciplines » et « Tous
          niveaux » apparaissent dans chaque sélection.
        </p>
      ) : (
        <ul class="cartes-cours" role="list">
          {resultats.map((c) => {
            const total = dureeTotale(c);
            const faites = progression ? leconsTerminees(c, progression.cours[c.slug]) : 0;
            return (
              <li key={c.slug} class="carte-cours">
                <div class="carte-cours__visuel" aria-hidden="true">
                  <span>{libelles.theme[c.theme]}</span>
                </div>
                <div class="carte-cours__corps">
                  <h2 class="carte-cours__titre">
                    <a href={`${base}/${c.slug}`}>{c.titre}</a>
                  </h2>
                  <p>{c.resume}</p>
                  <ul class="carte-cours__meta" role="list">
                    <li>{libelles.discipline[c.discipline]}</li>
                    <li>{libelles.niveau[c.niveau]}</li>
                    <li>
                      {c.lecons.length} {c.lecons.length > 1 ? 'leçons' : 'leçon'}, {minutes(total)}
                    </li>
                  </ul>
                  {c.aProduire && <p class="etiquette-a-produire">Vidéo BENEX ATHLETIC à produire</p>}
                  {faites > 0 && (
                    <p class="carte-cours__suivi">
                      {faites === c.lecons.length
                        ? 'Cours terminé'
                        : `${faites} sur ${c.lecons.length} leçons terminées`}
                    </p>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
