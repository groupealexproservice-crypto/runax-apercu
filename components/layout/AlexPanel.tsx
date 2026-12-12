'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';
import { sitePages } from '@/lib/navigation';

function normaliser(texte: string): string {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
}

/**
 * Alex, assistant automatique de RUNAX. Il n'est jamais un coach ni un professionnel de santé.
 * Désactivé par défaut (ALEX_ENABLED=false) : sans activation, il ne fait qu'une recherche de pages,
 * sans intelligence artificielle et sans conseil.
 */
export function AlexPanel({ enabled }: { enabled: boolean }) {
  const [ouvert, setOuvert] = useState(false);
  const [requete, setRequete] = useState('');

  const resultats = useMemo(() => {
    const mots = normaliser(requete).split(/\s+/).filter(Boolean);
    if (mots.length === 0) return [];
    return sitePages
      .filter((p) => {
        const texte = normaliser(`${p.title} ${p.keywords ?? ''}`);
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
        Alex
        <small>{enabled ? 'assistant automatique' : 'bientôt'}</small>
      </button>

      {ouvert ? (
        <section id="alex-panel" className="alex-panel" aria-labelledby="alex-titre">
          <div className="alex-panel__h">
            <strong id="alex-titre">Alex</strong>
            <span>assistant automatique</span>
            <button type="button" className="alex-panel__x" aria-label="Fermer Alex" onClick={() => setOuvert(false)}>
              ×
            </button>
          </div>
          <p className="alex-panel__note">
            Alex est un assistant automatique de RUNAX. Il ne remplace ni un coach ni un professionnel de la santé.
          </p>
          {enabled ? null : (
            <p className="alex-panel__note">
              Alex n&apos;est pas encore activé. Cette recherche trouve seulement une page du site, sans intelligence
              artificielle et sans conseil.
            </p>
          )}
          <label className="field">
            <span>Que cherchez-vous ?</span>
            <input
              className="input"
              type="search"
              value={requete}
              onChange={(e) => setRequete(e.target.value)}
              placeholder="Ex. : fractionné, steeple, mollets"
              autoComplete="off"
            />
          </label>
          {requete.trim() !== '' && resultats.length === 0 ? (
            <p className="alex-panel__note" role="status">
              Aucune page ne correspond. Essayez un autre mot, ou ouvrez le plan du site.
            </p>
          ) : null}
          {resultats.length > 0 ? (
            <ul className="alex-results">
              {resultats.map((p) => (
                <li key={p.href}>
                  <Link href={p.href} onClick={() => setOuvert(false)}>
                    {p.title}
                    <small>{p.href}</small>
                  </Link>
                </li>
              ))}
            </ul>
          ) : null}
        </section>
      ) : null}
    </>
  );
}
