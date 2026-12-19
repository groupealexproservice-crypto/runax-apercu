import 'server-only';

import { preparerTrace, type PointBrut, type TraceStockee } from '@/lib/domain/trace-stockee';

/** Seul point d'écriture : le rognage a lieu ici, avant toute persistance. Les points bruts ne sont pas renvoyés. */
export function tracePourStockage(points: readonly PointBrut[]): TraceStockee | null {
  const copie = points.map((point) => ({ lat: point.lat, lon: point.lon }));
  const trace = preparerTrace(copie);
  copie.length = 0;
  return trace;
}
