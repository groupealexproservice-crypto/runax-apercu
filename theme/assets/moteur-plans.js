/**
 * Générateur de calendrier à partir des modèles content/.
 * Le résultat est un modèle d'exemple, à valider par un entraîneur.
 */

export const MENTION_PLAN = "Exemple — plan à valider par un entraîneur";

export const AVERTISSEMENT_PLAN =
  "Information générale. En cas de douleur ou de blessure, consultez un professionnel de la santé. Ce calendrier est un modèle, sans promesse de résultat.";

export const JOURS = ["", "Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"];

export const JOURS_LONGS = ["", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi", "dimanche"];

const MOIS = [
  "janvier",
  "février",
  "mars",
  "avril",
  "mai",
  "juin",
  "juillet",
  "août",
  "septembre",
  "octobre",
  "novembre",
  "décembre",
];

const NIVEAUX = {
  debutant: { libelle: "Débutant", facteur: 0.85, plafond: 4 },
  intermediaire: { libelle: "Intermédiaire", facteur: 1, plafond: 5 },
  avance: { libelle: "Avancé", facteur: 1.15, plafond: 6 },
};

const FAMILLES = {
  reprise: "Base",
  developpement: "Construction",
  charge: "Charge",
  assimilation: "Allègement",
};

export const EXEMPLE_REPONSES = {
  discipline: "route",
  niveau: "intermediaire",
  objectif: "10k",
  jours: [2, 3, 4, 6, 7],
  jourLong: 6,
  dateDebut: "2027-01-04",
  semaines: 4,
};

export function parseDateIso(iso) {
  if (typeof iso !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null;
  return date;
}

export function versIso(date) {
  const y = date.getUTCFullYear();
  const m = String(date.getUTCMonth() + 1).padStart(2, "0");
  const d = String(date.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function ajouterJours(date, n) {
  const copie = new Date(date.getTime());
  copie.setUTCDate(copie.getUTCDate() + n);
  return copie;
}

export function jourIso(date) {
  const js = date.getUTCDay();
  return js === 0 ? 7 : js;
}

export function dateLocaleISO(date = new Date()) {
  const mois = String(date.getMonth() + 1).padStart(2, "0");
  const jour = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${mois}-${jour}`;
}

export function formaterDate(iso) {
  const date = parseDateIso(iso);
  if (!date) return iso;
  return `${date.getUTCDate()} ${MOIS[date.getUTCMonth()]} ${date.getUTCFullYear()}`;
}

export function statutSemaine(semaine, aujourdhui) {
  if (!aujourdhui) return "À venir";
  if (aujourdhui < semaine.debut) return "À venir";
  if (aujourdhui > semaine.fin) return "Terminée";
  return "En cours";
}

function normaliserJours(jours) {
  return [...new Set((jours || []).map(Number))]
    .filter((j) => Number.isInteger(j) && j >= 1 && j <= 7)
    .sort((a, b) => a - b);
}

function adjacent(a, b) {
  const ecart = Math.abs(a - b);
  return ecart === 1 || ecart === 6;
}

function refsPour(cycle, nb, bibliotheque) {
  if (cycle.seances?.[String(nb)]) return cycle.seances[String(nb)];
  if (nb !== 2 || !cycle.seances?.["3"]) return null;
  const trois = cycle.seances["3"];
  const longue = trois.find((ref) => ref[0] === "longue");
  const cle = trois.find((ref) => bibliotheque[ref[0]]?.cle);
  const choisis = [];
  if (cle) choisis.push(cle);
  if (longue && longue !== cle) choisis.push(longue);
  for (const ref of trois) {
    if (choisis.length >= 2) break;
    if (!choisis.includes(ref)) choisis.push(ref);
  }
  return choisis.slice(0, 2);
}

export function blocsDe(seance) {
  if (!seance || seance.repos || !(seance.minutes > 0)) return [];
  const consigne = "Modèle d'exemple. Découpage horaire, pas une consigne physiologique.";
  if (!seance.cle) {
    return [{ role: "continu", libelle: "Continu", minutes: seance.minutes, consigne }];
  }
  const total = seance.minutes;
  let echauffement = Math.max(5, Math.round(total * 0.25));
  let retour = Math.max(5, Math.round(total * 0.15));
  if (echauffement + retour >= total) {
    echauffement = Math.max(1, Math.floor(total / 5));
    retour = Math.max(1, Math.floor(total / 5));
  }
  const milieu = total - echauffement - retour;
  const effort = Math.max(1, Math.round(milieu * 0.6));
  const recuperation = milieu - effort;
  const blocs = [
    { role: "echauffement", libelle: "Échauffement", minutes: echauffement },
    { role: "effort", libelle: "Effort", minutes: effort },
    { role: "recuperation", libelle: "Récupération", minutes: recuperation },
    { role: "retour", libelle: "Retour au calme", minutes: retour },
  ]
    .filter((bloc) => bloc.minutes > 0)
    .map((bloc) => ({ ...bloc, consigne }));
  const somme = blocs.reduce((totalBloc, bloc) => totalBloc + bloc.minutes, 0);
  blocs[blocs.length - 1].minutes += total - somme;
  return blocs;
}

export function etapesMinuteur(blocs) {
  return (blocs || [])
    .filter((bloc) => bloc.minutes > 0)
    .map((bloc) => ({
      libelle: bloc.libelle,
      role: bloc.role,
      secondes: bloc.minutes * 60,
      consigne: bloc.consigne,
    }));
}

function placerSeances(seances, joursSeance, jourLong) {
  const slots = new Map();
  const reste = [...seances];
  const indexLongue = reste.findIndex((seance) => seance.id === "longue");
  const implicite = indexLongue >= 0 ? joursSeance[Math.min(indexLongue, joursSeance.length - 1)] : null;
  const cible = joursSeance.includes(jourLong) ? jourLong : implicite;
  if (cible != null && indexLongue >= 0) {
    slots.set(cible, reste.splice(indexLongue, 1)[0]);
  }
  const libres = joursSeance.filter((jour) => !slots.has(jour));
  libres.forEach((jour, index) => {
    if (reste[index]) slots.set(jour, reste[index]);
  });
  const jourSortieLongue = [...slots.entries()].find(([, seance]) => seance.id === "longue")?.[0];
  let serrees = false;
  if (jourSortieLongue != null) {
    for (const [jour, seance] of [...slots.entries()]) {
      if (!seance.cle || !adjacent(jour, jourSortieLongue)) continue;
      const candidat = [...slots.entries()].find(
        ([autreJour, autre]) =>
          !autre.cle && autre.id !== "longue" && !adjacent(autreJour, jourSortieLongue),
      );
      if (candidat) {
        slots.set(jour, candidat[1]);
        slots.set(candidat[0], seance);
      } else {
        serrees = true;
      }
    }
  }
  return { slots, serrees };
}

export function genererPlan(modeles, reponses) {
  const erreurs = [];
  const discipline = reponses?.discipline;
  const modele = modeles?.[discipline];
  if (!modele) erreurs.push("Discipline inconnue.");
  const niveau = NIVEAUX[reponses?.niveau];
  if (!niveau) erreurs.push("Niveau inconnu.");
  const objectif = modele?.objectifs?.find((o) => o.id === reponses?.objectif);
  if (modele && !objectif) erreurs.push("Objectif inconnu pour cette discipline.");
  const jours = normaliserJours(reponses?.jours);
  if (jours.length < 2) erreurs.push("Choisissez au moins deux jours.");
  const semaines = Number(reponses?.semaines);
  if (!Number.isInteger(semaines) || semaines < 1 || semaines > 16) {
    erreurs.push("Choisissez entre 1 et 16 semaines.");
  }
  const debut = parseDateIso(reponses?.dateDebut);
  if (!debut) erreurs.push("Date de début invalide.");
  if (erreurs.length || !modele || !niveau || !objectif) return { ok: false, erreurs };

  const nbSeances = Math.min(niveau.plafond, Math.max(2, Math.min(6, jours.length)));
  const jourLongDemande = Number(reponses?.jourLong);
  const retenu = new Set(jours.slice(0, nbSeances));
  if (jours.includes(jourLongDemande)) retenu.add(jourLongDemande);
  while (retenu.size > nbSeances) {
    const plusTot = [...retenu].sort((a, b) => a - b).find((jour) => jour !== jourLongDemande);
    if (plusTot == null) break;
    retenu.delete(plusTot);
  }
  const joursSeance = [...retenu].sort((a, b) => a - b);
  const joursLibres = jours.filter((jour) => !retenu.has(jour));
  if (!modele.cycles?.length) return { ok: false, erreurs: ["Modèle de cycle manquant."] };

  const semainesDetail = [];
  for (let w = 0; w < semaines; w += 1) {
    const cycle = modele.cycles[w % modele.cycles.length];
    const mesocycle = Math.floor(w / modele.cycles.length);
    const progression = 1 + 0.05 * mesocycle;
    const refs = refsPour(cycle, nbSeances, modele.bibliotheque);
    if (!refs) return { ok: false, erreurs: [`Modèle sans schéma pour ${nbSeances} jours.`] };
    const seances = refs.map((ref) => {
      const [id, minutesBase] = ref;
      const meta = modele.bibliotheque?.[id];
      if (!meta) return { ok: false, erreurs: [`Séance inconnue : ${id}`] };
      const minutes = Math.max(10, Math.round(minutesBase * niveau.facteur * progression));
      const seance = {
        id,
        titre: meta.titre,
        detail: String(meta.detail || "").replaceAll("{minutes}", String(minutes)),
        minutes,
        cle: Boolean(meta.cle),
        repos: false,
      };
      seance.blocs = blocsDe(seance);
      return seance;
    });
    if (seances.some((seance) => seance.ok === false)) return seances.find((seance) => seance.ok === false);
    const placement = placerSeances(seances, joursSeance, jourLongDemande);
    const joursSemaine = [];
    for (let d = 0; d < 7; d += 1) {
      const date = ajouterJours(debut, w * 7 + d);
      const isoJour = jourIso(date);
      const dateIso = versIso(date);
      const base = { date: dateIso, jour: JOURS[isoJour], iso: isoJour };
      if (placement.slots.has(isoJour)) {
        joursSemaine.push({ ...base, ...placement.slots.get(isoJour) });
      } else if (joursLibres.includes(isoJour)) {
        joursSemaine.push({
          ...base,
          id: "libre",
          titre: "Libre",
          detail: "Jour coché, sans séance dans ce modèle.",
          minutes: 0,
          cle: false,
          repos: true,
        });
      } else {
        joursSemaine.push({
          ...base,
          id: "repos",
          titre: "Repos",
          detail: "",
          minutes: 0,
          cle: false,
          repos: true,
        });
      }
    }
    semainesDetail.push({
      index: w + 1,
      cycle: cycle.libelle,
      phase: FAMILLES[cycle.id] || cycle.libelle,
      allegee: Boolean(cycle.allegee),
      serrees: placement.serrees,
      debut: joursSemaine[0].date,
      fin: joursSemaine[6].date,
      jours: joursSemaine,
    });
  }

  return {
    ok: true,
    version: 2,
    mention: MENTION_PLAN,
    avertissement: AVERTISSEMENT_PLAN,
    discipline,
    disciplineLibelle: modele.libelle,
    niveau: reponses.niveau,
    niveauLibelle: niveau.libelle,
    objectif: objectif.id,
    objectifLibelle: objectif.libelle,
    semaines,
    dateDebut: versIso(debut),
    dateFin: versIso(ajouterJours(debut, semaines * 7 - 1)),
    jours,
    joursLibres,
    jourLong: joursSeance.includes(jourLongDemande) ? jourLongDemande : null,
    plafond: niveau.plafond,
    faites: {},
    manquees: {},
    semainesDetail,
  };
}

export function definirStatut(plan, dateIso, statut) {
  if (!plan?.ok) return plan;
  const faites = { ...(plan.faites || {}) };
  const manquees = { ...(plan.manquees || {}) };
  delete faites[dateIso];
  delete manquees[dateIso];
  if (statut === "faite") faites[dateIso] = true;
  if (statut === "manquee") manquees[dateIso] = true;
  return { ...plan, faites, manquees };
}

export function marquerSeance(plan, dateIso, faite) {
  return definirStatut(plan, dateIso, faite ? "faite" : null);
}

function tousLesJours(plan) {
  return plan.semainesDetail.flatMap((semaine) => semaine.jours);
}

export function proposerReport(plan, dateIso) {
  if (!plan?.ok || !plan.manquees?.[dateIso]) return null;
  const jours = tousLesJours(plan);
  const index = jours.findIndex((jour) => jour.date === dateIso);
  const source = jours[index];
  if (!source || source.repos || !source.cle) return null;
  const cible = jours.slice(index + 1, index + 15).find((jour) => jour.repos && jour.id !== "report");
  if (!cible) return null;
  return { depuis: dateIso, vers: cible.date, titre: source.titre };
}

export function appliquerReport(plan, dateIso) {
  const proposition = proposerReport(plan, dateIso);
  if (!proposition) return plan;
  const semainesDetail = plan.semainesDetail.map((semaine) => ({
    ...semaine,
    jours: semaine.jours.map((jour) => ({
      ...jour,
      blocs: jour.blocs ? jour.blocs.map((bloc) => ({ ...bloc })) : jour.blocs,
    })),
  }));
  const jours = semainesDetail.flatMap((semaine) => semaine.jours);
  const source = jours.find((jour) => jour.date === dateIso);
  const cible = jours.find((jour) => jour.date === proposition.vers);
  const deplace = {
    ...source,
    date: cible.date,
    jour: cible.jour,
    iso: cible.iso,
    reporte: true,
  };
  Object.assign(cible, deplace);
  Object.assign(source, {
    id: "report",
    titre: "Reportée",
    detail: "Séance clé déplacée dans ce modèle d'exemple.",
    minutes: 0,
    cle: false,
    repos: true,
    blocs: [],
    reporte: false,
  });
  const manquees = { ...(plan.manquees || {}) };
  delete manquees[dateIso];
  return { ...plan, semainesDetail, manquees };
}

export function syntheseProgression(plan, aujourdhui) {
  if (!plan?.ok) return null;
  const seances = tousLesJours(plan).filter((jour) => !jour.repos);
  const echues = seances.filter((jour) => jour.date <= aujourdhui);
  const faites = echues.filter((jour) => plan.faites?.[jour.date]).length;
  const manquees = echues.filter((jour) => plan.manquees?.[jour.date]).length;
  return {
    modeleExemple: true,
    seancesEchues: echues.length,
    seancesFaites: faites,
    seancesManquees: manquees,
    minutesPrevues: echues.reduce((total, jour) => total + (jour.minutes || 0), 0),
    minutesFaites: echues
      .filter((jour) => plan.faites?.[jour.date])
      .reduce((total, jour) => total + (jour.minutes || 0), 0),
    taux: echues.length ? faites / echues.length : 0,
  };
}

export function resumeSemaineCourante(plan, aujourdhui) {
  if (!plan?.ok) return null;
  const semaine =
    plan.semainesDetail.find((s) => aujourdhui >= s.debut && aujourdhui <= s.fin) ||
    plan.semainesDetail.find((s) => s.debut > aujourdhui) ||
    plan.semainesDetail[plan.semainesDetail.length - 1];
  if (!semaine) return null;
  const seances = semaine.jours.filter((j) => !j.repos);
  const faites = seances.filter((j) => plan.faites?.[j.date]).length;
  const minutes = seances.reduce((total, j) => total + (j.minutes || 0), 0);
  return {
    semaine,
    statut: statutSemaine(semaine, aujourdhui),
    seancesPrevues: seances.length,
    seancesFaites: faites,
    minutes,
  };
}
