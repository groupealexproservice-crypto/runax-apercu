'use client';

import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { CLE_TEMOINS, lireChoixTemoins, nouveauChoix, type ValeurChoix } from '@/lib/domain/temoins';

const OUVRIR = 'runax:temoins-ouvrir';
const CHANGER = 'runax:temoins-changement';

type Choix = ValeurChoix;

/** Choix encore valable (même version du bandeau, moins de six mois) ; sinon le bandeau redemande. */
function lireChoix(): Choix | null {
  try {
    return lireChoixTemoins(window.localStorage.getItem(CLE_TEMOINS), new Date())?.choix ?? null;
  } catch {
    return null;
  }
}

/** Garde le choix avec sa date et la version du bandeau : c'est la preuve du choix, dans ce navigateur seulement. */
function enregistrer(choix: Choix): void {
  try {
    window.localStorage.setItem(CLE_TEMOINS, JSON.stringify(nouveauChoix(choix, new Date())));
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
 * le choix est mémorisé seulement pour ne pas redemander, et redemandé après six mois ou si le bandeau change
 * (lib/domain/temoins.ts).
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
        accord. Votre choix est gardé dans ce navigateur pendant six mois, puis redemandé.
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
