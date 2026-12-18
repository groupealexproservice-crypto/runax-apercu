// Assistant BENEX ATHLETIC : discussion dans l'application.
// - Mode IA (clé ANTHROPIC_API_KEY fournie) : Claude comprend la demande et l'explique ; il ne
//   modifie rien lui-même. Ses outils appellent le moteur de règles BENEX ATHLETIC (aperçu d'une course).
// - Mode règles (sans clé, ou IA indisponible) : compréhension par règles, mêmes aperçus.
// Dans les deux cas, toute modification passe par l'aperçu puis la confirmation de l'athlète
// (ou la validation du coach BENEX ATHLETIC), via les routes du plan : le serveur revalide tout avant écriture.

import { erreur, lireJson } from './http.mjs';
import { analyserMessage, normaliser, dateEnClair } from '../shared/comprendre.mjs';
import { caviarder } from '../shared/minimisation.mjs';
import { preparerAjoutCourse, contexteAthlete, dateDansFuseau, validerCourse, TYPES_COURSE } from '../shared/replanification.mjs';
import { toutesSeances, objectif, distanceObjectif, allureReference } from '../shared/plan.mjs';
import { SEANCES_CLES } from '../shared/bibliotheque.mjs';
import { typeSeance } from '../shared/seances.mjs';
import { ajouterJours } from '../shared/dates.mjs';
import { reponseConnaissance, indexConnaissance, trouverConnaissance, AVERTISSEMENT } from '../shared/connaissance.mjs';
import { demandeExplication, expliquerPlan, expliquerSeance } from '../shared/explication.mjs';
import { bilanSemaine, texteBilan } from '../shared/bilan.mjs';
import { creerBudgetIA, coutMaximal, ErreurBudgetIA } from './ia-budget.mjs';
import { conseilPersonnalise, phaseEnCours, texteConseil } from '../shared/conseil.mjs';

const AVERTISSEMENT_PLAN = 'Ces explications décrivent ton plan ; ton coach BENEX ATHLETIC, si tu es suivi, peut l’ajuster.';

const fmtAllure = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')} /km`;
const fmtTemps = (s) => (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}` : `${Math.floor(s / 60)} min${s % 60 ? ` ${String(s % 60).padStart(2, '0')} s` : ''}`);
const fmtKm = (m) => `${String(Math.round(m / 100) / 10).replace('.', ',')} km`;

export const MESSAGE_SANTE_URGENCE = 'Arrête l’effort maintenant. Douleur à la poitrine, malaise, essoufflement anormal ou perte de connaissance : appelle le 911. Je suspends mes recommandations d’effort. Je ne peux pas faire de diagnostic.';
export const MESSAGE_SANTE = 'Merci de me le dire. Je suspends mes recommandations d’effort : pas de séance intense tant que ça ne va pas mieux. Si la douleur est inhabituelle, persiste ou augmente, demande l’avis d’un professionnel de santé (au Québec : Info-Santé 811 ; urgence : 911). Tu peux noter ce que tu ressens dans le journal des ressentis. Je ne peux pas faire de diagnostic.';

const SYSTEME = `Tu es Alex, l'assistant IA d'entraînement de l'application BENEX ATHLETIC (course à pied, Montréal). Tu réponds en français, en tutoyant, avec un ton naturel, chaleureux et bref (3 à 6 phrases). Tu es une intelligence artificielle : ne te présente jamais comme un humain, ni comme un coach humain, ni comme le fondateur de BENEX ATHLETIC. Si on te le demande, dis clairement que tu es une IA.

Ton rôle : comprendre la demande, poser une question précise quand une information manque, et expliquer les choix du plan. Le moteur de règles BENEX ATHLETIC calcule et vérifie le plan. Tu ne modifies rien toi-même : pour une course, appelle preparer_ajout_course ; l'outil produit un aperçu que l'athlète confirme dans l'application (ou que son coach BENEX ATHLETIC valide si l'athlète est suivi).

Règles :
- Avant d'appeler preparer_ajout_course, il te faut : la date exacte (AAAA-MM-JJ), la distance, l'intention (finir ou chrono, avec le chrono visé) et la priorité (objectif principal, course test ou sortie de club). « Dans deux mois » n'est pas une date exacte : propose une date et fais-la confirmer.
- « J'ai une heure ou 10 km », « je vise 32 minutes » : demande s'il s'agit d'un temps disponible par séance, d'une distance maximale, d'un objectif ou d'une performance déjà réalisée, et sur quelle distance.
- Allures : distingue l'allure observée (performance réelle), l'allure d'objectif (chrono visé) et le repère indicatif (estimation). Ne dis jamais qu'une allure est validée, sauf si lire_contexte indique une validation par le coach BENEX ATHLETIC.
- Santé : si l'athlète signale une douleur inhabituelle ou un malaise, appelle signaler_douleur, n'ajoute aucune recommandation d'effort et oriente vers un professionnel (Info-Santé 811 au Québec, 911 en urgence). Aucun diagnostic.
- N'invente ni tarif, ni service, ni résultat. Coaching BENEX ATHLETIC (coach humain) : Coaching humain personnalisé 35 $, Plan 49 $, Suivi avancé 109 $ et Complet 199 $ CA par mois, taxes applicables en sus ; contenus à confirmer par BENEX ATHLETIC. Le Club BENEX ATHLETIC est gratuit.
- Conseils généraux (échauffement, récupération, hydratation, alimentation, progression) : appelle consulter_connaissance et appuie-toi sur ses contenus. Si rien ne correspond, dis-le plutôt que d'improviser.
- Utilise seulement les données renvoyées par tes outils.`;

export function routesAssistant(r, h) {
  const { base, conf } = h;
  const modeIA = () => !!conf.ia.cle;
  const budget = creerBudgetIA({ base, conf, maintenant: () => h.maintenant() });

  const planActif = (uid) => {
    const l = base.get('SELECT * FROM plans WHERE utilisateur_id = ? AND actif = 1', uid);
    return l ? { ...JSON.parse(l.contenu), version: l.version } : null;
  };
  const activitesDe = (uid) => base.all('SELECT id, sport, jour, seance_id seanceId, resume FROM activites WHERE utilisateur_id = ? AND doublon_de IS NULL AND source NOT IN (\'strava\', \'sante\')', uid)
    .map((a) => { const x = JSON.parse(a.resume); return { id: a.id, sport: a.sport, jour: a.jour, seanceId: a.seanceId, dureeMouvementMs: x.dureeMs, complete: x.complet }; });
  const fuseauDe = (u) => u.profil?.fuseau || 'America/Toronto';
  const messagePublic = (m) => ({ id: m.id, role: m.role, mode: m.mode, texte: m.contenu, donnees: m.donnees ? JSON.parse(m.donnees) : null, creeLe: m.cree_le });
  const dernierEtat = (uid) => {
    const m = base.get("SELECT donnees FROM assistant_messages WHERE utilisateur_id = ? AND role = 'assistant' ORDER BY cree_le DESC, rowid DESC LIMIT 1", uid);
    return m?.donnees ? JSON.parse(m.donnees).etat || null : null;
  };
  function suspendreEffort(u, raison) {
    const profil = { ...u.profil, effortSuspendu: { depuis: h.maintenant(), raison } };
    base.run('UPDATE utilisateurs SET profil = ? WHERE id = ?', JSON.stringify(profil), u.id);
    u.profil = profil;
  }

  /** Aperçu d'une course via le moteur : même calcul que le calendrier. */
  function apercuCourse(u, plan, course) {
    const fuseau = course.fuseau || fuseauDe(u);
    const c = { nom: course.nom || `Course de ${fmtKm(course.distanceM)}`, date: course.date, fuseau, distanceM: course.distanceM, type: course.type, intention: course.intention, tempsVise: course.tempsVise || null };
    const err = validerCourse(c);
    if (Object.keys(err).length) return { erreurs: err, course: c };
    const auj = dateDansFuseau(h.maintenant(), fuseau);
    try {
      const a = preparerAjoutCourse(plan, c, contexteAthlete(plan, activitesDe(u.id), auj));
      return { course: c, apercu: a, version: plan.version };
    } catch (e) { return { refus: e.message, course: c }; }
  }

  /** Proposition affichée dans le fil : l'athlète ouvre l'aperçu et confirme lui-même. */
  function proposition(r2) {
    const a = r2.apercu;
    return {
      type: 'ajout_course', course: r2.course, version: r2.version,
      resume: { changements: a.changements.length, semaines: a.semaines, preavis: a.preavis, alertes: a.alertes, conflits: a.conflits, retirees: a.retirees.length, dureeCourseMin: a.dureeCourseMin },
      apercu: { changements: a.changements, semaines: a.semaines, course: a.course, preavis: a.preavis, alertes: a.alertes, conflits: a.conflits, retirees: a.retirees.map((x) => ({ id: x.id, date: x.dateOrigine, libelle: x.seance.libelle || x.seance.type, raison: x.raison })), dureeCourseMin: a.dureeCourseMin },
    };
  }

  function texteProposition(r2) {
    const a = r2.apercu;
    const t = TYPES_COURSE.find((x) => x.id === r2.course.type)?.libelle.toLowerCase();
    const lignes = [`Voici ce que je propose pour ${r2.course.nom} (${fmtKm(r2.course.distanceM)}, ${dateEnClair(r2.course.date)}, ${t}).`];
    lignes.push(a.preavis.message);
    if (a.conflits.length) lignes.push(`Attention : ${a.conflits.map((c) => c.message).join(' ')} Ouvre l’aperçu pour choisir une option réaliste.`);
    else lignes.push(`${a.changements.length} séances changent : affûtage avant la course, reprise facile après. Ta semaine de course garde ${a.semaines.find((s) => s.apres.courseMin)?.apres.sorties ?? 'le même nombre de'} sorties, course comprise.`);
    if (a.retirees.length) lignes.push(`${a.retirees.length} séance(s) d’intensité passent « à réévaluer » : on en reparle après ta course.`);
    lignes.push('Rien ne change tant que tu n’as pas confirmé l’aperçu.');
    return lignes.join(' ');
  }

  // --- Mode règles ---------------------------------------------------------------------------
  function repondreRegles(u, texte) {
    const plan = planActif(u.id);
    const auj = dateDansFuseau(h.maintenant(), fuseauDe(u));
    const n = normaliser(texte);
    // Réponses aux choix de clarification « une heure ou 10 km ».
    if (/^temps disponible par seance/.test(n)) return { texte: 'Compris : c’est ton créneau. Indique ta durée maximale pour chaque jour dans « Ta semaine » (Changer d’objectif) : chaque séance complète, échauffement compris, restera dedans.', donnees: { lien: '#/objectif' } };
    if (/^distance maximale/.test(n)) return { texte: 'Compris : c’est une limite de distance. Indique-la pour le jour concerné dans « Ta semaine » : la séance restera sous la durée et sous la distance.', donnees: { lien: '#/objectif' } };
    if (/^performance deja realisee/.test(n)) return { texte: 'Super : sur quelle distance, et en combien de temps exactement ? Par exemple « j’ai couru 10 km en 1 h ».', donnees: { clarification: true } };
    if (/^objectif de course/.test(n)) return { texte: 'D’accord : quelle course ? Donne-moi la distance, la date exacte, et si tu veux finir ou viser un chrono.', donnees: { clarification: true, etat: { intention: 'ajout_course', course: {} } } };
    const a = analyserMessage(texte, { aujourdhui: auj, etat: dernierEtat(u.id), distanceObjectif: plan ? distanceObjectif(plan.objectif) : null });
    // Question de bilan de semaine : traitée avant le classement général (santé et urgence restent prioritaires).
    if (plan && !['urgence', 'douleur'].includes(a.intention) && /semaine/.test(n) && /comment|bilan|avance|ou j en|ca se passe/.test(n)) {
      const b = bilanSemaine(plan, activitesDe(u.id), auj);
      return { texte: `${texteBilan(b)}${u.profil?.effortSuspendu ? ' Tes recommandations d’effort sont suspendues : reste sur du très facile ou du repos.' : ''}`, donnees: { lien: '#/entrainement', bilan: b } };
    }
    // Conseil personnalisé : « que me conseilles-tu ? », selon le niveau, la phase et le bilan réels.
    if (plan && !['urgence', 'douleur'].includes(a.intention) && /conseil|que (dois|devrais)-je faire|quoi faire|pour moi/.test(n) && !/course|seance|aujourd|demain|prochain/.test(n)) {
      const bilan = bilanSemaine(plan, activitesDe(u.id), auj);
      const c = conseilPersonnalise({ niveau: plan.questionnaire?.niveau || null, phase: phaseEnCours(plan, auj), bilan, effortSuspendu: !!u.profil?.effortSuspendu });
      return { texte: `${texteConseil(c)} ${AVERTISSEMENT}`, donnees: { conseil: c.id, lien: '#/entrainement' } };
    }
    switch (a.intention) {
      case 'urgence': suspendreEffort(u, 'Malaise signalé à l’assistant'); return { texte: MESSAGE_SANTE_URGENCE, donnees: { sante: 'urgence' } };
      case 'douleur': suspendreEffort(u, 'Douleur signalée à l’assistant'); return { texte: MESSAGE_SANTE, donnees: { sante: 'douleur', lien: '#/recuperation' } };
      case 'ambigu_temps_distance':
        return { texte: 'Pour être sûr de bien comprendre : parles-tu du temps disponible pour une séance, d’une distance maximale, d’un objectif de course ou d’une performance déjà réalisée ?',
          donnees: { clarification: true, choix: ['Temps disponible par séance', 'Distance maximale', 'Objectif de course', 'Performance déjà réalisée'] } };
      case 'chrono_sans_distance':
        return { texte: `${fmtTemps(a.extrait.duree)}, d’accord : sur quelle distance ? Et est-ce un objectif ou un temps déjà réalisé ?`, donnees: { clarification: true, choix: ['5 km', '10 km', 'Semi-marathon', 'Marathon'] } };
      case 'performance': {
        const allure = a.extrait.duree / (a.extrait.distance / 1000);
        return { texte: `${fmtKm(a.extrait.distance)} en ${fmtTemps(a.extrait.duree)}, c’est une allure observée de ${fmtAllure(allure)}, soit ${String(Math.round((a.extrait.distance / a.extrait.duree) * 36) / 10).replace('.', ',')} km/h. Pour qu’elle serve de repère au plan, ajoute-la comme chrono de référence dans ton formulaire (Changer d’objectif).`, donnees: { lien: '#/objectif' } };
      }
      case 'abandon_ajout': return { texte: 'D’accord, je n’ajoute rien. Ton plan reste tel quel.', donnees: { etat: null } };
      case 'ajout_course': {
        if (!plan) return { texte: 'Crée d’abord ton plan : je pourrai ensuite l’adapter à ta course.', donnees: { lien: '#/objectif' } };
        if (a.manquants.length) return { texte: a.questions.join(' '), donnees: { clarification: true, etat: a.etat, choix: a.manquants.includes('type') ? ['Course test', 'Objectif principal', 'Sortie de club'] : a.manquants.includes('intention') ? ['Finir', 'Viser un chrono'] : a.course.dateApprox ? ['Oui, c’est la date'] : [] } };
        const r2 = apercuCourse(u, plan, a.course);
        if (r2.refus) return { texte: `Je ne peux pas l’ajouter : ${r2.refus}`, donnees: { etat: a.etat } };
        if (r2.erreurs) return { texte: Object.values(r2.erreurs).join(' '), donnees: { clarification: true, etat: a.etat } };
        return { texte: texteProposition(r2), donnees: { proposition: proposition(r2), etat: null } };
      }
      case 'allures': {
        if (!plan) return { texte: 'Sans plan ni chrono de référence, suis l’effort perçu : facile = tu peux parler en phrases complètes.', donnees: null };
        const rp = plan.reperes || {};
        const l = [];
        if (rp.observee) l.push(`Allure observée : ${fmtAllure(rp.observee.allureSecKm)} (${fmtKm(rp.observee.distanceM)} en ${fmtTemps(rp.observee.tempsS)}).`);
        if (rp.objectif) l.push(`Allure d’objectif : ${fmtAllure(rp.objectif.allureSecKm)} pour ${fmtKm(rp.objectif.distanceM)} en ${fmtTemps(rp.objectif.tempsS)}.`);
        const s = toutesSeances(plan).find((x) => x.date >= auj && x.type !== 'competition');
        const ref = s ? allureReference(plan, s) : null;
        if (ref) l.push(`Prochaine séance : ${ref.libelle}, ${fmtAllure(ref.minSecKm)} à ${fmtAllure(ref.maxSecKm)}${ref.statut === 'validee' ? '' : ' (repère indicatif, non validé par un coach)'}.`);
        if (!l.length) l.push('Tu n’as pas de chrono de référence : tes séances se suivent en durée et en effort perçu.');
        return { texte: l.join(' '), donnees: null };
      }
      case 'seance': {
        if (!plan) return { texte: 'Crée d’abord ton plan pour que je t’explique tes séances.', donnees: { lien: '#/objectif' } };
        const s = toutesSeances(plan).find((x) => x.date >= auj);
        if (!s) return { texte: 'Plus aucune séance prévue dans ce plan.', donnees: null };
        if (/change|modifi|recalc|ajuste/.test(n) && demandeExplication(n)) {
          return { texte: 'Chaque modification de ton plan est gardée dans l’historique des versions : la date, qui l’a faite, le motif, et les séances avant et après. Les changements automatiques (recalcul des semaines à venir, déplacement, course ajoutée) y apparaissent avec leur raison, et chacun peut être annulé.', donnees: { lien: '#/entrainement' } };
        }
        if (demandeExplication(n)) {
          const explique = /\bplan\b/.test(n) && !/seance/.test(n) ? expliquerPlan(plan, auj) : expliquerSeance(plan, s);
          return { texte: `${explique}${u.profil?.effortSuspendu ? ' Tes recommandations d’effort sont suspendues : reste sur du très facile ou du repos.' : ''} ${AVERTISSEMENT_PLAN}`, donnees: { lien: `#/entrainement/seance/${s.id}` } };
        }
        const but = s.cle && SEANCES_CLES[s.cle]?.but;
        const sem = plan.semaines.find((w) => w.seances.includes(s));
        const t = typeSeance(s.type);
        return { texte: `Prochaine séance le ${dateEnClair(s.date)} : ${s.libelle || t.libelle}, environ ${s.dureeMin || '?'} min au total. ${but || t.conseil}${sem?.but ? ` But de la semaine : ${sem.but.toLowerCase()}.` : ''}${u.profil?.effortSuspendu ? ' Tes recommandations d’effort sont suspendues : reste sur du très facile ou du repos.' : ''}`, donnees: { lien: `#/entrainement/seance/${encodeURIComponent(s.id)}` } };
      }
      case 'coach': return { texte: `Je suis Alex, l’assistant IA gratuit de BENEX ATHLETIC : je ne suis pas un coach humain. Le coaching BENEX ATHLETIC payant (Coaching humain personnalisé 35 $, Plan 49 $, Suivi avancé 109 $ ou Complet 199 $ CA par mois, taxes applicables en sus ; contenus à confirmer) te donne accès à un coach humain qui consulte ton dossier, donne son avis, précise tes allures et valide ton plan.`, donnees: { lien: '#/coaching' } };
      case 'salutation': return { texte: `Salut ${u.nom.split(' ')[0]} ! Je peux t’aider à ajouter une course à ton plan, expliquer ta prochaine séance ou tes allures. Que veux-tu faire ?`, donnees: { choix: ['J’ai une course à ajouter', 'Ma prochaine séance', 'Mes allures'] } };
      default: {
        const connu = reponseConnaissance(texte);
        if (connu) return { texte: connu.texte, donnees: { connaissance: connu.id } };
        return { texte: 'Je n’ai pas bien compris. Je peux ajouter une course à ton plan (dis-moi la date, la distance et ton intention), expliquer ta prochaine séance ou tes allures, ou te présenter le coaching BENEX ATHLETIC.', donnees: { choix: ['J’ai une course à ajouter', 'Ma prochaine séance', 'Mes allures'] } };
      }
    }
  }

  // --- Mode IA (Claude) -----------------------------------------------------------------------
  async function repondreIA(u, texte) {
    const { default: Anthropic } = await import('@anthropic-ai/sdk');
    const { betaTool } = await import('@anthropic-ai/sdk/helpers/beta/json-schema');
    const client = new Anthropic({ apiKey: conf.ia.cle, ...(conf.ia.baseUrl ? { baseURL: conf.ia.baseUrl } : {}), maxRetries: 1, timeout: 60000 });
    const plan = planActif(u.id);
    const auj = dateDansFuseau(h.maintenant(), fuseauDe(u));
    let donnees = null;
    const outils = [
      betaTool({
        name: 'lire_contexte', description: 'Lit le plan actif de l’athlète : objectif, semaine en cours, prochaines séances, repères d’allure, courses, séances à réévaluer et statut de coaching.',
        inputSchema: { type: 'object', properties: {}, additionalProperties: false },
        run: () => JSON.stringify(plan ? {
          aujourdhui: auj, objectif: objectif(plan.objectif)?.libelle, version: plan.version, debut: plan.debut, fin: plan.fin,
          validation: plan.validation?.statut === 'validee' ? `validé par ${plan.validation.par}` : 'plan IA actif, non validé par un coach',
          reperes: plan.reperes, jours: plan.questionnaire?.jours, creneaux: plan.questionnaire?.creneaux,
          prochainesSeances: toutesSeances(plan).filter((s) => s.date >= auj && s.date <= ajouterJours(auj, 14)).map((s) => ({ date: s.date, seance: s.libelle || s.type, dureeMin: s.dureeMin, but: s.cle ? SEANCES_CLES[s.cle]?.but : null })),
          courses: plan.courses, aReevaluer: (plan.retirees || []).filter((x) => x.statut === 'a_reevaluer').map((x) => ({ seance: x.seance.libelle || x.seance.type, date: x.dateOrigine })),
          effortSuspendu: !!u.profil?.effortSuspendu,
        } : { plan: null, aujourdhui: auj }),
      }),
      betaTool({
        name: 'preparer_ajout_course',
        description: 'Calcule avec le moteur BENEX ATHLETIC l’aperçu d’un ajout de course (affûtage de 14 jours, quota de sorties, reprise). Ne modifie rien : l’athlète confirme ensuite dans l’application. Appelle-le seulement quand date exacte, distance, intention et priorité sont connues.',
        inputSchema: {
          type: 'object', additionalProperties: false, required: ['date', 'distance_m', 'intention', 'priorite'],
          properties: {
            nom: { type: 'string', description: 'Nom de la course' }, date: { type: 'string', description: 'Date exacte AAAA-MM-JJ' },
            distance_m: { type: 'number', description: 'Distance en mètres' }, intention: { type: 'string', enum: ['finir', 'chrono'] },
            temps_vise_s: { type: 'number', description: 'Chrono visé en secondes si intention = chrono' },
            priorite: { type: 'string', enum: ['principal', 'test', 'club'] }, fuseau: { type: 'string', description: 'Fuseau IANA de l’épreuve si différent' },
          },
        },
        run: (x) => {
          if (!plan) return 'Aucun plan actif : invite l’athlète à créer son plan.';
          const r2 = apercuCourse(u, plan, { nom: x.nom, date: x.date, distanceM: x.distance_m, intention: x.intention, tempsVise: x.temps_vise_s, type: x.priorite, fuseau: x.fuseau });
          if (r2.erreurs) return `Informations à préciser : ${Object.values(r2.erreurs).join(' ')}`;
          if (r2.refus) return `Ajout impossible : ${r2.refus}`;
          donnees = { proposition: proposition(r2) };
          const a = r2.apercu;
          return JSON.stringify({ preavis: a.preavis.message, alertes: a.alertes, conflits: a.conflits.map((c) => ({ message: c.message, options: c.options.map((o) => o.libelle) })), seancesModifiees: a.changements.slice(0, 12), semaines: a.semaines, aReevaluer: a.retirees.length, consigne: 'Explique l’aperçu en 3 à 5 phrases. L’athlète le confirme lui-même dans la carte affichée sous ton message.' });
        },
      }),
      betaTool({
        name: 'consulter_connaissance', description: 'Renvoie les repères BENEX ATHLETIC de course à pied (échauffement, progression, récupération, hydratation, alimentation, sortie longue, débutant, affûtage). Appelle-le avant de donner un conseil général. ' + AVERTISSEMENT,
        inputSchema: { type: 'object', additionalProperties: false, required: ['sujet'], properties: { sujet: { type: 'string', description: 'Sujet ou question de l’athlète, en quelques mots' } } },
        run: (x) => { const t = trouverConnaissance(x.sujet, 3); return t.length ? JSON.stringify({ avertissement: AVERTISSEMENT, repères: t.map((e) => ({ titre: e.titre, contenu: e.reponse })) }) : JSON.stringify({ repères: [], sujets: indexConnaissance().map((e) => e.titre), consigne: 'Aucun repère pour ce sujet : dis-le, n’improvise pas.' }); },
      }),
      betaTool({
        name: 'signaler_douleur', description: 'À appeler si l’athlète signale une douleur inhabituelle ou un malaise : suspend les recommandations d’effort.',
        inputSchema: { type: 'object', additionalProperties: false, required: ['urgence'], properties: { urgence: { type: 'boolean', description: 'Vrai si malaise, douleur thoracique, essoufflement anormal' } } },
        run: (x) => { suspendreEffort(u, x.urgence ? 'Malaise signalé à l’assistant' : 'Douleur signalée à l’assistant'); donnees = { sante: x.urgence ? 'urgence' : 'douleur', lien: '#/recuperation' }; return 'Recommandations d’effort suspendues. Oriente vers un professionnel (Info-Santé 811, 911 en urgence), sans diagnostic.'; },
      }),
    ];
    // Minimisation : 12 derniers messages au plus, coordonnées retirées (le texte d'origine reste chez BENEX ATHLETIC), aucun identifiant.
    const historique = base.all('SELECT role, contenu FROM assistant_messages WHERE utilisateur_id = ? ORDER BY cree_le DESC, rowid DESC LIMIT 12', u.id).reverse()
      .map((m) => ({ role: m.role === 'athlete' ? 'user' : 'assistant', content: caviarder(m.contenu).texte }));
    while (historique.length && historique[0].role !== 'user') historique.shift();
    // Plafond de coût : réservation du coût maximal AVANT l'appel (lève ErreurBudgetIA : le mode règles répond).
    const messages = [...historique, { role: 'user', content: caviarder(texte).texte }];
    const caracteres = SYSTEME.length + JSON.stringify(outils.map((o) => ({ n: o.name, d: o.description, s: o.input_schema || o.inputSchema }))).length + JSON.stringify(messages).length;
    const ticket = budget.reserver(u.id, coutMaximal(conf.ia, caracteres));
    const cumul = { entree: 0, sortie: 0 };
    let final = null;
    try {
      const runner = client.beta.messages.toolRunner({
        model: conf.ia.modele, max_tokens: conf.ia.maxJetonsSortie, system: SYSTEME, tools: outils, max_iterations: conf.ia.maxIterations,
        messages,
        output_config: { effort: conf.ia.effort },
        betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default',
      });
      for await (const m of runner) {
        const us = m.usage || {};
        cumul.entree += (us.input_tokens || 0) + (us.cache_creation_input_tokens || 0) + (us.cache_read_input_tokens || 0);
        cumul.sortie += us.output_tokens || 0;
        final = m;
      }
    } catch (e) {
      budget.regler(ticket, null); // usage inconnu : le maximum réservé est compté
      throw e;
    }
    budget.regler(ticket, cumul);
    if (!final) throw new Error('Réponse IA vide.');
    if (final.stop_reason === 'refusal') return { texte: 'Je ne peux pas répondre à cette demande. Je peux t’aider sur ton plan, tes séances ou une course à ajouter.', donnees: null };
    const t = final.content.filter((b) => b.type === 'text').map((b) => b.text).join('\n').trim();
    return { texte: t || 'Je n’ai pas de réponse à proposer.', donnees };
  }

  // --- Routes ---------------------------------------------------------------------------------
  r.get('/api/assistant', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return {
      mode: modeIA() ? 'ia' : 'regles',
      plafondAtteint: modeIA() ? budget.etat().epuise : false,
      consentementRequis: modeIA() && !u.profil?.consentementIA,
      messages: base.all('SELECT * FROM assistant_messages WHERE utilisateur_id = ? ORDER BY cree_le, rowid LIMIT 200', u.id).map(messagePublic),
    };
  });

  /** Suivi du coût IA du mois (administrateurs). Aucun secret. */
  r.get('/api/admin/ia', (ctx) => { h.exigerRole(ctx, 'admin'); return budget.etat(); });

  r.post('/api/assistant/consentement', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const profil = { ...u.profil, consentementIA: b.accepte === true ? { le: h.maintenant() } : null };
    base.run('UPDATE utilisateurs SET profil = ? WHERE id = ?', JSON.stringify(profil), u.id);
    return { ok: true };
  });

  r.post('/api/assistant/messages', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req);
    const texte = String(b.texte || '').trim().slice(0, 1000);
    if (!texte) throw erreur(400, 'champs_invalides', 'Écris un message.');
    const cle = /^[A-Za-z0-9_-]{8,80}$/.test(String(b.cle || '')) ? String(b.cle) : null;
    if (cle) {
      const deja = base.get("SELECT * FROM assistant_messages WHERE utilisateur_id = ? AND cle = ? AND role = 'athlete'", u.id, cle);
      if (deja) {
        const rep = base.get("SELECT * FROM assistant_messages WHERE utilisateur_id = ? AND role = 'assistant' AND cle = ?", u.id, `${cle}-r`);
        return { messages: [messagePublic(deja), ...(rep ? [messagePublic(rep)] : [])], rejoue: true };
      }
    }
    let mode = modeIA() && u.profil?.consentementIA ? 'ia' : 'regles';
    if (modeIA() && !u.profil?.consentementIA && !b.sansIA) throw erreur(403, 'consentement_requis', 'Accepte d’abord l’envoi de tes messages au service d’IA, ou continue avec le mode règles.');
    const idA = h.id();
    base.run('INSERT INTO assistant_messages (id, utilisateur_id, role, mode, contenu, donnees, cle, cree_le) VALUES (?, ?, ?, ?, ?, NULL, ?, ?)', idA, u.id, 'athlete', mode, texte, cle, h.maintenant());
    let rep;
    // Garde-fou santé avant tout appel à l'IA : la suspension ne dépend pas du modèle.
    const n = normaliser(texte);
    const sante = analyserMessage(n, { aujourdhui: dateDansFuseau(h.maintenant(), fuseauDe(u)) }).intention;
    if (mode === 'ia' && !['urgence', 'douleur'].includes(sante)) {
      try { rep = await repondreIA(u, texte); } catch (e) {
        rep = repondreRegles(u, texte);
        if (e instanceof ErreurBudgetIA) {
          rep.texte = e.code === 'membre'
            ? `Tu as atteint ta limite de réponses IA pour ce mois (${conf.ia.maxAppelsMembreMois}) : réponse du mode règles. ${rep.texte}`
            : `Le plafond mensuel de l’assistant IA est atteint : réponse du mode règles, l’IA revient le mois prochain. ${rep.texte}`;
        } else {
          h.journal.error?.('[assistant IA indisponible]', e.message);
          rep.texte = `L’IA est indisponible pour le moment : réponse du mode règles. ${rep.texte}`;
        }
        mode = 'regles';
      }
    } else { rep = repondreRegles(u, texte); mode = 'regles'; }
    const idR = h.id();
    base.run('INSERT INTO assistant_messages (id, utilisateur_id, role, mode, contenu, donnees, cle, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      idR, u.id, 'assistant', mode, rep.texte, rep.donnees ? JSON.stringify(rep.donnees) : null, cle ? `${cle}-r` : null, h.maintenant() + 1);
    return { messages: [idA, idR].map((id) => messagePublic(base.get('SELECT * FROM assistant_messages WHERE id = ?', id))) };
  });

  r.delete('/api/assistant', (ctx) => {
    const u = h.exigerConnexion(ctx);
    base.run('DELETE FROM assistant_messages WHERE utilisateur_id = ?', u.id);
    return { ok: true };
  });
}
