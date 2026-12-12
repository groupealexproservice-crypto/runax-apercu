'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';

const CLE = 'runax-temoins';
const OUVRIR = 'runax:temoins-ouvrir';
const CHANGER = 'runax:temoins-changement';

type Choix = 'accepte' | 'refuse';

function lireChoix(): Choix | null {
  try {
    const v = window.localStorage.getItem(CLE);
    return v === 'accepte' || v === 'refuse' ? v : null;
  } catch {
    return null;
  }
}

function enregistrer(choix: Choix): void {
  try {
    window.localStorage.setItem(CLE, choix);
  } catch {
    // Stockage indisponible (navigation privée, données bloquées) : le choix vaut pour cette page seulement.
  }
  window.dispatchEvent(new Event(CHANGER));
}

function abonner(rappel: () => void): () => void {
  window.addEventListener('storage', rappel);
  window.addEventListener(CHANGER, rappel);
  return () => {
    window.removeEventListener('storage', rappel);
    window.removeEventListener(CHANGER, rappel);
  };
}

/** Au rendu serveur et pendant l'hydratation, le bandeau reste masqué ; il n'apparaît que si aucun choix n'existe. */
const choixServeur = (): Choix => 'accepte';

/** Bouton du pied de page : rouvre le bandeau pour modifier son choix à tout moment. */
export function CookieSettingsButton() {
  return (
    <button type="button" className="ftr__cookie-btn" onClick={() => window.dispatchEvent(new Event(OUVRIR))}>
      Gérer les témoins
    </button>
  );
}

/**
 * Bandeau de témoins. Refuser est aussi simple qu'accepter. Aucun témoin non essentiel n'est installé :
 * le choix est mémorisé seulement pour ne pas redemander.
 */
export function CookieBanner() {
  const choixMemorise = useSyncExternalStore(abonner, lireChoix, choixServeur);
  const [choixSession, setChoixSession] = useState<Choix | null>(null);
  const [rouvert, setRouvert] = useState(false);
  const [detail, setDetail] = useState(false);

  useEffect(() => {
    const ouvrir = () => {
      setDetail(false);
      setRouvert(true);
    };
    window.addEventListener(OUVRIR, ouvrir);
    return () => window.removeEventListener(OUVRIR, ouvrir);
  }, []);

  const choix = choixMemorise ?? choixSession;
  if (choix !== null && !rouvert) return null;

  const choisir = (valeur: Choix) => {
    enregistrer(valeur);
    setChoixSession(valeur);
    setRouvert(false);
  };

  return (
    <section className="cookie" aria-labelledby="cookie-titre">
      <h2 id="cookie-titre">Témoins (cookies)</h2>
      <p>
        RUNAX utilise seulement les témoins nécessaires au fonctionnement du site. Aucun outil de mesure d&apos;audience
        ni de publicité n&apos;est installé. Si un tel outil est ajouté plus tard, il ne se chargera qu&apos;avec votre
        accord.
      </p>

      {detail ? (
        <div className="cookie__cats">
          <div className="cookie__cat">
            <strong>Nécessaires</strong>
            <p>Protection des formulaires et mémorisation de ce choix. Toujours actifs.</p>
          </div>
          <div className="cookie__cat">
            <strong>Mesure d&apos;audience</strong>
            <p>Aucun outil actif aujourd&apos;hui.</p>
          </div>
        </div>
      ) : null}

      <div className="cookie__actions">
        <button type="button" className="btn btn--primary btn--sm" onClick={() => choisir('accepte')}>
          Tout accepter
        </button>
        <button type="button" className="btn btn--ghost btn--sm" onClick={() => choisir('refuse')}>
          Tout refuser
        </button>
      </div>
      <p style={{ marginTop: 12 }}>
        <button type="button" className="link-inline" aria-expanded={detail} onClick={() => setDetail((d) => !d)}>
          {detail ? 'Masquer les détails' : 'Personnaliser'}
        </button>
        {' · '}
        <Link href="/legal/confidentialite">Politique de confidentialité</Link>
      </p>
    </section>
  );
}
