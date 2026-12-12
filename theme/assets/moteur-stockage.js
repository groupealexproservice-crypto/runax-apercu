/**
 * Données locales du moteur (Loi 25).
 * Rien n'est envoyé : localStorage uniquement, après consentement explicite.
 * Les traces GPS complètes ne sont pas conservées, seulement un résumé sans coordonnées.
 */

const RACINE = "runax.moteur.v1";

function lireJson(storage, cle) {
  try {
    const brut = storage.getItem(cle);
    if (!brut) return null;
    return JSON.parse(brut);
  } catch {
    return null;
  }
}

export function creerStockage(storage) {
  if (!storage) throw new Error("Stockage manquant.");

  function cleConsentement() {
    return `${RACINE}.consentement`;
  }
  function cleIndex() {
    return `${RACINE}.cles`;
  }
  function index() {
    const liste = lireJson(storage, cleIndex());
    return Array.isArray(liste) ? liste : [];
  }
  function consentement() {
    const c = lireJson(storage, cleConsentement());
    return Boolean(c && c.accepte === true && c.version === 1);
  }

  return {
    consentement,
    lireConsentement() {
      return lireJson(storage, cleConsentement());
    },
    donnerConsentement(dateIso) {
      storage.setItem(
        cleConsentement(),
        JSON.stringify({ accepte: true, version: 1, le: dateIso || null }),
      );
    },
    retirerConsentement() {
      for (const cle of index()) storage.removeItem(cle);
      storage.removeItem(cleIndex());
      storage.removeItem(cleConsentement());
    },
    lire(nom) {
      return lireJson(storage, `${RACINE}.${nom}`);
    },
    ecrire(nom, valeur) {
      if (!consentement()) return { ok: false, erreur: "Consentement requis." };
      if (nom === "consentement" || nom === "cles") return { ok: false, erreur: "Clé réservée." };
      const cle = `${RACINE}.${nom}`;
      storage.setItem(cle, JSON.stringify(valeur));
      const cles = new Set(index());
      cles.add(cle);
      storage.setItem(cleIndex(), JSON.stringify([...cles]));
      return { ok: true };
    },
    effacerDonnees() {
      for (const cle of index()) storage.removeItem(cle);
      storage.removeItem(cleIndex());
    },
  };
}

/** Résumé chiffré d'un fichier, sans points ni coordonnées. */
export function resumeGps(resultat, nomFichier) {
  return {
    exemple: false,
    nomFichier: String(nomFichier || "fichier"),
    format: resultat.format,
    distanceMetres: resultat.distanceMetres,
    dureeSecondes: resultat.dureeSecondes,
    denivelePositifMetres: resultat.denivelePositifMetres,
    allureSecondesParKm: resultat.allureSecondesParKm,
  };
}
