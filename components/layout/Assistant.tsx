'use client';

import { useMemo, useState } from 'react';
import { Lien, useLangue, useT } from '@/components/i18n/Langue';
import { cibleDuLien } from '@/lib/i18n/pages';
import { sitePages, titreDeLaPage } from '@/lib/navigation';

function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Assistant automatique du site. Il n'est jamais un coach ni un professionnel de santé, et ne porte aucun prénom.
 * Désactivé par défaut (RUNAX_ASSISTANT=false) : sans activation, il ne fait qu'une recherche de pages,
 * sans intelligence artificielle et sans conseil.
 */
export function Assistant({ actif }: { actif: boolean }) {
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
        className="assistant-fab"
        aria-label={actif ? `${t('assistant.fab')} ${t('assistant.subtitle')}` : t('assistant.fab')}
        aria-expanded={ouvert}
        aria-controls="assistant-panel"
        onClick={() => setOuvert((o) => !o)}
      >
        <span className="assistant-fab__dot" aria-hidden="true" />
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M4 5h16v11H11l-4.5 4v-4H4z" />
        </svg>
        <span className="assistant-fab__nom">
          {t('assistant.fab')}
          {actif ? <small>{t('assistant.subtitle')}</small> : null}
        </span>
      </button>

      {ouvert ? (
        <section id="assistant-panel" className="assistant-panel" aria-labelledby="assistant-titre">
          <div className="assistant-panel__h">
            <strong id="assistant-titre">{t('assistant.title')}</strong>
            <span>{t('assistant.subtitle')}</span>
            <button
              type="button"
              className="assistant-panel__x"
              aria-label={t('assistant.close')}
              onClick={() => setOuvert(false)}
            >
              ×
            </button>
          </div>
          <p className="assistant-panel__note">{t('assistant.disclaimer')}</p>
          {actif ? null : <p className="assistant-panel__note">{t('assistant.disabled')}</p>}
          <label className="field">
            <span>{t('assistant.searchLabel')}</span>
            <input
              className="input"
              type="search"
              value={requete}
              onChange={(e) => setRequete(e.target.value)}
              placeholder={t('assistant.searchPlaceholder')}
              autoComplete="off"
            />
          </label>
          {requete.trim() !== '' && resultats.length === 0 ? (
            <p className="assistant-panel__note" role="status">
              {t('assistant.noResult')}
            </p>
          ) : null}
          {resultats.length > 0 ? (
            <ul className="assistant-results">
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
