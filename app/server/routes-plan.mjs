// Plan versionné : création, aperçu et application des changements (ajout de course, annulation,
// résultat, bilan, séances à réévaluer, déplacement), journal (auteur, motif, versions),
// idempotence, dossiers de coaching et validation d'une version exacte par le coach assigné.
//
// Règles :
// - Toute écriture vérifie la version attendue : un aperçu périmé est refusé (409).
// - Une clé d'idempotence par écriture : un double clic ou un nouvel envoi réseau n'applique qu'une fois.
// - Athlète en coaching actif : ses demandes attendent la validation de son coach (version exacte).
// - Un coach ne voit et ne valide que les athlètes de ses dossiers.

import { erreur, lireJson } from './http.mjs';
import { empreinte, nouveauJeton } from './securite.mjs';
import { calendrierIcs } from '../shared/agenda.mjs';
import { recalculerFutur, indiceSemaine } from '../shared/recalcul.mjs';
import { suiviPlan, changerJours, performanceRecente, appliquerPerformance, ecartRessenti, signauxRessenti } from '../shared/sur-mesure.mjs';
import { pointsAttention, rangAttention } from '../shared/attention-coach.mjs';
import { syntheseFractions } from '../shared/fractions.mjs';
import { lireDossier, expirerDossiers } from './routes-paiement.mjs';
import { formesPourCoach } from './routes-point-forme.mjs';
import { genererPlan, deplacerSeance, toutesSeances, statutSeance } from '../shared/plan.mjs';
import { TYPES_SEANCE } from '../shared/seances.mjs';
import { isoValide, isoLocal, joursEntre, ajouterJours as ajouterJoursIso } from '../shared/dates.mjs';
import {
  preparerAjoutCourse, annulerCourse, enregistrerResultat, proposerReevaluation, reevaluerSeance, ajusterSeance,
  contexteAthlete, dateDansFuseau, diffPlans, restaurer, validerCourse,
} from '../shared/replanification.mjs';

// Les repères d'allure relèvent d'Alex : pour un athlète suivi, leur mise à jour lui est soumise.
const TYPES_SOUMIS_AU_COACH = new Set(['ajout_course', 'annulation_course', 'reevaluation', 'annulation_changement', 'allures']);
const LIBELLES_TYPES = {
  creation: 'Création du plan', ajout_course: 'Course ajoutée', annulation_course: 'Course annulée', resultat: 'Résultat de course',
  bilan: 'Bilan de course', reevaluation: 'Séance réévaluée', deplacement: 'Séance déplacée', annulation_changement: 'Ajustement annulé',
  validation: 'Plan validé par le coach', ajustement: 'Séance ajustée', recalcul: 'Recalcul automatique',
  jours: 'Jours d’entraînement changés', allures: 'Repères d’allure mis à jour',
};

export function routesPlan(r, h) {
  const { base } = h;

  const planActif = (uid) => {
    const l = base.get('SELECT * FROM plans WHERE utilisateur_id = ? AND actif = 1', uid);
    return l ? { ligne: l, plan: { ...JSON.parse(l.contenu), version: l.version } } : null;
  };
  const fuseauDe = (u) => u.profil?.fuseau || 'America/Toronto';
  const aujourdhuiPour = (u, fuseau) => dateDansFuseau(h.maintenant(), fuseau || fuseauDe(u));
  const activitesDe = (uid) => base.all('SELECT id, titre, sport, jour, source, seance_id seanceId, resume, effort FROM activites WHERE utilisateur_id = ? AND doublon_de IS NULL AND source <> \'strava\'', uid)
    .map((a) => {
      const r = JSON.parse(a.resume);
      return { id: a.id, titre: a.titre, sport: a.sport, jour: a.jour, source: a.source, seanceId: a.seanceId, dureeMouvementMs: r.dureeMs, complete: r.complet,
        dureeMs: r.dureeMs, distanceM: r.distanceM, complet: r.complet, efforts: r.efforts || null, effort: a.effort ?? null, fractions: syntheseFractions(r.fractions) };
    });
  const dossierDe = (athleteId) => lireDossier(base, athleteId, h.maintenant());
  const dossierActif = (athleteId) => { const d = dossierDe(athleteId); return d && d.statut === 'actif' && d.coach_id ? d : null; };
  const nomCoach = () => h.conf.coachNom;

  function exigerVersion(b) {
    const v = Number(b.versionAttendue);
    if (!Number.isInteger(v) || v < 1) throw erreur(400, 'version_requise', 'Version du plan attendue manquante : recharge l’aperçu.');
    return v;
  }
  function cleDe(b) {
    const c = String(b.cle || '').trim();
    if (!/^[A-Za-z0-9_-]{8,80}$/.test(c)) throw erreur(400, 'cle_requise', 'Clé d’envoi manquante.');
    return c;
  }
  function changementPublic(l) {
    const d = JSON.parse(l.details);
    return {
      id: l.id, type: l.type, libelle: LIBELLES_TYPES[l.type] || l.type, statut: l.statut, versionAvant: l.version_avant, versionApres: l.version_apres,
      auteur: l.auteur_id ? { ...h.auteur(l.auteur_id), role: l.auteur_role } : { nom: 'RUNAX', role: l.auteur_role },
      motif: l.motif, changements: d.changements || [], alertes: d.alertes || [], creeLe: l.cree_le,
      traitePar: l.traite_par ? h.auteur(l.traite_par).nom : null, traiteLe: l.traite_le, commentaire: l.commentaire,
    };
  }
  /** Réponse identique pour une clé déjà traitée (double clic, reprise réseau). */
  function rejouer(uid, cle) {
    const l = base.get('SELECT * FROM plan_changements WHERE utilisateur_id = ? AND cle = ?', uid, cle);
    if (!l) return null;
    const p = planActif(uid);
    return { rejoue: true, changement: changementPublic(l), plan: p?.plan || null, enAttente: l.statut === 'en_attente_coach' };
  }

  /**
   * Écrit une nouvelle version : contrôle de version dans la transaction, journal, idempotence.
   * auteur : { id, role } ; statut : 'applique' ou 'en_attente_coach'.
   */
  function ecrire({ uid, ligne, versionAttendue, cle, type, auteur, motif, resultat, ancien, soumettre }) {
    return base.transaction(() => {
      const actuelle = base.get('SELECT version FROM plans WHERE id = ? AND actif = 1', ligne.id);
      if (!actuelle) throw erreur(404, 'introuvable', 'Aucun plan actif.');
      if (actuelle.version !== versionAttendue) {
        throw erreur(409, 'version_perimee', 'Le plan a changé depuis cet aperçu : vérifie le nouvel aperçu avant de confirmer.', { versionActuelle: actuelle.version });
      }
      const diff = diffPlans(ancien, resultat.plan);
      const details = { changements: resultat.changements || [], alertes: resultat.alertes || [], avant: diff.avant, apres: diff.apres, extra: resultat.extra || null };
      const id = h.id();
      const maintenant = h.maintenant();
      if (soumettre) {
        details.planPropose = resultat.plan;
        base.run(`INSERT INTO plan_changements (id, plan_id, utilisateur_id, type, statut, version_avant, version_apres, auteur_id, auteur_role, motif, details, cle, cree_le)
          VALUES (?, ?, ?, ?, 'en_attente_coach', ?, NULL, ?, ?, ?, ?, ?, ?)`, id, ligne.id, uid, type, versionAttendue, auteur.id, auteur.role, motif, JSON.stringify(details), cle, maintenant);
        return { id, statut: 'en_attente_coach', version: versionAttendue };
      }
      const nouvelle = versionAttendue + 1;
      const plan = { ...resultat.plan };
      delete plan.version;
      // Un changement qui ne vient pas du coach retire la validation de la version précédente.
      if (plan.validation?.statut === 'validee' && auteur.role !== 'coach' && type !== 'resultat' && type !== 'bilan') {
        plan.validation = { statut: 'modifie_depuis', precedente: plan.validation };
        plan.cibles = null;
      }
      const contenu = JSON.stringify(plan);
      base.run('UPDATE plans SET contenu = ?, version = ?, modifie_le = ? WHERE id = ?', contenu, nouvelle, maintenant, ligne.id);
      base.run('INSERT INTO plan_versions (plan_id, version, contenu, cree_le) VALUES (?, ?, ?, ?)', ligne.id, nouvelle, contenu, maintenant);
      base.run(`INSERT INTO plan_changements (id, plan_id, utilisateur_id, type, statut, version_avant, version_apres, auteur_id, auteur_role, motif, details, cle, cree_le)
        VALUES (?, ?, ?, ?, 'applique', ?, ?, ?, ?, ?, ?, ?, ?)`, id, ligne.id, uid, type, versionAttendue, nouvelle, auteur.id, auteur.role, motif, JSON.stringify(details), cle, maintenant);
      return { id, statut: 'applique', version: nouvelle };
    });
  }

  /** Chemin commun : idempotence, plan actif, calcul, puis écriture (ou demande au coach). */
  async function changer(ctx, type, calcul, { motif } = {}) {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const cle = cleDe(b);
    const deja = rejouer(u.id, cle);
    if (deja) return deja;
    const versionAttendue = exigerVersion(b);
    const p = planActif(u.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    if (p.ligne.version !== versionAttendue) {
      throw erreur(409, 'version_perimee', 'Le plan a changé depuis cet aperçu : vérifie le nouvel aperçu avant de confirmer.', { versionActuelle: p.ligne.version });
    }
    let resultat;
    try { resultat = calcul(p.plan, b, u); } catch (e) {
      if (e.statut) throw e;
      throw erreur(400, e.code || 'changement_refuse', e.message === 'course_invalide' ? 'Vérifie les informations de la course.' : e.message, e.erreurs);
    }
    const dossier = dossierActif(u.id);
    const soumettre = !!dossier && TYPES_SOUMIS_AU_COACH.has(type);
    let ecrit;
    try {
      ecrit = ecrire({ uid: u.id, ligne: p.ligne, versionAttendue, cle, type, auteur: { id: u.id, role: b.depuis === 'assistant' ? 'assistant' : 'athlete' }, motif: motif || resultat.motif || null, resultat, ancien: p.plan, soumettre });
    } catch (e) {
      // Course entre deux envois identiques : la contrainte d'unicité garde un seul changement.
      if (/UNIQUE/.test(e.message)) return rejouer(u.id, cle);
      throw e;
    }
    if (soumettre) {
      h.notifier(dossier.coach_id, 'coaching', `${u.nom} demande ta validation : ${LIBELLES_TYPES[type].toLowerCase()}.`, '#/coach', u.id);
      const coach = base.get('SELECT courriel FROM utilisateurs WHERE id = ?', dossier.coach_id);
      if (coach) {
        await h.envoyerCourriel({ a: coach.courriel, cle: `changement-${ecrit.id}`, objet: `RUNAX · demande de ${u.nom}`,
          texte: `${u.nom} demande ta validation : ${LIBELLES_TYPES[type].toLowerCase()}.\n\nOuvre ton tableau de bord : ${h.conf.origine}/#/coach\n\nRéponds dans RUNAX : la validation porte sur la version exacte proposée.` }).catch(() => {});
      }
      ctx.statut = 202;
    }
    const l = base.get('SELECT * FROM plan_changements WHERE id = ?', ecrit.id);
    return { changement: changementPublic(l), plan: planActif(u.id).plan, enAttente: soumettre, resultat: resultat.extra || null };
  }

  function contexte(u, plan, aujourdhui) {
    return contexteAthlete(plan, activitesDe(u.id), aujourdhui);
  }

  // --- Lecture -----------------------------------------------------------------------------
  /**
   * Recalcul hebdomadaire automatique (auteur : RUNAX). Une seule fois par semaine du plan ;
   * une semaine sans changement est seulement notée, sans nouvelle version.
   */
  function recalculSiBesoin(u) {
    const p = planActif(u.id);
    if (!p) return;
    const auj = aujourdhuiPour(u);
    const c = indiceSemaine(p.plan, auj);
    if (c < 1 || (p.ligne.recalcule_semaine != null && p.ligne.recalcule_semaine >= c)) return;
    const res = recalculerFutur(p.plan, { aujourdhui: auj, activites: activitesDe(u.id), effortSuspendu: !!u.profil?.effortSuspendu });
    if (!res || !res.changements.length) {
      base.run('UPDATE plans SET recalcule_semaine = ? WHERE id = ?', c, p.ligne.id);
      return;
    }
    // Athlète suivi par un coach : le recalcul est proposé au coach (version exacte), jamais imposé.
    const d = dossierActif(u.id);
    const soumettre = !!d?.coach_id;
    try {
      ecrire({ uid: u.id, ligne: p.ligne, versionAttendue: p.ligne.version, cle: `recalcul-${p.ligne.id}-${c}`, type: 'recalcul', auteur: { id: null, role: 'systeme' }, motif: res.motif, resultat: { plan: res.plan, changements: res.changements }, ancien: p.plan, soumettre });
    } catch (e) { if (!/UNIQUE/.test(e.message) && e.code !== 'version_perimee') throw e; }
    base.run('UPDATE plans SET recalcule_semaine = ? WHERE id = ?', c, p.ligne.id);
    if (soumettre) h.notifier(d.coach_id, 'coaching', `Recalcul proposé pour ${u.nom} : ${res.decision}. À valider.`, '#/coach');
  }

  r.get('/api/plan', (ctx) => {
    const u = h.exigerConnexion(ctx);
    recalculSiBesoin(u);
    const p = planActif(u.id);
    const dossier = dossierDe(u.id);
    const attente = p ? base.all("SELECT * FROM plan_changements WHERE plan_id = ? AND statut = 'en_attente_coach' ORDER BY cree_le DESC", p.ligne.id).map(changementPublic) : [];
    return {
      plan: p?.plan || null,
      archives: base.get('SELECT COUNT(*) n FROM plans WHERE utilisateur_id = ? AND actif = 0', u.id).n,
      enAttente: attente,
      coaching: dossier ? { statut: dossier.statut, formule: dossier.formule, source: dossier.source, fin: dossier.source === 'paiement' ? dossier.fin : null, coach: dossier.coach_id ? h.auteur(dossier.coach_id).nom : null } : { statut: 'gratuit' },
      coachNom: nomCoach(),
      aujourdhui: aujourdhuiPour(u),
    };
  });

  r.get('/api/plan/historique', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const p = planActif(u.id);
    if (!p) return { changements: [] };
    return { version: p.ligne.version, changements: base.all('SELECT * FROM plan_changements WHERE plan_id = ? ORDER BY cree_le DESC, rowid DESC LIMIT 100', p.ligne.id).map(changementPublic) };
  });

  // --- Création ----------------------------------------------------------------------------
  r.post('/api/plan', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const q = b.questionnaire || {};
    const auj = aujourdhuiPour(u);
    if (!isoValide(q.debut) || Math.abs(joursEntre(auj, q.debut)) > 2) {
      throw erreur(400, 'questionnaire_incomplet', 'Date de début invalide.', { debut: 'La date de début doit être aujourd’hui.' });
    }
    const id = h.id();
    let plan;
    try { plan = genererPlan(q, id); } catch (e) {
      if (e.message === 'questionnaire_incomplet') throw erreur(400, 'questionnaire_incomplet', 'Réponds aux questions indispensables avant de créer ton plan.', e.erreurs);
      throw e;
    }
    if (b.apercu) return { plan: { ...plan, version: 0 } };
    if (b.cle) { const deja = base.get("SELECT plan_id FROM plan_changements WHERE utilisateur_id = ? AND cle = ? AND type = 'creation'", u.id, String(b.cle)); if (deja) return { plan: planActif(u.id)?.plan, rejoue: true }; }
    const maintenant = h.maintenant();
    base.transaction(() => {
      base.run('UPDATE plans SET actif = 0 WHERE utilisateur_id = ?', u.id);
      const contenu = JSON.stringify(plan);
      base.run('INSERT INTO plans (id, utilisateur_id, actif, contenu, cree_le, modifie_le, version) VALUES (?, ?, 1, ?, ?, ?, 1)', id, u.id, contenu, maintenant, maintenant);
      base.run('INSERT INTO plan_versions (plan_id, version, contenu, cree_le) VALUES (?, 1, ?, ?)', id, contenu, maintenant);
      base.run(`INSERT INTO plan_changements (id, plan_id, utilisateur_id, type, statut, version_avant, version_apres, auteur_id, auteur_role, motif, details, cle, cree_le)
        VALUES (?, ?, ?, 'creation', 'applique', 0, 1, ?, 'athlete', 'Questionnaire validé', '{}', ?, ?)`, h.id(), id, u.id, u.id, b.cle ? String(b.cle).slice(0, 80) : null, maintenant);
    });
    ctx.statut = 201;
    return { plan: planActif(u.id).plan };
  });

  r.delete('/api/plan', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('UPDATE plans SET actif = 0 WHERE utilisateur_id = ?', u.id);
    return { ok: true };
  });

  // --- Déplacer une séance (appliqué directement, versionné) -------------------------------
  r.post('/api/plan/deplacer', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const p = planActif(u.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    const aujourdhui = aujourdhuiPour(u);
    const acts = activitesDe(u.id);
    const s = toutesSeances(p.plan).find((x) => x.id === b.seanceId);
    if (!s) throw erreur(404, 'introuvable', 'Séance introuvable.');
    const realisee = statutSeance(s, acts, aujourdhui).statut === 'realisee';
    let plan;
    try { plan = deplacerSeance(p.plan, b.seanceId, b.date, aujourdhui, realisee); } catch (e) { throw erreur(400, 'deplacement_refuse', e.message); }
    if (b.apercu) return { plan };
    const cle = b.cle ? cleDe(b) : `depl-${h.id()}`;
    const deja = rejouer(u.id, cle);
    if (deja) return deja;
    const versionAttendue = b.versionAttendue ? exigerVersion(b) : p.ligne.version;
    const ecrit = ecrire({ uid: u.id, ligne: p.ligne, versionAttendue, cle, type: 'deplacement', auteur: { id: u.id, role: 'athlete' },
      motif: `Séance du ${s.date} déplacée au ${b.date}`, resultat: { plan, changements: [{ seanceId: s.id, date: b.date, avant: s.date, apres: b.date, motif: 'Déplacée' }] }, ancien: p.plan, soumettre: false });
    return { plan: planActif(u.id).plan, changement: { id: ecrit.id } };
  });

  // --- Ajouter une course ------------------------------------------------------------------
  r.post('/api/plan/courses/apercu', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const p = planActif(u.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif : crée d’abord ton plan.');
    const course = b.course || {};
    const err = validerCourse(course);
    if (Object.keys(err).length) throw erreur(400, 'course_invalide', 'Vérifie les informations de la course.', err);
    const auj = aujourdhuiPour(u, course.fuseau);
    try {
      const a = preparerAjoutCourse(p.plan, course, contexte(u, p.plan, auj));
      return { apercu: { changements: a.changements, semaines: a.semaines, course: a.course, preavis: a.preavis, alertes: a.alertes, conflits: a.conflits, retirees: a.retirees.map((x) => ({ id: x.id, date: x.dateOrigine, libelle: x.seance.libelle || x.seance.type, raison: x.raison })), dureeCourseMin: a.dureeCourseMin },
        version: p.ligne.version, aujourdhui: auj, validationCoach: !!dossierActif(u.id), coachNom: nomCoach() };
    } catch (e) {
      if (e.statut) throw e;
      throw erreur(400, e.code || 'course_refusee', e.message);
    }
  });

  r.post('/api/plan/courses', (ctx) => changer(ctx, 'ajout_course', (plan, b, u) => {
    const course = b.course || {};
    const a = preparerAjoutCourse(plan, course, contexte(u, plan, aujourdhuiPour(u, course.fuseau)));
    if (a.conflits.length && !b.accepterConflits) throw Object.assign(new Error(a.conflits[0].message), { code: 'conflit' });
    return { plan: a.plan, changements: a.changements, alertes: a.alertes, motif: `${course.nom} (${Math.round(Number(course.distanceM) / 100) / 10} km) le ${course.date}`, extra: { courseId: a.course.id } };
  }));

  r.post('/api/plan/courses/:id/annuler', (ctx) => changer(ctx, 'annulation_course', (plan, b, u) => {
    const c = (plan.courses || []).find((x) => x.id === ctx.params.id);
    if (!c) throw Object.assign(new Error('Course introuvable.'), { code: 'introuvable' });
    const ajout = base.all("SELECT details FROM plan_changements WHERE utilisateur_id = ? AND type = 'ajout_course' AND statut = 'applique' ORDER BY cree_le DESC", u.id)
      .map((l) => JSON.parse(l.details)).find((d) => d.extra?.courseId === c.id);
    const auj = aujourdhuiPour(u, c.fuseau);
    const res = annulerCourse(plan, c.id, contexte(u, plan, auj), ajout ? { avant: ajout.avant, apres: ajout.apres } : null);
    return { ...res, alertes: res.ignorees.length ? [`${res.ignorees.length} séance(s) modifiée(s) depuis n’ont pas été rétablies.`] : [], motif: `${c.nom} annulée` };
  }));

  r.post('/api/plan/courses/:id/resultat', async (ctx) => {
    const res = await changer(ctx, 'resultat', (plan, b, u) => {
      const s = toutesSeances(plan).find((x) => x.id === ctx.params.id);
      delete b.chrono; // la mention « chronométreur » ne vient que du serveur
      if (b.competitionId) {
        // Résultat officiel publié par le chronométreur partenaire : statut et temps viennent de lui.
        const off = h.resultatOfficiel(String(b.competitionId), u.id);
        if (!off) throw Object.assign(new Error('Pas de résultat officiel publié à ton nom.'), { code: 'introuvable' });
        if (s && dateDansFuseau(off.departLe, s.course?.fuseau || fuseauDe(u)) !== s.date) throw Object.assign(new Error('Cette compétition n’a pas eu lieu le jour de cette course.'), { code: 'champs_invalides' });
        b = { statut: off.statut, source: off.source, tempsS: off.tempsS, chrono: off.chrono };
      }
      if (b.statut === 'terminee' && b.source === 'gps') {
        const a = base.get('SELECT id, jour, sport FROM activites WHERE id = ? AND utilisateur_id = ?', String(b.activiteId || ''), u.id);
        if (!a) throw Object.assign(new Error('Sortie introuvable.'), { code: 'introuvable' });
        if (s && a.jour !== s.date) throw Object.assign(new Error('Cette sortie n’a pas eu lieu le jour de la course.'), { code: 'champs_invalides' });
      }
      return { ...enregistrerResultat(plan, ctx.params.id, b, aujourdhuiPour(u, s?.course?.fuseau)), motif: 'Résultat confirmé par l’athlète' };
    });
    const u = ctx.utilisateur;
    // Rattachement explicite de la sortie GPS à la course.
    const p = planActif(u.id);
    const s = toutesSeances(p.plan).find((x) => x.id === ctx.params.id);
    if (s?.resultat?.source === 'gps' && s.resultat.activiteId) base.run('UPDATE activites SET seance_id = ? WHERE id = ? AND utilisateur_id = ?', s.id, s.resultat.activiteId, u.id);
    return res;
  });

  r.post('/api/plan/courses/:id/bilan', async (ctx) => {
    let propositions = [];
    let douleur = false;
    const res = await changer(ctx, 'bilan', (plan, b) => {
      const copie = structuredClone(plan);
      const c = (copie.courses || []).find((x) => x.id === ctx.params.id);
      if (!c) throw Object.assign(new Error('Course introuvable.'), { code: 'introuvable' });
      const ressenti = Number(b.ressenti);
      if (!Number.isInteger(ressenti) || ressenti < 0 || ressenti > 10) throw Object.assign(new Error('Ressenti de 0 à 10.'), { code: 'champs_invalides' });
      if (!['bonne', 'moyenne', 'difficile'].includes(b.recuperation)) throw Object.assign(new Error('Indique ta récupération.'), { code: 'champs_invalides' });
      douleur = b.douleur === true;
      c.bilan = { ressenti, recuperation: b.recuperation, douleur, note: String(b.note || '').trim().slice(0, 500) || null, le: h.maintenant() };
      propositions = proposerReevaluation(copie, c.id, c.bilan, isoLocal(h.maintenant()));
      c.propositions = propositions;
      return { plan: copie, changements: [{ seanceId: c.id, date: c.date, avant: null, apres: `Bilan : ressenti ${ressenti}/10, récupération ${b.recuperation}`, motif: 'Bilan après la course' }], motif: 'Bilan de course' };
    });
    if (douleur) {
      const u = ctx.utilisateur;
      const profil = { ...u.profil, effortSuspendu: { depuis: h.maintenant(), raison: 'Douleur signalée au bilan de course' } };
      base.run('UPDATE utilisateurs SET profil = ? WHERE id = ?', JSON.stringify(profil), u.id);
    }
    return { ...res, propositions };
  });

  r.post('/api/plan/reevaluer', (ctx) => changer(ctx, 'reevaluation', (plan, b, u) => {
    const r2 = reevaluerSeance(plan, String(b.retireeId || ''), { action: b.action, cibleId: b.cibleId, date: b.date }, aujourdhuiPour(u));
    return { ...r2, motif: `Séance à réévaluer : ${b.action}` };
  }));

  r.post('/api/plan/seances/:id/ajuster', (ctx) => changer(ctx, 'ajustement', (plan, b, u) => {
    const res = ajusterSeance(plan, ctx.params.id, b.action, { ...contexte(u, plan, aujourdhuiPour(u)), raison: b.raison });
    return { ...res, motif: res.changements[0].motif };
  }));

  r.post('/api/plan/changements/:id/annuler', (ctx) => changer(ctx, 'annulation_changement', (plan, b, u) => {
    const l = base.get("SELECT * FROM plan_changements WHERE id = ? AND utilisateur_id = ? AND statut = 'applique'", ctx.params.id, u.id);
    if (!l) throw Object.assign(new Error('Ajustement introuvable.'), { code: 'introuvable' });
    if (['creation', 'resultat', 'bilan', 'validation'].includes(l.type)) throw Object.assign(new Error('Ce changement ne s’annule pas.'), { code: 'interdit' });
    const d = JSON.parse(l.details);
    const auj = aujourdhuiPour(u);
    const ctxA = contexte(u, plan, auj);
    const res = l.type === 'ajout_course' && d.extra?.courseId
      ? annulerCourse(plan, d.extra.courseId, ctxA, { avant: d.avant, apres: d.apres })
      : restaurer(plan, { avant: d.avant, apres: d.apres }, ctxA);
    return { ...res, alertes: res.ignorees.length ? [`${res.ignorees.length} séance(s) modifiée(s) depuis n’ont pas été rétablies.`] : [], motif: `Annulation ciblée sur les séances à venir : ${LIBELLES_TYPES[l.type]}` };
  }));

  // --- Agenda : lien .ics révocable et téléchargement ----------------------------------------
  const icsDe = (uid) => {
    const p = planActif(uid);
    const auj = isoLocal(h.maintenant());
    return calendrierIcs(p?.plan || null, { maintenant: h.maintenant(), domaine: new URL(h.conf.origine).hostname, depuis: ajouterJoursIso(auj, -14) });
  };
  function envoyerIcs(ctx, texte, nom) {
    ctx.res.writeHead(200, { ...ctx.entetes, 'Content-Type': 'text/calendar; charset=utf-8', 'Cache-Control': 'no-store', ...(nom ? { 'Content-Disposition': `attachment; filename="${nom}"` } : {}) });
    ctx.res.end(texte);
    ctx.fini = true;
  }
  // --- Plan sur mesure : changement de jour et repères d'allure -----------------------------
  r.post('/api/plan/jours/apercu', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const p = planActif(u.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    try {
      const res = changerJours(p.plan, b.de, b.vers, aujourdhuiPour(u));
      return { version: p.ligne.version, changements: res.changements, alertes: res.alertes, motif: res.motif };
    } catch (e) { throw erreur(400, e.code || 'jours_invalides', e.message); }
  });
  r.post('/api/plan/jours', (ctx) => changer(ctx, 'jours', (plan, b, u) => changerJours(plan, b.de, b.vers, aujourdhuiPour(u))));

  /** Performance retenue : relue en base, jamais prise telle quelle du client. */
  function performanceDe(u, plan, activiteId) {
    const a = activitesDe(u.id).find((x) => x.id === activiteId);
    const perf = a ? performanceRecente(plan, [a], aujourdhuiPour(u)) : null;
    if (!perf) throw erreur(400, 'performance_non_retenue', 'Cette sortie ne permet pas de mettre à jour tes repères (mesure GPS complète de moins de 8 semaines, plus rapide que tes repères actuels).');
    return perf;
  }
  r.post('/api/plan/allures/apercu', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const p = planActif(u.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    const perf = performanceDe(u, p.plan, String(b.activiteId || ''));
    const res = appliquerPerformance(p.plan, perf, aujourdhuiPour(u));
    return { version: p.ligne.version, performance: perf, motif: res.motif, forme: res.extra.forme, ancienne: res.extra.ancienne, evaluation: res.plan.evaluation || null, soumis: !!dossierActif(u.id) };
  });
  r.post('/api/plan/allures', (ctx) => changer(ctx, 'allures', (plan, b, u) => appliquerPerformance(plan, performanceDe(u, plan, String(b.activiteId || '')), aujourdhuiPour(u))));

  /** Dix dernières séances passées du plan (plus récentes d'abord), avec ce qui a été fait. */
  function recentesDe(plan, acts, auj) {
    return toutesSeances(plan).filter((s) => s.date < auj && s.type !== 'competition' && !s.retiree).slice(-10).reverse().map((s) => {
      const st = statutSeance(s, acts, auj);
      const a = st.activite;
      return { id: s.id, date: s.date, type: s.type, libelle: s.libelle, dureeMin: s.dureeMin, statut: st.statut,
        realise: a ? { jour: a.jour, dureeMs: a.dureeMs, distanceM: a.distanceM, effort: a.effort, ecart: ecartRessenti(s.type, a.effort)?.ecart || null } : null };
    });
  }

  /**
   * Points d'attention d'un athlète pour son coach (lot 12) : seulement avec le suivi partagé ;
   * les points de forme seulement avec le choix séparé. null : rien de partagé.
   */
  function attentionDe(athleteId, profil, plan) {
    if (!profil.suiviCoach || !plan) return null;
    const auj = aujourdhuiPour({ profil }, profil.fuseau || 'America/Toronto');
    const acts = activitesDe(athleteId);
    return pointsAttention({
      aujourdhui: auj, recentes: recentesDe(plan, acts, auj), signaux: signauxRessenti(plan, acts, auj),
      derniereSortie: acts.reduce((m, a) => (a.jour && a.jour <= auj && (!m || a.jour > m) ? a.jour : m), null),
      debutPlan: plan.debut, formes: formesPourCoach(base, athleteId, profil, ajouterJoursIso(auj, -13)),
    });
  }

  // Suivi partagé avec le coach : uniquement si l'athlète l'a choisi (révocable dans « Mon suivi »).
  r.get('/api/coach/athletes/:id/suivi', (ctx) => {
    exigerDossier(ctx, ctx.params.id);
    const ath = base.get('SELECT profil FROM utilisateurs WHERE id = ?', ctx.params.id);
    const profil = ath ? JSON.parse(ath.profil || '{}') : {};
    if (!profil.suiviCoach) throw erreur(403, 'suivi_non_partage', 'Cet athlète ne partage pas son suivi. Il peut l’activer dans « Mon suivi ».');
    const p = planActif(ctx.params.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    const fuseau = profil.fuseau || 'America/Toronto';
    const auj = aujourdhuiPour({ profil }, fuseau);
    const acts = activitesDe(ctx.params.id);
    const recentes = recentesDe(p.plan, acts, auj);
    // Points de forme : seulement si l'athlète a choisi, en plus du suivi, de les montrer à son coach.
    const formes = formesPourCoach(base, ctx.params.id, profil, ajouterJoursIso(auj, -13));
    return { athlete: h.auteur(ctx.params.id), partageDepuis: profil.suiviCoach.le, aujourdhui: auj, suivi: suiviPlan(p.plan, acts, auj), recentes, formes, attention: attentionDe(ctx.params.id, profil, p.plan) };
  });

  r.get('/api/plan/calendrier', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const c = base.get('SELECT cree_le, dernier_acces FROM calendriers WHERE utilisateur_id = ?', u.id);
    return { actif: !!c, creeLe: c?.cree_le || null, dernierAcces: c?.dernier_acces || null };
  });
  r.post('/api/plan/calendrier', (ctx) => {
    const u = h.exigerConnexion(ctx);
    const jeton = nouveauJeton();
    base.run('INSERT INTO calendriers (utilisateur_id, empreinte, cree_le, dernier_acces) VALUES (?, ?, ?, NULL) ON CONFLICT(utilisateur_id) DO UPDATE SET empreinte = excluded.empreinte, cree_le = excluded.cree_le, dernier_acces = NULL', u.id, empreinte(jeton), h.maintenant());
    // Le lien n'est montré qu'une fois ; en créer un nouveau désactive l'ancien.
    return { url: `${h.conf.origine}/api/calendrier/${jeton}.ics` };
  });
  r.delete('/api/plan/calendrier', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM calendriers WHERE utilisateur_id = ?', u.id);
    return { ok: true };
  });
  r.get('/api/plan/calendrier.ics', (ctx) => {
    const u = h.exigerConnexion(ctx);
    envoyerIcs(ctx, icsDe(u.id), 'runax-plan.ics');
  });
  r.get('/api/calendrier/:jeton', (ctx) => {
    const jeton = String(ctx.params.jeton || '').replace(/\.ics$/, '');
    const c = jeton ? base.get('SELECT utilisateur_id FROM calendriers WHERE empreinte = ?', empreinte(jeton)) : null;
    if (!c) throw erreur(404, 'introuvable', 'Lien d’agenda inconnu ou révoqué.');
    base.run('UPDATE calendriers SET dernier_acces = ? WHERE utilisateur_id = ?', h.maintenant(), c.utilisateur_id);
    envoyerIcs(ctx, icsDe(c.utilisateur_id));
  });

  // --- Coach : dossiers assignés uniquement ------------------------------------------------
  function exigerDossier(ctx, athleteId) {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    const d = dossierActif(athleteId);
    if (!d || d.coach_id !== coach.id) throw erreur(403, 'hors_dossier', 'Cet athlète ne fait pas partie de tes dossiers.');
    return { coach, dossier: d };
  }

  r.get('/api/coach/dossiers', (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    expirerDossiers(base, h.maintenant());
    return base.all("SELECT * FROM coaching_dossiers WHERE coach_id = ? AND statut = 'actif' ORDER BY maj_le DESC", coach.id).map((d) => {
      const p = planActif(d.athlete_id);
      const profilA = JSON.parse(base.get('SELECT profil FROM utilisateurs WHERE id = ?', d.athlete_id)?.profil || '{}');
      const attente = p ? base.all("SELECT * FROM plan_changements WHERE plan_id = ? AND statut = 'en_attente_coach' ORDER BY cree_le", p.ligne.id).map(changementPublic) : [];
      const auj = isoLocal(h.maintenant());
      const courses = p ? (p.plan.courses || []).filter((c) => c.statut === 'prevue' || c.statut === 'a_confirmer' || (c.bilan && !c.bilanVu)) : [];
      return {
        athlete: h.auteur(d.athlete_id), formule: d.formule, depuis: d.debut,
        suiviPartage: !!profilA.suiviCoach,
        formePartagee: !!(profilA.suiviCoach && profilA.formeCoach && profilA.consentementSante),
        attention: attentionDe(d.athlete_id, profilA, p?.plan),
        plan: p ? { id: p.ligne.id, version: p.ligne.version, objectif: p.plan.objectif, debut: p.plan.debut, fin: p.plan.fin, validation: p.plan.validation, questionnaire: p.plan.questionnaire, reperes: p.plan.reperes } : null,
        demandes: attente,
        courses: courses.map((c) => ({ ...c, dans: joursEntre(auj, c.date) })),
      };
    // Athlètes à regarder d'abord (alertes, puis informations) ; à égalité, l'ordre de mise à jour.
    }).map((d, i) => ({ d, i, rang: rangAttention(d.attention) })).sort((a, b) => b.rang - a.rang || a.i - b.i).map((x) => x.d);
  });

  r.get('/api/coach/athletes/:id/plan', (ctx) => {
    exigerDossier(ctx, ctx.params.id);
    const p = planActif(ctx.params.id);
    if (!p) throw erreur(404, 'introuvable', 'Aucun plan actif.');
    return { plan: p.plan, historique: base.all('SELECT * FROM plan_changements WHERE plan_id = ? ORDER BY cree_le DESC, rowid DESC LIMIT 50', p.ligne.id).map(changementPublic) };
  });

  // Liste de compatibilité : seuls les plans des dossiers assignés.
  r.get('/api/coach/plans', (ctx) => {
    const coach = h.exigerRole(ctx, 'coach', 'admin');
    expirerDossiers(base, h.maintenant());
    return base.all("SELECT p.* FROM plans p JOIN coaching_dossiers d ON d.athlete_id = p.utilisateur_id AND d.coach_id = ? AND d.statut = 'actif' WHERE p.actif = 1 ORDER BY p.cree_le DESC", coach.id).map((l) => {
      const p = JSON.parse(l.contenu);
      return { id: l.id, version: l.version, athlete: h.auteur(l.utilisateur_id), objectif: p.objectif, debut: p.debut, fin: p.fin, validation: p.validation, questionnaire: p.questionnaire, reperes: p.reperes || null };
    });
  });

  r.post('/api/coach/plans/:id/validation', async (ctx) => {
    const b = await lireJson(ctx.req);
    const l = base.get('SELECT * FROM plans WHERE id = ? AND actif = 1', ctx.params.id);
    if (!l) throw erreur(404, 'introuvable', 'Plan introuvable.');
    const { coach } = exigerDossier(ctx, l.utilisateur_id);
    if (l.utilisateur_id === coach.id) throw erreur(403, 'interdit', 'Un coach ne valide pas son propre plan.');
    const versionAttendue = b.versionAttendue != null ? exigerVersion(b) : l.version;
    const cibles = {};
    for (const [type, c] of Object.entries(b.cibles || {})) {
      if (!TYPES_SEANCE.some((t) => t.id === type)) continue;
      const min = Number(c?.minSecKm), max = Number(c?.maxSecKm);
      if (!(min >= 120 && max <= 900 && min <= max)) throw erreur(400, 'cible_invalide', `Allure invalide pour « ${type} » (entre 2:00 et 15:00 /km, min ≤ max).`);
      cibles[type] = { minSecKm: Math.round(min), maxSecKm: Math.round(max) };
    }
    const ancien = JSON.parse(l.contenu);
    const plan = structuredClone(ancien);
    plan.validation = { statut: 'validee', par: coach.nom, parId: coach.id, le: h.maintenant(), version: versionAttendue + 1, commentaire: String(b.commentaire || '').trim().slice(0, 600) || null };
    plan.cibles = Object.keys(cibles).length ? cibles : null;
    const cle = b.cle ? cleDe(b) : `val-${h.id()}`;
    ecrire({ uid: l.utilisateur_id, ligne: l, versionAttendue, cle, type: 'validation', auteur: { id: coach.id, role: 'coach' }, motif: plan.validation.commentaire || 'Plan validé', resultat: { plan, changements: [] }, ancien, soumettre: false });
    h.notifier(l.utilisateur_id, 'plan', `${coach.nom} (coach RUNAX) a validé ton plan.`, '#/entrainement');
    return { ok: true, version: versionAttendue + 1 };
  });

  r.post('/api/coach/changements/:id/decision', async (ctx) => {
    const b = await lireJson(ctx.req);
    const l = base.get("SELECT * FROM plan_changements WHERE id = ? AND statut = 'en_attente_coach'", ctx.params.id);
    if (!l) throw erreur(404, 'introuvable', 'Demande introuvable ou déjà traitée.');
    const { coach } = exigerDossier(ctx, l.utilisateur_id);
    const commentaire = String(b.commentaire || '').trim().slice(0, 600) || null;
    const ligne = base.get('SELECT * FROM plans WHERE id = ? AND actif = 1', l.plan_id);
    if (b.decision === 'refuser') {
      base.run("UPDATE plan_changements SET statut = 'refuse', traite_par = ?, traite_le = ?, commentaire = ? WHERE id = ?", coach.id, h.maintenant(), commentaire, l.id);
      h.notifier(l.utilisateur_id, 'coaching', `${coach.nom} n’a pas retenu ta demande${commentaire ? ` : « ${commentaire} »` : '.'}`, '#/entrainement');
      return { ok: true, statut: 'refuse' };
    }
    if (b.decision !== 'valider') throw erreur(400, 'champs_invalides', 'Décision : valider ou refuser.');
    // Validation de la version exacte : si le plan a changé depuis la demande, elle est périmée.
    if (!ligne || ligne.version !== l.version_avant) {
      base.run("UPDATE plan_changements SET statut = 'perime', traite_par = ?, traite_le = ? WHERE id = ?", coach.id, h.maintenant(), l.id);
      throw erreur(409, 'version_perimee', 'Le plan a changé depuis cette demande : l’athlète doit refaire l’aperçu.');
    }
    const d = JSON.parse(l.details);
    const plan = structuredClone(d.planPropose);
    plan.validation = { statut: 'validee', par: coach.nom, parId: coach.id, le: h.maintenant(), version: l.version_avant + 1, commentaire };
    base.transaction(() => {
      const nouvelle = l.version_avant + 1;
      const contenu = JSON.stringify(plan);
      base.run('UPDATE plans SET contenu = ?, version = ?, modifie_le = ? WHERE id = ? AND version = ?', contenu, nouvelle, h.maintenant(), ligne.id, l.version_avant);
      base.run('INSERT INTO plan_versions (plan_id, version, contenu, cree_le) VALUES (?, ?, ?, ?)', ligne.id, nouvelle, contenu, h.maintenant());
      delete d.planPropose;
      base.run("UPDATE plan_changements SET statut = 'applique', version_apres = ?, traite_par = ?, traite_le = ?, commentaire = ?, details = ? WHERE id = ?", nouvelle, coach.id, h.maintenant(), commentaire, JSON.stringify(d), l.id);
    });
    h.notifier(l.utilisateur_id, 'coaching', `${coach.nom} a validé ta demande : ${LIBELLES_TYPES[l.type].toLowerCase()}.`, '#/entrainement');
    return { ok: true, statut: 'applique', version: l.version_avant + 1 };
  });

  // --- Équipe : dossiers de coaching (paiement Shopify ou activation manuelle en mode test) ---
  r.get('/api/admin/dossiers', (ctx) => {
    h.exigerRole(ctx, 'admin');
    expirerDossiers(base, h.maintenant());
    return base.all('SELECT * FROM coaching_dossiers ORDER BY maj_le DESC').map((d) => ({ ...d, athlete: h.auteur(d.athlete_id), coach: d.coach_id ? h.auteur(d.coach_id) : null }));
  });
  r.post('/api/admin/dossiers', async (ctx) => {
    const admin = h.exigerRole(ctx, 'admin');
    const b = await lireJson(ctx.req);
    const athlete = base.get('SELECT id, courriel FROM utilisateurs WHERE lower(courriel) = lower(?)', String(b.athlete || ''));
    if (!athlete) throw erreur(404, 'introuvable', 'Athlète introuvable.');
    const statut = b.statut === 'termine' ? 'termine' : 'actif';
    let coachId = null;
    if (statut === 'actif') {
      const coach = base.get('SELECT id, courriel FROM utilisateurs WHERE lower(courriel) = lower(?)', String(b.coach || ''));
      if (!coach || h.role(coach.courriel) === 'membre') throw erreur(400, 'champs_invalides', 'Le coach doit être un compte coach de l’équipe.');
      if (coach.id === athlete.id) throw erreur(400, 'champs_invalides', 'Un coach ne se suit pas lui-même.');
      if (h.estTest(coach.courriel) !== h.estTest(athlete.courriel)) throw erreur(400, 'champs_invalides', 'Comptes de test et comptes réels ne se mélangent pas.');
      coachId = coach.id;
    }
    // Activation manuelle = mode test (source « test »). Si le suivi est déjà payé, l'équipe ne fait
    // qu'assigner le coach : la source « paiement » et l'échéance sont conservées.
    const ex = base.get('SELECT * FROM coaching_dossiers WHERE athlete_id = ?', athlete.id);
    const paye = statut === 'actif' && ex?.statut === 'actif' && ex.source === 'paiement';
    const source = paye ? 'paiement' : 'test';
    const formule = ['formule1', 'formule2'].includes(b.formule) ? b.formule : ex?.formule || null;
    if (ex) base.run('UPDATE coaching_dossiers SET coach_id = COALESCE(?, coach_id), statut = ?, formule = ?, source = ?, fin = ?, maj_par = ?, maj_le = ? WHERE athlete_id = ?',
      coachId, statut, formule, source, statut === 'termine' ? h.maintenant() : paye ? ex.fin : null, admin.id, h.maintenant(), athlete.id);
    else base.run('INSERT INTO coaching_dossiers (athlete_id, coach_id, statut, formule, source, debut, fin, maj_par, maj_le) VALUES (?, ?, ?, ?, ?, ?, NULL, ?, ?)',
      athlete.id, coachId, statut, formule, source, h.maintenant(), admin.id, h.maintenant());
    base.run('INSERT INTO coaching_historique (id, athlete_id, evenement, details, par, le) VALUES (?, ?, ?, ?, ?, ?)', h.id(), athlete.id, statut === 'actif' ? 'activation' : 'fin', JSON.stringify({ coachId, formule, source }), admin.id, h.maintenant());
    if (statut === 'termine') base.run("UPDATE plan_changements SET statut = 'annule', commentaire = 'Fin du suivi' WHERE utilisateur_id = ? AND statut = 'en_attente_coach'", athlete.id);
    h.notifier(athlete.id, 'coaching', statut === 'actif' ? `Ton suivi avec ${h.auteur(coachId).nom} est actif.` : 'Ton suivi de coaching est terminé. Ton plan et ton historique restent disponibles.', '#/entrainement');
    return { ok: true, statut };
  });
}
