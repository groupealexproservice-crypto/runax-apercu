'use client';

import { useMemo, useState } from 'react';
import { Lien, useLangue, useT } from '@/components/i18n/Langue';
import { cibleDuLien } from '@/lib/i18n/pages';
import { sitePages, titreDeLaPage } from '@/lib/navigation';

function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Alex, assistant automatique de BENEX ATHLETIC. Il n'est jamais un coach ni un professionnel de santé.
 * Désactivé par défaut (ALEX_ENABLED=false) : sans activation, il ne fait qu'une recherche de pages,
 * sans intelligence artificielle et sans conseil.
 */
export function AlexPanel({ enabled }: { enabled: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [requete, setRequete] = useState('');
  const t = useT();
  const langue = useLangue();

  // La recherche lit les titres des deux langues : une page se trouve par son nom français ou anglais.
  const resultats = useMemo(() => {
    const mots = normaliser(requete).split(/\s+/).filter(Boolean);
    if (mots.length === 0) return [];
    return sitePages
      .filter((p) => {
        const texte = normaliser(`${p.title} ${p.titleEn} ${p.keywords ?? ''}`);
        return mots.every((m) => texte.includes(m));
      })
      .slice(0, 6);
  }, [requete]);

  return (
    <>
      <button
        type="button"
        className="alex-fab"
        aria-expanded={ouvert}
        aria-controls="alex-panel"
        onClick={() => setOuvert((o) => !o)}
      >
        <span className="alex-fab__dot" aria-hidden="true" />
        {t('alex.fab')}
        <small>{enabled ? t('alex.subtitle') : t('alex.soon')}</small>
      </button>

      {ouvert ? (
        <section id="alex-panel" className="alex-panel" aria-labelledby="alex-titre">
          <div className="alex-panel__h">
            <strong id="alex-titre">{t('alex.title')}</strong>
            <span>{t('alex.subtitle')}</span>
            <button
              type="button"
              className="alex-panel__x"
              aria-label={t('alex.close')}
              onClick={() => setOuvert(false)}
            >
              ×
            </button>
          </div>
          <p className="alex-panel__note">{t('alex.disclaimer')}</p>
          {enabled ? null : <p className="alex-panel__note">{t('alex.disabled')}</p>}
          <label className="field">
            <span>{t('alex.searchLabel')}</span>
            <input
              className="input"
              type="search"
              value={requete}
              onChange={(e) => setRequete(e.target.value)}
              placeholder={t('alex.searchPlaceholder')}
              autoComplete="off"
            />
          </label>
          {requete.trim() !== '' && resultats.length === 0 ? (
            <p className="alex-panel__note" role="status">
              {t('alex.noResult')}
            </p>
          ) : null}
          {resultats.length > 0 ? (
            <ul className="alex-results">
              {resultats.map((p) => (
                <li key={p.href}>
                  <Lien href={p.href} onClick={() => setOuvert(false)}>
                    {titreDeLaPage(p, langue)}
                    <small>{cibleDuLien(langue, p.href).href}</small>
                  </Lien>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
