/**
 * Préchargé dans un processus d'essai (NODE_OPTIONS=--import) : son horloge avance du nombre de millisecondes écrit dans le
 * fichier ESSAI_HORLOGE, relu sans cesse. Le temps passe ainsi pendant que le vrai serveur tourne, sans rien changer au produit.
 */
import { readFileSync } from 'node:fs';

const ecart = () => Number(readFileSync(process.env.ESSAI_HORLOGE ?? '', 'utf8'));
globalThis.Date = new Proxy(Date, {
  construct: (vraie, args, cible) => Reflect.construct(vraie, args.length > 0 ? args : [vraie.now() + ecart()], cible),
  get: (vraie, nom) => (nom === 'now' ? () => vraie.now() + ecart() : Reflect.get(vraie, nom)),
});
