/** Conflit d'unicité détecté par le stockage (deux écritures simultanées). Les règles métier le traduisent. */
export class ErreurConflit extends Error {
  readonly contrainte: string;

  constructor(contrainte: string) {
    super(`Conflit d'unicité (${contrainte}).`);
    this.name = 'ErreurConflit';
    this.contrainte = contrainte;
  }
}
