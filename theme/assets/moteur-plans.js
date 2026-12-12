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
  debutant: { libelle: "Débutant", facteur: 0.85 },
  intermediaire: { libelle: "Intermédiaire", facteur: 1 },
  avance: { libelle: "Avancé", facteur: 1.15 },
};

export const EXEMPLE_REPONSES = {
  discipline: "route",
  niveau: "intermediaire",
  objectif: "10k",
  jours: [2, 3, 4, 6, 7],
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

  const nbSeances = Math.min(6, jours.length);
  const joursSeance = jours.slice(0, nbSeances);
  const joursLibres = jours.slice(nbSeances);
  if (!modele.cycles?.length) return { ok: false, erreurs: ["Modèle de cycle manquant."] };

  const semainesDetail = [];
  for (let w = 0; w < semaines; w += 1) {
    const cycle = modele.cycles[w % modele.cycles.length];
    const mesocycle = Math.floor(w / modele.cycles.length);
    const progression = 1 + 0.05 * mesocycle;
    const refs = cycle.seances?.[String(nbSeances)];
    if (!refs) return { ok: false, erreurs: [`Modèle sans schéma pour ${nbSeances} jours.`] };
    const seances = refs.map((ref) => {
      const [id, minutesBase] = ref;
      const meta = modele.bibliotheque?.[id];
      if (!meta) throw new Error(`Séance inconnue : ${id}`);
      const minutes = Math.max(10, Math.round(minutesBase * niveau.facteur * progression));
      return {
        id,
        titre: meta.titre,
        detail: String(meta.detail || "").replaceAll("{minutes}", String(minutes)),
        minutes,
        cle: Boolean(meta.cle),
        repos: false,
      };
    });
    const joursSemaine = [];
    let curseur = 0;
    for (let d = 0; d < 7; d += 1) {
      const date = ajouterJours(debut, w * 7 + d);
      const isoJour = jourIso(date);
      const dateIso = versIso(date);
      const base = { date: dateIso, jour: JOURS[isoJour], iso: isoJour };
      if (joursSeance.includes(isoJour)) {
        joursSemaine.push({ ...base, ...seances[curseur] });
        curseur += 1;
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
      allegee: Boolean(cycle.allegee),
      debut: joursSemaine[0].date,
      fin: joursSemaine[6].date,
      jours: joursSemaine,
    });
  }

  return {
    ok: true,
    version: 1,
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
    faites: {},
    semainesDetail,
  };
}

export function marquerSeance(plan, dateIso, faite) {
  if (!plan?.ok) return plan;
  const faites = { ...(plan.faites || {}) };
  if (faite) faites[dateIso] = true;
  else delete faites[dateIso];
  return { ...plan, faites };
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
