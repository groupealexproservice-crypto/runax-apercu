import { useEffect, useState } from 'preact/hooks';

/**
 * Renvoie l'instant courant (performance.now) à chaque image tant que `actif` est vrai.
 * Le rendu suit l'écran ; le temps, lui, vient toujours des horodatages.
 */
export function useHorloge(actif: boolean): number {
  const [maintenant, setMaintenant] = useState(() => performance.now());
  useEffect(() => {
    if (!actif) return;
    let id = 0;
    const boucle = () => {
      setMaintenant(performance.now());
      id = requestAnimationFrame(boucle);
    };
    id = requestAnimationFrame(boucle);
    // Au retour au premier plan, on rafraîchit tout de suite.
    const surVisibilite = () => setMaintenant(performance.now());
    document.addEventListener('visibilitychange', surVisibilite);
    return () => {
      cancelAnimationFrame(id);
      document.removeEventListener('visibilitychange', surVisibilite);
    };
  }, [actif]);
  return maintenant;
}
