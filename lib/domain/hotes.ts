/**
 * Nom d'hôte tel qu'on le compare : en minuscules, sans port ni point final (« RUNAX.CA.:443 » est runax.ca).
 * Une valeur qui n'a pas la forme d'un nom d'hôte donne null.
 */
export function normaliserHote(brut: string | null | undefined): string | null {
  const hote = (brut ?? '')
    .trim()
    .toLowerCase()
    .replace(/:\d{1,5}$/, '')
    .replace(/\.+$/, '');
  return /^[a-z0-9](?:[a-z0-9.-]*[a-z0-9])?$/.test(hote) ? hote : null;
}
