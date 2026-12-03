// Entraînement : saison (52 semaines, phases, dates clés), semaine détaillée, courses, séances à
// réévaluer, demandes en attente d'Alex, historique des versions et annulation ciblée.

import { api } from '../api.mjs';
import { etat, chargerPlan, chargerActivites, aujourdhui } from '../etat.mjs';
import { entete, icone, esc, confirmer, toast, visuel, COULEURS_SEANCE, banniere } from '../ui.mjs';
import { objectif, statutSeance, toutesSeances, STATUTS_COURSE } from '../../../shared/plan.mjs';
import { libellePhase } from '../../../shared/bibliotheque.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { ajouterJours, joursEntre, JOURS } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';
import { suiviPlan } from '../../../shared/sur-mesure.mjs';

const ETATS = {
  realisee: ['Réalisée', 'ok'], manquee: ['Manquée', 'erreur'], prevue: ['Prévue', ''], retiree: ['Retirée', 'info'],
  a_confirmer: ['À confirmer', 'alerte'], abandon: ['Abandon', 'erreur'], non_partant: ['Non-partant', 'erreur'], annulee: ['Annulée', 'info'],
};
const SEMAINES_DETAILLEES = 4;

/** Statut du plan : « Plan IA actif », « Validé par Alex » ou modifié depuis la validation. */
export function etiquettePlan(plan, meta) {
  const v = plan.validation || {};
  if (v.statut === 'validee') return `<span class="etiquette ok">✓ Validé par ${esc(v.par)}</span>`;
  if (meta?.coaching?.statut === 'actif') return `<span class="etiquette alerte">En attente de validation par ${esc(meta.coachNom)}</span>`;
  if (v.statut === 'modifie_depuis') return `<span class="etiquette info">Plan IA actif · modifié depuis la validation de ${esc(v.precedente?.par || 'Alex')}</span>`;
  return '<span class="etiquette info">Plan IA actif</span>';
}

export function ligneSeance(s, acts, auj) {
  const t = typeSeance(s.type);
  const st = statutSeance(s, acts, auj);
  const [lib, cls] = ETATS[st.statut] || ETATS.prevue;
  const course = s.type === 'competition';
  const sousTitre = course
    ? `${F.distance(s.params?.distanceM || 0)}${s.dureeCourseEstimeeS ? ` · environ ${Math.round(s.dureeCourseEstimeeS / 60)} min de course` : ''}${s.dateAConfirmer ? ' · date à confirmer' : ''}`
    : `${s.dureeMin ? `${s.dureeMin} min au total` : ''} · effort ${esc(t.effort)}`;
  const lien = course && !s.dateAConfirmer ? `#/entrainement/course/${encodeURIComponent(s.id)}` : `#/entrainement/seance/${encodeURIComponent(s.id)}`;
  return `<a class="seance ${st.statut}" style="--couleur:${COULEURS_SEANCE[s.type]}" href="${lien}">
    <div class="date"><div class="j">${JOURS[(new Date(`${s.date}T12:00:00Z`).getUTCDay() + 6) % 7].slice(0, 3)}</div><div class="n">${Number(s.date.slice(8))}</div></div>
    <div class="flex1"><div class="t">${esc(s.libelle || t.libelle)}</div><div class="doux petit">${sousTitre}</div>
      <div class="puces" style="margin-top:4px"><span class="etiquette ${cls}">${lib}</span>${course && s.objectifPrincipal ? '<span class="etiquette">Objectif principal</span>' : ''}${course && s.course?.type === 'test' ? '<span class="etiquette">Course test</span>' : ''}${course && s.course?.type === 'club' ? '<span class="etiquette">Sortie de club</span>' : ''}${s.deplaceeDe ? `<span class="etiquette info">Déplacée du ${F.jourIso(s.deplaceeDe)}</span>` : ''}${s.ajustement ? '<span class="etiquette info">Ajustée au créneau</span>' : ''}${s.depasse ? '<span class="etiquette alerte">Dépasse le créneau</span>' : ''}${s.date === auj ? '<span class="etiquette">Aujourd’hui</span>' : ''}</div></div>
    ${icone('chevron', 'chevron')}</a>`;
}

/** Bandeau des phases de la saison, semaine courante repérée. */
function saison(plan, idxCourant) {
  const blocs = [];
  for (const s of plan.semaines) {
    const ph = s.phase === 'recuperation' && blocs.length ? blocs.at(-1).phase : s.phase;
    if (!blocs.length || blocs.at(-1).phase !== ph) blocs.push({ phase: ph, de: s.numero, a: s.numero }); else blocs.at(-1).a = s.numero;
  }
  const courses = toutesSeances(plan).filter((s) => s.type === 'competition' && s.resultat?.statut !== 'annulee');
  return `<div class="phases" aria-label="Phases de la saison">${blocs.map((x) => `<span class="phase ${x.phase}" style="flex:${x.a - x.de + 1}">${esc(libellePhase(x.phase))}<small>S${x.de}–${x.a}</small></span>`).join('')}</div>
    <div class="frise" aria-hidden="true">${plan.semaines.map((s, i) => `<i class="${s.phase} ${i === idxCourant ? 'courante' : ''} ${s.seances.some((x) => x.type === 'competition') ? 'course' : ''}" title="Semaine ${s.numero}"></i>`).join('')}</div>
    ${courses.length ? `<ul class="petit pile" style="margin:8px 0 0 18px">${courses.map((c) => `<li><strong>${esc(c.libelle || 'Course')}</strong> · ${c.dateAConfirmer ? 'semaine 52, date à confirmer' : F.jourIso(c.date)}${c.objectifPrincipal ? ' · objectif principal' : ''}</li>`).join('')}</ul>` : ''}`;
}

export default async function vue() {
  const [plan, acts] = await Promise.all([chargerPlan({ forcer: true }), chargerActivites().catch(() => [])]);
  const meta = etat.planMeta || {};
  const auj = aujourdhui();
  const coachNom = meta.coachNom || etat.config?.coachNom || 'Alex';
  const tuiles = `<nav class="raccourcis" aria-label="Accès rapides">
    <a class="raccourci" href="#/seances">${icone('courir')}Séances guidées</a>
    <a class="raccourci" href="#/recuperation">${icone('sante')}Force, mobilité, récupération</a>
    <a class="raccourci" href="#/plan-course">${icone('montre')}Plan de course</a>
    <a class="raccourci" href="#/objectif">${icone('drapeau')}${plan ? 'Changer d’objectif' : 'Objectif'}</a></nav>`;

  if (!plan) {
    return {
      html: `${banniere({ photo: 'piste', teinte: 'aube', surtitre: 'Entraînement', titre: 'Ton plan sur mesure', texte: 'Un objectif, ta semaine, ton niveau : RUNAX construit chaque séance.' })}<div class="contenu">
        ${visuel('sans-plan', '<h3>Pas encore de plan</h3><p>Quelques questions sur ton objectif, ta pratique et ta semaine : ton plan est prêt aussitôt, avec la première séance sur l’Accueil.</p><a class="btn" href="#/objectif">Créer mon plan</a>', { hauteur: 340, position: 'center 20%' })}
        ${tuiles}</div>`,
    };
  }

  let semaineIdx = Math.max(0, Math.min(plan.semaines.length - 1, Math.floor(joursEntre(plan.debut, auj) / 7)));
  const idxCourant = semaineIdx;
  const toutes = toutesSeances(plan);
  const total = toutes.filter((s) => s.date <= auj).length;
  const faites = toutes.filter((s) => statutSeance(s, acts, auj).statut === 'realisee').length;
  const aConfirmer = toutes.filter((s) => s.type === 'competition' && statutSeance(s, acts, auj).statut === 'a_confirmer');
  const aReevaluer = (plan.retirees || []).filter((r) => r.statut === 'a_reevaluer');
  const bilans = (plan.courses || []).filter((c) => c.statut === 'terminee' && !c.bilan);
  // Propositions « sur mesure » : performance récente, jour souvent manqué, séances plus dures que visé.
  const sm = suiviPlan(plan, acts, auj);
  const nbProp = (sm.performance ? 1 : 0) + (sm.jours.suggestion ? 1 : 0) + (sm.ressenti.some((g) => g.constat === 'plus-dur' && g.notees >= 2) ? 1 : 0);
  const pct = sm.assiduite.assiduite == null ? null : Math.round(sm.assiduite.assiduite * 100);
  const carteSuivi = `<a class="carte-suivi" href="#/plan/suivi">${icone('progression')}<span class="flex1"><strong>Mon suivi sur mesure</strong><br>
    <span class="petit">${pct != null ? `Assiduité ${pct} % sur 6 semaines · ` : ''}${nbProp ? `${nbProp} proposition${nbProp > 1 ? 's' : ''} pour toi` : 'ressenti, jours, repères d’allure'}</span></span>${nbProp ? `<span class="etiquette alerte">${nbProp}</span>` : ''}${icone('chevron')}</a>`;

  function semaine() {
    const sem = plan.semaines[semaineIdx];
    const previsionnel = semaineIdx > idxCourant + SEMAINES_DETAILLEES - 1;
    const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = ajouterJours(sem.debut, i);
      const s = sem.seances.filter((x) => x.date === d);
      return s.length ? s.map((x) => ligneSeance(x, acts, auj)).join('')
        : `<div class="seance repos"><div class="date"><div class="j">${JOURS[i].slice(0, 3)}</div><div class="n">${Number(d.slice(8))}</div></div><div class="flex1"><div class="t" style="color:var(--doux)">Repos</div><div class="doux petit">${d === auj ? 'Aujourd’hui · ' : ''}Récupération, marche ou mobilité légère si tu en as envie.</div></div></div>`;
    }).join('');
    const course = sem.seances.find((x) => x.type === 'competition');
    return `<div class="ligne espace"><button class="btn-icone" data-sem="-1" aria-label="Semaine précédente" ${semaineIdx === 0 ? 'disabled' : ''}>${icone('retour')}</button>
      <div style="text-align:center"><strong>Semaine ${sem.numero} sur ${plan.semaines.length}</strong><br><span class="doux petit">${esc(libellePhase(sem.phase))} · ${sem.seances.length} sortie${sem.seances.length > 1 ? 's' : ''} · ${sem.volumeMin} min d’entraînement${course?.dureeCourseEstimeeS ? ` + course (~${Math.round(course.dureeCourseEstimeeS / 60)} min)` : ''}</span>${sem.but ? `<br><span class="petit">${esc(sem.but)}</span>` : ''}</div>
      <button class="btn-icone" data-sem="1" aria-label="Semaine suivante" ${semaineIdx >= plan.semaines.length - 1 ? 'disabled' : ''}>${icone('chevron')}</button></div>
      ${sem.recalcul ? `<p class="message alerte petit"><strong>Recalculée par RUNAX le ${F.jourIso(sem.recalcul.le)}.</strong> ${esc(sem.recalcul.motif)}</p>` : ''}
      ${previsionnel ? '<p class="message info petit">Semaine prévisionnelle : chaque semaine, RUNAX la recalcule selon les séances réellement faites (jamais de séance ajoutée pour compenser).</p>' : ''}
      <div class="semaine">${jours}</div>`;
  }

  const enAttente = (meta.enAttente || []).map((c) => `<li class="bloc pile"><div class="ligne espace"><strong>${esc(c.libelle)}</strong><span class="etiquette alerte">En attente de ${esc(coachNom)}</span></div>
    <p class="petit doux">${esc(c.motif || '')}</p><p class="tres-petit doux">Demandé le ${F.dateLongue(c.creeLe)} sur la version ${c.versionAvant}. ${esc(coachNom)} valide cette version exacte.</p></li>`).join('');

  return {
    html: `${banniere({ photo: 'piste', teinte: 'aube', surtitre: `Objectif · semaine ${idxCourant + 1} sur ${plan.semaines.length}`,
      titre: `${esc(objectif(plan.objectif)?.libelle)}${plan.objectifPrincipal?.tempsVise ? ` · ${F.dureeCourte(plan.objectifPrincipal.tempsVise * 1000)}` : ''}`,
      texte: `Du ${F.jourAnnee(plan.debut)} au ${F.jourAnnee(plan.fin)} · ${esc(libellePhase(plan.semaines[idxCourant]?.phase))}`,
      actions: `<a class="btn-icone" href="#/assistant" aria-label="Parler à l’assistant">${icone('commentaire')}</a>` })}
    <div class="contenu">
      <section class="heros">
        <p class="tres-petit">Version ${plan.version} du plan</p>
        <div class="puces" style="margin:6px 0">${etiquettePlan(plan, meta)}${plan.forme || plan.reperes?.objectif ? '<span class="etiquette">Repère indicatif</span>' : '<span class="etiquette">Durée et effort perçu</span>'}</div>
        <div class="progres"><i style="width:${total ? Math.round((faites / Math.max(1, total)) * 100) : 0}%"></i></div>
        <p class="petit">${faites} séance${faites > 1 ? 's' : ''} réalisée${faites > 1 ? 's' : ''} sur ${total} prévue${total > 1 ? 's' : ''} jusqu’ici</p>
        ${plan.recalcul ? `<p class="petit doux">Dernier bilan automatique (${F.jourIso(plan.recalcul.le)}) : ${esc(plan.recalcul.motif)}</p>` : ''}
        ${plan.validation?.statut === 'validee' && plan.validation.commentaire ? `<p class="message ok petit"><strong>${esc(plan.validation.par)} · coach</strong> « ${esc(plan.validation.commentaire)} »</p>` : ''}
        ${etat.moi.profil?.effortSuspendu ? `<p class="message alerte petit"><strong>Recommandations d’effort suspendues.</strong> Tu as signalé une douleur ou un malaise. Demande l’avis d’un professionnel de santé (Info-Santé 811 au Québec ; 911 en cas d’urgence). <button class="btn contour petit" data-action="reprendre-effort" style="margin-top:6px">Tout va bien : reprendre</button></p>` : ''}
        <div class="boutons" style="margin-top:10px"><a class="btn" href="#/entrainement/course">${icone('drapeau')}Ajouter une compétition</a><a class="btn contour" href="#/assistant">Parler à l’assistant</a><a class="btn contour" href="#/coaching">Coaching avec ${esc(coachNom)}</a></div>
      </section>
      ${carteSuivi}
      ${aConfirmer.length ? `<section class="bloc pile"><h2 class="section">Course à confirmer</h2>${aConfirmer.map((s) => `<p class="petit">${esc(s.libelle || 'Course')} du ${F.jourIso(s.date)} : rattache ta sortie ou indique ton résultat (terminée, abandon, non-partant).</p><a class="btn petit" href="#/entrainement/course/${encodeURIComponent(s.id)}">Confirmer le résultat</a>`).join('')}</section>` : ''}
      ${bilans.length ? `<section class="bloc pile"><h2 class="section">Bilan après la course</h2>${bilans.map((c) => `<p class="petit">${esc(c.nom)} : comment te sens-tu ? Le bilan sert à replacer les séances retirées.</p><a class="btn petit" href="#/entrainement/course/${encodeURIComponent(c.id)}">Faire le bilan</a>`).join('')}</section>` : ''}
      ${enAttente ? `<section class="pile"><h2 class="section">Demandes envoyées à ${esc(coachNom)}</h2><ul class="pile">${enAttente}</ul></section>` : ''}
      ${aReevaluer.length ? `<section class="bloc pile"><h2 class="section">À réévaluer</h2><p class="petit doux">Séances retirées de la fenêtre d’affûtage. Après la course et ton bilan, RUNAX propose de les replacer, les raccourcir ou les laisser.</p>
        <ul class="pile">${aReevaluer.map((r) => `<li class="ligne espace"><span>${esc(r.seance.libelle || typeSeance(r.seance.type)?.libelle)}<br><span class="tres-petit doux">Prévue le ${F.jourIso(r.dateOrigine)} · ${esc(r.raison)}</span></span><span class="etiquette info">À réévaluer</span></li>`).join('')}</ul></section>` : ''}
      <section class="bloc"><h2 class="section">Ta saison</h2>${saison(plan, idxCourant)}</section>
      <section class="bloc" data-semaine>${semaine()}</section>
      <details class="bloc"><summary><strong>Pourquoi ce plan ?</strong></summary><ul style="margin:10px 0 0 18px" class="petit">${plan.hypotheses.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
        <p class="petit doux" style="margin-top:8px">Règles ${esc(plan.regles)}${plan.bibliotheque ? ` · ${esc(plan.bibliotheque.mention)}` : ''}</p></details>
      <details class="bloc" data-historique><summary><strong>Historique des versions</strong></summary><div class="pile" data-histo style="margin-top:10px"><p class="petit doux">Chargement…</p></div></details>
      ${tuiles}
      <button class="btn danger" data-action="arreter">Arrêter ce plan</button>
    </div>`,
    apres(r) {
      r.querySelector('[data-historique]').addEventListener('toggle', async (e) => {
        if (!e.target.open) return;
        const zone = r.querySelector('[data-histo]');
        try {
          const { changements } = await api('/api/plan/historique');
          zone.innerHTML = changements.map((c) => `<div class="bloc pile"><div class="ligne espace"><strong>${esc(c.libelle)}</strong><span class="tres-petit doux">${c.versionApres ? `v${c.versionAvant} → v${c.versionApres}` : `sur v${c.versionAvant}`}</span></div>
            <p class="tres-petit doux">${F.dateHeure(c.creeLe)} · ${esc(c.auteur.nom)} (${{ athlete: 'toi', assistant: 'via l’assistant', coach: 'coach', systeme: 'recalcul automatique' }[c.auteur.role] || c.auteur.role})${c.statut !== 'applique' ? ` · ${{ en_attente_coach: 'en attente', refuse: 'refusé', perime: 'périmé', annule: 'annulé' }[c.statut] || c.statut}` : ''}</p>
            ${c.motif ? `<p class="petit">${esc(c.motif)}</p>` : ''}${c.commentaire ? `<p class="petit">« ${esc(c.commentaire)} »</p>` : ''}
            ${c.changements.length ? `<details><summary class="petit">${c.changements.length} séance(s) concernée(s)</summary><ul class="tres-petit" style="margin-left:16px">${c.changements.map((x) => `<li>${F.jourIso(x.date)} : ${esc(x.avant || 'Repos')} → ${esc(x.apres || 'Repos')} · ${esc(x.motif)}</li>`).join('')}</ul></details>` : ''}
            ${c.statut === 'applique' && ['ajout_course', 'reevaluation', 'deplacement', 'ajustement', 'recalcul'].includes(c.type) ? `<button class="btn contour petit" data-annuler-changement="${c.id}">Annuler cet ajustement (séances à venir)</button>` : ''}</div>`).join('') || '<p class="petit doux">Aucun changement.</p>';
        } catch (err) { zone.innerHTML = `<p class="message erreur">${esc(err.message)}</p>`; }
      });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sem]');
        if (b && !b.disabled) { semaineIdx += Number(b.dataset.sem); r.querySelector('[data-semaine]').innerHTML = semaine(); return; }
        const ann = e.target.closest('[data-annuler-changement]');
        if (ann) {
          if (!(await confirmer('Annuler cet ajustement ?', 'Les séances à venir reviennent à leur version d’avant. Les séances passées et réalisées ne changent pas.', { oui: 'Annuler l’ajustement' }))) return;
          ann.disabled = true;
          try {
            const res = await api(`/api/plan/changements/${ann.dataset.annulerChangement}/annuler`, { methode: 'POST', corps: { versionAttendue: plan.version, cle: `annul-${ann.dataset.annulerChangement}-${plan.version}` } });
            toast(res.enAttente ? `Demande envoyée à ${coachNom}.` : 'Ajustement annulé sur les séances à venir.');
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          } catch (err) { toast(err.message, 'erreur'); ann.disabled = false; }
          return;
        }
        if (e.target.closest('[data-action=reprendre-effort]')) {
          if (!(await confirmer('Reprendre les recommandations d’effort ?', 'Fais-le seulement si la douleur ou le malaise a disparu, ou après l’avis d’un professionnel de santé.', { oui: 'Reprendre' }))) return;
          await api('/api/profil', { methode: 'PUT', corps: { profil: { effortSuspendu: false } } });
          etat.moi.profil = { ...etat.moi.profil, effortSuspendu: null };
          toast('Recommandations d’effort reprises.');
          window.dispatchEvent(new HashChangeEvent('hashchange'));
          return;
        }
        if (e.target.closest('[data-action=arreter]')) {
          if (!(await confirmer('Arrêter ce plan ?', 'Il sera archivé. Tes sorties restent dans ton historique.', { oui: 'Arrêter le plan', danger: true }))) return;
          try { await api('/api/plan', { methode: 'DELETE' }); await chargerPlan({ forcer: true }); toast('Plan arrêté.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
        }
      });
    },
  };
}
