/** Point d'une trace. Toutes les valeurs sont facultatives : chaque format en fournit une partie. */
export interface PointTrace {
  lat?: number | undefined;
  lon?: number | undefined;
  /** Altitude en mètres. */
  ele?: number | undefined;
  /** Instant en millisecondes depuis l'époque Unix. */
  t?: number | undefined;
  /** Distance cumulée fournie par l'appareil, en mètres. */
  dist?: number | undefined;
}

export type FormatTrace = 'gpx' | 'tcx' | 'fit';

export class ErreurTrace extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurTrace';
  }
}
