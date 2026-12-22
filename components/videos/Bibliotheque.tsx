'use client';

import { useId, useMemo, useState } from 'react';
import { Lien, useLangue } from '@/components/i18n/Langue';
import { Badge } from '@/components/ui/Badge';
import { remplir } from '@/lib/i18n/remplir';
import { textesVideos } from '@/lib/i18n/textes/videos';
import {
  THEMES,
  filtrerVideos,
  nomTheme,
  trierVideos,
  type ItemVideo,
  type Theme,
  type TriVideo,
} from '@/lib/domain/videotheque';

const VARIANTE: Record<ItemVideo['statut'], 'confirm' | 'example' | 'solid'> = {
  'video-a-produire': 'confirm',
  exemple: 'example',
  'video-runax': 'solid',
};

const TRI: readonly Exclude<TriVideo, 'recent'>[] = ['titre', 'duree-croissante', 'duree-decroissante'];

const NIVEAUX: readonly Exclude<ItemVideo['niveau'], 'tous'>[] = ['debutant', 'intermediaire', 'avance'];

/**
 * Vidéothèque dans la langue de la page : les entrées arrivent déjà traduites (lib/contenu/videos.ts), les textes de
 * l'écran viennent de lib/i18n/textes/videos.ts. Chaque carte renvoie à sa fiche écrite, dans la langue de la page si
 * elle y est traduite, sinon en français, signalée.
 */
export function Bibliotheque({ items }: { items: ItemVideo[] }) {
  const langue = useLangue();
  const t = textesVideos[langue];
  const idRecherche = useId();
  const idCartes = useId();
  const [q, setQ] = useState('');
  const [theme, setTheme] = useState<Theme | ''>('');
  const [niveau, setNiveau] = useState<ItemVideo['niveau'] | ''>('');
  const [tri, setTri] = useState<TriVideo>('titre');

  const resultats = useMemo(
    () =>
      trierVideos(
        filtrerVideos(
          items,
          {
            q: q || undefined,
            theme: theme || undefined,
            niveau: niveau || undefined,
          },
          langue,
        ),
        tri,
        langue,
      ),
    [items, q, theme, niveau, tri, langue],
  );

  const compte = remplir(items.length > 1 ? t.compte.plusieurs : t.compte.un, {
    n: resultats.length,
    total: items.length,
  });

  return (
    <>
      <form className="video-filtres" onSubmit={(e) => e.preventDefault()} role="search" aria-label={t.filtres.zone}>
        <label className="field">
          <span>{t.filtres.rechercher}</span>
          <input
            id={idRecherche}
            className="input"
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={t.filtres.exemple}
            autoComplete="off"
          />
        </label>
        <label className="field">
          <span>{t.filtres.theme}</span>
          <select className="select" value={theme} onChange={(e) => setTheme(e.target.value as Theme | '')}>
            <option value="">{t.filtres.tousThemes}</option>
            {(Object.keys(THEMES) as Theme[]).map((th) => (
              <option key={th} value={th}>
                {nomTheme(th, langue)}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t.filtres.niveau}</span>
          <select
            className="select"
            value={niveau}
            onChange={(e) => setNiveau(e.target.value as ItemVideo['niveau'] | '')}
          >
            <option value="">{t.filtres.tousNiveaux}</option>
            {NIVEAUX.map((n) => (
              <option key={n} value={n}>
                {t.niveaux[n]}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          <span>{t.filtres.trier}</span>
          <select className="select" value={tri} onChange={(e) => setTri(e.target.value as TriVideo)}>
            {TRI.map((valeur) => (
              <option key={valeur} value={valeur}>
                {t.tri[valeur]}
              </option>
            ))}
          </select>
        </label>
      </form>

      <p className="outil__etiquette" role="status" aria-live="polite">
        {compte} {t.aucunePublication}
      </p>

      {resultats.length === 0 ? (
        <p>{t.aucunResultat}</p>
      ) : (
        <ul className="video-liste">
          {resultats.map((item) => {
            const statut = t.statuts[item.statut];
            const idTitre = `${idCartes}-${item.id}`;
            return (
              <li key={item.id}>
                <article className="video-carte">
                  <div className="video-espace">
                    <span>
                      <strong>{statut}</strong>
                      <br />
                      {t.aucunMedia}
                    </span>
                  </div>
                  <Badge variant={VARIANTE[item.statut]}>{statut}</Badge>
                  <h2 id={idTitre}>{item.titre}</h2>
                  <p>{item.resume}</p>
                  <p className="video-carte__meta">
                    {remplir(t.meta, {
                      duree: item.dureeMin,
                      theme: nomTheme(item.theme, langue),
                      niveau: t.niveaux[item.niveau],
                    })}
                  </p>
                  <p>
                    <Lien href={item.fiche} aria-describedby={idTitre}>
                      {t.fiche}
                    </Lien>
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
