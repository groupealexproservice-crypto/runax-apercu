import { AsyncLocalStorage } from 'node:async_hooks';
import { cache } from 'react';

/**
 * Dans une même requête, la mise en page et la page lisent le stockage en parallèle. Une lecture
 * attend alors la précédente : un retrait pendant une lecture encore ouverte ne laisse pas l'autre
 * rendre la donnée d'avant. Hors requête, React rend une file neuve à chaque appel : rien n'attend.
 * Un appel imbriqué dans la lecture en cours passe sans reprendre la file.
 */
const fileDeLaRequete = cache(() => ({ suite: Promise.resolve() as Promise<unknown> }));
const dansLecture = new AsyncLocalStorage<boolean>();

export async function lireDansLaRequete<T>(travail: () => Promise<T>): Promise<T> {
  if (dansLecture.getStore()) return travail();
  const file = fileDeLaRequete();
  const precedente = file.suite;
  let liberer = () => {};
  file.suite = new Promise<void>((rendre) => {
    liberer = rendre;
  });
  await precedente;
  try {
    return await dansLecture.run(true, travail);
  } finally {
    liberer();
  }
}
