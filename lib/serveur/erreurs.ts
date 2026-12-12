/** Erreur attendue (règle métier violée) : son message peut être montré à la personne. */
export class ErreurMetier extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ErreurMetier';
  }
}
