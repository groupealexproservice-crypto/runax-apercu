// Stockage sur l'appareil (IndexedDB) : sortie en cours, file d'envoi, cache.

const NOM = 'runax', VERSION = 1;
let ouverture;

function ouvrir() {
  ouverture ||= new Promise((ok, ko) => {
    const r = indexedDB.open(NOM, VERSION);
    r.onupgradeneeded = () => {
      const db = r.result;
      for (const s of ['enCours', 'file', 'cache']) if (!db.objectStoreNames.contains(s)) db.createObjectStore(s);
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => ko(r.error);
  });
  return ouverture;
}

async function tx(magasin, mode, fn) {
  const db = await ouvrir();
  return new Promise((ok, ko) => {
    const t = db.transaction(magasin, mode);
    const s = t.objectStore(magasin);
    const res = fn(s);
    t.oncomplete = () => ok(res?.result);
    t.onerror = () => ko(t.error);
    t.onabort = () => ko(t.error);
  });
}

export const lire = (magasin, cle) => tx(magasin, 'readonly', (s) => s.get(cle));
export const ecrire = (magasin, cle, valeur) => tx(magasin, 'readwrite', (s) => s.put(valeur, cle));
export const effacer = (magasin, cle) => tx(magasin, 'readwrite', (s) => s.delete(cle));
export const tout = (magasin) => tx(magasin, 'readonly', (s) => s.getAll());
export const vider = (magasin) => tx(magasin, 'readwrite', (s) => s.clear());
