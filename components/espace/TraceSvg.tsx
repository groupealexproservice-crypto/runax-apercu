import { cheminSvg, lireTraceStockee, type TraceStockee } from '@/lib/domain/trace-stockee';

/** Tracé local. Aucune coordonnée géographique, aucun fond de carte. */
export function TraceSvg({ trace, titre }: { trace: TraceStockee | null; titre: string }) {
  const lu = trace ? lireTraceStockee(trace) : null;
  const chemin = lu ? cheminSvg(lu) : null;
  if (!chemin) return null;
  return (
    <svg className="trace-carte" viewBox="0 0 1000 600" role="img" aria-label={titre}>
      <path
        d={chemin}
        fill="none"
        stroke="currentColor"
        strokeWidth="18"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
