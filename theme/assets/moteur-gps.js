function q(root, sel) {
  return root.querySelector(sel);
}
function texte(node, valeur) {
  if (node) node.textContent = valeur == null ? "" : String(valeur);
}

const LIMITE = 12 * 1024 * 1024;

export function monterGps(root, deps) {
  if (!root || root.dataset.moteurMonte === "1") return;
  root.dataset.moteurMonte = "1";
  const direct = q(root, "[data-direct]");
  const fichier = q(root, "[data-fichier]");
  const garder = q(root, "[data-garder]");
  const trace = q(root, "[data-trace]");
  const depart = q(root, "[data-depart]");
  const arrivee = q(root, "[data-arrivee]");

  function barres(secondes, prefixe) {
    const zone = q(root, "[data-barres]");
    zone.replaceChildren();
    if (!secondes?.length) return;
    const max = Math.max(...secondes);
    const min = Math.min(...secondes);
    const ecart = Math.max(1, max - min);
    secondes.forEach((s, i) => {
      const ligne = document.createElement("div");
      const nom = document.createElement("span");
      const piste = document.createElement("span");
      const iBarre = document.createElement("i");
      const valeur = document.createElement("b");
      nom.textContent = `${prefixe} ${i + 1}`;
      iBarre.style.width = `${30 + 70 * ((max - s) / ecart)}%`;
      valeur.textContent = deps.formaterDuree(s);
      piste.append(iBarre);
      ligne.append(nom, piste, valeur);
      zone.append(ligne);
    });
  }

  function afficherExemple() {
    const ex = deps.GPS_EXEMPLE;
    q(root, "[data-badge]").hidden = false;
    texte(q(root, "[data-titre]"), ex.titre);
    texte(q(root, "[data-distance]"), "7,42");
    texte(q(root, "[data-temps]"), deps.formaterDuree(ex.dureeSecondes));
    texte(q(root, "[data-allure]"), ex.allureLibelle);
    texte(q(root, "[data-denivele]"), `${ex.denivelePositifMetres} m`);
    texte(direct, "Écran d'exemple. Aucune sortie réelle n'est affichée.");
    barres(ex.passagesSecondes, "km");
    if (trace) trace.setAttribute("d", "M40 170 C70 130 60 90 110 80 S 170 40 200 70 S 250 140 280 36");
  }

  function afficherFichier(resultat, nom) {
    q(root, "[data-badge]").hidden = true;
    texte(q(root, "[data-titre]"), nom);
    texte(
      q(root, "[data-distance]"),
      resultat.distanceMetres == null ? "—" : deps.formaterNombre(resultat.distanceMetres / 1000, 2),
    );
    texte(q(root, "[data-temps]"), resultat.dureeSecondes == null ? "—" : deps.formaterDuree(resultat.dureeSecondes));
    texte(
      q(root, "[data-allure]"),
      resultat.allureSecondesParKm == null ? "—" : deps.formaterDuree(resultat.allureSecondesParKm),
    );
    texte(
      q(root, "[data-denivele]"),
      resultat.denivelePositifMetres == null ? "—" : `${resultat.denivelePositifMetres} m`,
    );
    if (resultat.trace && trace) {
      trace.setAttribute("d", resultat.trace.d);
      if (depart && resultat.trace.depart) {
        depart.setAttribute("visibility", "visible");
        depart.setAttribute("cx", resultat.trace.depart[0]);
        depart.setAttribute("cy", resultat.trace.depart[1]);
      }
      if (arrivee && resultat.trace.arrivee) {
        arrivee.setAttribute("visibility", "visible");
        arrivee.setAttribute("cx", resultat.trace.arrivee[0]);
        arrivee.setAttribute("cy", resultat.trace.arrivee[1]);
      }
    } else if (trace) {
      trace.setAttribute("d", "");
      if (depart) depart.setAttribute("visibility", "hidden");
      if (arrivee) arrivee.setAttribute("visibility", "hidden");
    }
    barres(
      (resultat.passages || []).map((p) => p.secondes),
      "km",
    );
    const distance = resultat.distanceMetres == null ? "distance inconnue" : `${deps.formaterNombre(resultat.distanceMetres / 1000, 2)} kilomètres`;
    const sansTrace = resultat.trace ? "" : " Ce fichier n'a pas de tracé.";
    texte(direct, `Fichier ${nom} lu sur cet appareil. ${distance}.${sansTrace} Rien n'a été envoyé.`);
  }

  fichier.addEventListener("change", async () => {
    const choisi = fichier.files && fichier.files[0];
    if (!choisi) return;
    if (choisi.size > LIMITE) {
      texte(direct, "Fichier trop lourd pour ce navigateur (maximum 12 Mo).");
      return;
    }
    try {
      const tampon = new Uint8Array(await choisi.arrayBuffer());
      const texteFichier = new TextDecoder().decode(tampon);
      const resultat = deps.analyserFichier(choisi.name, tampon, texteFichier);
      if (!resultat.ok) {
        texte(direct, resultat.erreur);
        return;
      }
      afficherFichier(resultat, choisi.name);
      if (garder?.checked) {
        const caseConsentement = q(root, "[data-consentement]");
        if (!caseConsentement?.checked) {
          texte(direct, `${direct.textContent} Cochez le consentement pour conserver le résumé.`);
          return;
        }
        deps.stockage.donnerConsentement(new Date().toISOString());
        const ecrit = deps.stockage.ecrire("gpsResume", deps.resumeGps(resultat, choisi.name));
        if (!ecrit.ok) texte(direct, ecrit.erreur);
      }
    } catch {
      texte(direct, "Lecture impossible dans ce navigateur.");
    }
  });

  afficherExemple();
}
