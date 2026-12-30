'use client';

import { useCallback, useRef } from 'react';

/**
 * Quand une lecture peut être redemandée avant d'avoir fini, seule la dernière demande compte. Appelée au début de chacune,
 * la fonction rend de quoi savoir, après chaque attente, si cette demande est encore la dernière.
 */
export function useDerniereDemande(): () => () => boolean {
  const derniere = useRef(0);
  return useCallback(() => {
    const demande = ++derniere.current;
    return () => demande === derniere.current;
  }, []);
}
