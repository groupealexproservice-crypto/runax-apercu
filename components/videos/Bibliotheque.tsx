'use client';

import { useId, useMemo, useState } from 'react';
import { Badge } from '@/components/ui/Badge';
import {
  THEMES,
  filtrerVideos,
  trierVideos,
  type ItemVideo,
  type Theme,
  type TriVideo,
} from '@/lib/domain/videotheque';

const STATUT: Record<ItemVideo['statut'], { variante: 'confirm' | 'example' | 'solid'; texte: string }> = {
  'video-a-produire': { variante: 'confirm', texte: 'Vidéo RUNAX à produire' },
  exemple: { variante: 'example', texte: 'Exemple' },
  'video-runax': { variante: 'solid', texte: 'Vidéo RUNAX' },
};

const NIVEAU_NOM: Record<ItemVideo['niveau'], string> = {
  debutant: 'Débutant',
  intermediaire: 'Intermédiaire',
  avance: 'Avancé',
  tous: 'Tous niveaux',
};

const TRI: { valeur: TriVideo; nom: string }[] = [
  { valeur: 'titre', nom: 'Titre (A à Z)' },
  { valeur: 'duree-croissante', nom: 'Durée, la plus courte' },
  { valeur: 'duree-decroissante', nom: 'Durée, la plus longue' },
];

export function Bibliotheque({ items }: { items: ItemVideo[] }) {
  const idRecherche = useId();
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState<Theme | ''>('');
  const [niveau, setNiveau] = useState<ItemVideo['niveau'] | ''>('');
  const [tri, setTri] = useState<TriVideo>('titre');

  const resultats = useMemo(
    () =>
      trierVideos(
        filtrerVideos(items, {
          q: q || undefined,
          theme: theme || undefined,
          niveau: niveau || undefined,
        }),
        tri,
      ),
    [items, q, theme, niveau, tri],
  );

  return (
    <>
      <form
        className="video-filtres"
        onSubmit={(e) => e.preventDefault()}
        role="search"
        aria-label="Filtrer la vidéothèque"
      >
        <label className="field">
          <span>Rechercher</span>
          <input
            id={idRecherche}
            className="input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Ex. : cadence, fractionné"
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span>Thème</span>
          <select className="select" value={theme} onChange={(e) => setTheme(e.target.value as Theme | '')}>
            <option value="">Tous les thèmes</option>
            {(Object.keys(THEMES) as Theme[]).map((t) => (
              <option key={t} value={t}>
                {THEMES[t]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>Niveau</span>
          <select
            className="select"
            value={niveau}
            onChange={(e) => setNiveau(e.target.value as ItemVideo['niveau'] | '')}
          >
            <option value="">Tous les niveaux</option>
            <option value="debutant">Débutant</option>
            <option value="intermediaire">Intermédiaire</option>
            <option value="avance">Avancé</option>
          </select>
        </label>
        <label className="field">
          <span>Trier</span>
          <select className="select" value={tri} onChange={(e) => setTri(e.target.value as TriVideo)}>
            {TRI.map((t) => (
              <option key={t.valeur} value={t.valeur}>
                {t.nom}
              </option>
            ))}
          </select>
        </label>
      </form>

      <p className="outil__etiquette" role="status" aria-live="polite">
        {resultats.length} sur {items.length} contenu{items.length > 1 ? 's' : ''} prévu{items.length > 1 ? 's' : ''}.
        Aucune vidéo RUNAX n&apos;est publiée pour l&apos;instant : chaque contenu renvoie à sa fiche écrite.
      </p>

      {resultats.length === 0 ? (
        <p>Aucun contenu ne correspond à ces filtres. Essayez un autre mot, ou retirez un filtre.</p>
      ) : (
        <ul className="video-liste">
          {resultats.map((item) => {
            const statut = STATUT[item.statut];
            return (
              <li key={item.id}>
                <article className="video-carte">
                  <div className="video-espace">
                    <span>
                      <strong>{statut.texte}</strong>
                      <br />
                      Aucun média publié
                    </span>
                  </div>
                  <Badge variant={statut.variante}>{statut.texte}</Badge>
                  <h3>{item.titre}</h3>
                  <p>{item.resume}</p>
                  <p className="video-carte__meta">
                    Durée visée : {item.dureeMin} min · {THEMES[item.theme]} · {NIVEAU_NOM[item.niveau]}
                  </p>
                </article>
              </li>
            );
          })}
        </ul>
      )}
    </>
  );
}
