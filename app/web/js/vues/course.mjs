// « Ajouter une compétition » depuis le calendrier : formulaire, aperçu (jours, séances, volumes,
// motifs, conflits), confirmation unique (ou envoi à Alex en coaching). Puis, après l'épreuve :
// résultat (officiel, GPS rattaché, déclaré, abandon, non-partant), bilan et séances à réévaluer.
// Le chat utilise exactement les mêmes routes serveur.

import { api } from '../api.mjs';
import { etat, chargerPlan, chargerActivites, aujourdhui } from '../etat.mjs';
import { entete, esc, toast, erreursChamps, confirmer, icone } from '../ui.mjs';
import { toutesSeances, statutSeance, SOURCES_RESULTAT, STATUTS_COURSE } from '../../../shared/plan.mjs';
import { TYPES_COURSE, DISTANCES_COURSE, ACTIONS_REEVALUATION } from '../../../shared/replanification.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { lireTemps } from '../../../shared/forme.mjs';
import * as F from '../../../shared/format.mjs';

const tempsTexte = (s) => (s ? (s >= 3600 ? `${Math.floor(s / 3600)} h ${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}` : `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')}`) : '');

/** Aperçu commun au calendrier et au chat. */
export function blocApercu(a, { coachNom = 'Alex', validationCoach = false } = {}) {
  const lignesSemaines = a.semaines.map((s) => `<tr><td>S${s.numero}<br><span class="tres-petit doux">${F.jourIso(s.debut)}</span></td>
    <td>${s.avant.sorties} · ${s.avant.minutes} min</td><td><strong>${s.apres.sorties} · ${s.apres.minutes} min</strong>${s.apres.courseMin ? `<br><span class="tres-petit">+ course ~${s.apres.courseMin} min</span>` : ''}</td></tr>`).join('');
  return `<div class="pile">
    <p class="message ${a.preavis.complet ? 'info' : 'alerte'} petit">${esc(a.preavis.message)}</p>
    ${a.alertes.filter((x) => x !== a.preavis.message).map((x) => `<p class="message alerte petit">${esc(x)}</p>`).join('')}
    ${a.conflits.map((c) => `<div class="message erreur petit pile"><strong>${esc(c.message)}</strong>${c.options?.length ? `<div class="boutons">${c.options.map((o) => (o.course ? `<button class="btn contour petit" type="button" data-option='${esc(JSON.stringify(o.course))}'>${esc(o.libelle)}</button>` : o.id === 'changer_objectif' ? `<a class="btn contour petit" href="#/objectif">${esc(o.libelle)}</a>` : `<span class="petit">${esc(o.libelle)}</span>`)).join('')}</div>` : ''}</div>`).join('')}
    <section class="bloc"><h2 class="section">Volumes par semaine</h2><p class="tres-petit doux">Sorties · minutes d’entraînement. La course est comptée à part.</p>
      <table class="tableau"><thead><tr><th>Semaine</th><th>Avant</th><th>Après</th></tr></thead><tbody>${lignesSemaines}</tbody></table></section>
    <section class="bloc"><h2 class="section">Séances qui changent</h2>
      <ul class="pile petit">${a.changements.map((c) => `<li><strong>${F.jourIso(c.date)}</strong> · ${esc(c.avant || 'Repos')} → <strong>${esc(c.apres || 'Repos')}</strong><br><span class="doux">${esc(c.motif)}</span></li>`).join('')}</ul></section>
    ${a.retirees.length ? `<section class="bloc"><h2 class="section">À réévaluer après la course</h2><ul class="pile petit">${a.retirees.map((r) => `<li>${esc(r.libelle)} du ${F.jourIso(r.date)} · ${esc(r.raison)}</li>`).join('')}</ul><p class="tres-petit doux">Après ton bilan, RUNAX proposera de les replacer, les raccourcir ou les laisser.</p></section>` : ''}
    ${validationCoach ? `<p class="message info petit">Tu es suivi par ${esc(coachNom)} : la demande lui est envoyée et rien ne change avant sa validation de cette version exacte.</p>` : ''}
  </div>`;
}

export default async function vue({ id } = {}) {
  const plan = await chargerPlan({ forcer: true });
  if (!plan) return { html: `${entete('Compétition', { retour: '#/entrainement' })}<div class="contenu"><p class="message info">Crée d’abord ton plan.</p><a class="btn" href="#/objectif">Créer mon plan</a></div>` };
  return id ? vueCourse(plan, decodeURIComponent(id)) : vueAjout(plan);
}

function vueAjout(plan) {
  const fuseau = etat.moi.profil?.fuseau || Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Toronto';
  const coachNom = etat.planMeta?.coachNom || 'Alex';
  // Préremplissage depuis un événement (« Ajouter à mon plan ») ou un lien.
  const q = new URLSearchParams(location.hash.split('?')[1] || '');
  let course = {
    nom: q.get('nom') || '', date: q.get('date') || '', heure: q.get('heure') || '', fuseau,
    distanceM: Number(q.get('distance')) || 10000, type: ['principal', 'test', 'club'].includes(q.get('type')) ? q.get('type') : 'test', intention: 'finir', tempsVise: null,
  };
  let apercu = null, version = null, cle = null, validationCoach = false;

  const formulaire = () => `<form class="pile" novalidate data-form>
    <p class="doux">Déclare ta course : RUNAX calcule l’aperçu de ton plan avant tout changement. Signale-la au moins 14 jours avant pour un affûtage complet.</p>
    <div class="champ"><label for="cn">Nom de la course</label><input id="cn" name="nom" maxlength="80" required value="${esc(course.nom)}" placeholder="ex. 10 km de Montréal"></div>
    <div class="champ"><label for="cd">Date exacte</label><input id="cd" name="date" type="date" min="${aujourdhui()}" max="${plan.fin}" required value="${esc(course.date)}"></div>
    <div class="ligne" style="gap:10px"><div class="champ flex1"><label for="ch">Heure de départ (facultatif)</label><input id="ch" name="heure" type="time" value="${esc(course.heure)}"></div>
      <div class="champ flex1"><label for="cf">Fuseau de l’épreuve</label><input id="cf" name="fuseau" value="${esc(course.fuseau)}" list="fuseaux"><datalist id="fuseaux"><option value="America/Toronto"><option value="America/Montreal"><option value="America/Vancouver"><option value="Europe/Paris"><option value="UTC"></datalist></div></div>
    <fieldset class="champ" style="border:0" data-champ="distanceM"><legend class="label">Distance</legend><div class="puces">${DISTANCES_COURSE.map((d) => `<label class="puce"><input type="radio" name="distanceChoix" value="${d.m}" ${Number(course.distanceM) === d.m ? 'checked' : ''}>${d.libelle}</label>`).join('')}
      <label class="puce"><input type="radio" name="distanceChoix" value="autre" ${DISTANCES_COURSE.some((d) => d.m === Number(course.distanceM)) ? '' : 'checked'}>Autre</label></div>
      <input name="distanceAutre" type="number" inputmode="decimal" min="1" max="100" step="0.1" placeholder="km" aria-label="Autre distance en km" value="${DISTANCES_COURSE.some((d) => d.m === Number(course.distanceM)) ? '' : Number(course.distanceM) / 1000}" style="margin-top:6px;width:120px"></fieldset>
    <fieldset class="champ" style="border:0" data-champ="type"><legend class="label">Priorité</legend><div class="choix">${TYPES_COURSE.map((t) => `<label class="option"><input type="radio" name="type" value="${t.id}" ${course.type === t.id ? 'checked' : ''}><span><span class="t">${t.libelle}</span><br><span class="d">${t.resume}</span></span></label>`).join('')}</div></fieldset>
    <fieldset class="champ" style="border:0" data-champ="intention"><legend class="label">Intention</legend><div class="puces">
      <label class="puce"><input type="radio" name="intention" value="finir" ${course.intention !== 'chrono' ? 'checked' : ''}>Finir</label>
      <label class="puce"><input type="radio" name="intention" value="chrono" ${course.intention === 'chrono' ? 'checked' : ''}>Viser un chrono</label></div></fieldset>
    <div class="champ"><label for="ct">Chrono visé (si tu vises un chrono)</label><input id="ct" name="tempsVise" inputmode="numeric" placeholder="ex. 55:00" value="${course.tempsVise ? `${Math.floor(course.tempsVise / 60)}:${String(course.tempsVise % 60).padStart(2, '0')}` : ''}"></div>
    <p class="message erreur" data-general hidden></p>
    <div class="boutons commandes-bas"><button class="btn" type="submit">Voir l’aperçu</button><a class="btn contour" href="#/assistant">Le faire avec l’assistant</a></div></form>`;

  const ecranApercu = () => `<section class="pile">
    <div class="bloc"><h3>${esc(apercu.course.nom)}</h3><p class="petit">${F.jourIso(apercu.course.date)}${course.heure ? ` à ${esc(course.heure)}` : ''} · ${esc(course.fuseau)} · ${F.distance(apercu.course.distanceM)} · ${esc(TYPES_COURSE.find((t) => t.id === apercu.course.type).libelle)} · ${course.intention === 'chrono' ? `viser ${tempsTexte(course.tempsVise)}` : 'finir'}</p>
      <p class="petit doux">Durée estimée de la course : environ ${apercu.dureeCourseMin} min (hors échauffement).</p></div>
    ${blocApercu(apercu, { coachNom, validationCoach })}
    <p class="message erreur" data-general hidden></p>
    <div class="boutons commandes-bas"><button class="btn" data-confirmer ${apercu.conflits.length ? 'disabled' : ''}>${validationCoach ? `Envoyer à ${esc(coachNom)}` : 'Confirmer ce changement'}</button><button class="btn contour" data-modifier>Modifier la course</button></div>
    ${apercu.conflits.length ? '<p class="petit doux">Choisis une option réaliste ci-dessus, ou modifie la course.</p>' : ''}</section>`;

  return {
    html: `${entete('Ajouter une compétition', { retour: '#/entrainement' })}<div class="contenu" data-zone>${formulaire()}</div>`,
    apres(r) {
      const zone = r.querySelector('[data-zone]');
      async function calculer() {
        const res = await api('/api/plan/courses/apercu', { methode: 'POST', corps: { course } });
        apercu = res.apercu; version = res.version; validationCoach = res.validationCoach;
        cle = `course-${crypto.randomUUID()}`; // une clé par aperçu : un double clic n'applique qu'une fois
        zone.innerHTML = ecranApercu();
        window.scrollTo(0, 0);
      }
      zone.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const choix = f.get('distanceChoix');
        const t = String(f.get('tempsVise') || '').trim();
        course = {
          nom: String(f.get('nom') || '').trim(), date: f.get('date'), heure: f.get('heure') || '', fuseau: String(f.get('fuseau') || '').trim(),
          distanceM: choix === 'autre' ? Math.round(Number(f.get('distanceAutre')) * 1000) : Number(choix),
          type: f.get('type'), intention: f.get('intention'), tempsVise: t ? lireTemps(t) : null,
        };
        try { await calculer(); } catch (err) {
          erreursChamps(e.target, err.details || {});
          const g = e.target.querySelector('[data-general]'); g.textContent = err.message; g.hidden = false;
        }
      });
      zone.addEventListener('click', async (e) => {
        if (e.target.closest('[data-modifier]')) { zone.innerHTML = formulaire(); return; }
        const opt = e.target.closest('[data-option]');
        if (opt) { course = { ...course, ...JSON.parse(opt.dataset.option) }; try { await calculer(); } catch (err) { toast(err.message, 'erreur'); } return; }
        const b = e.target.closest('[data-confirmer]');
        if (!b) return;
        b.disabled = true;
        const g = zone.querySelector('[data-general]');
        try {
          const res = await api('/api/plan/courses', { methode: 'POST', corps: { course, versionAttendue: version, cle } });
          await chargerPlan({ forcer: true });
          toast(res.enAttente ? `Demande envoyée à ${coachNom} : rien ne change avant sa validation.` : 'Ton plan est ajusté autour de la course.');
          location.hash = '#/entrainement';
        } catch (err) {
          if (err.code === 'version_perimee') {
            g.textContent = 'Ton plan a changé depuis cet aperçu (séance enregistrée, validation d’Alex…). Voici l’aperçu recalculé : vérifie-le avant de confirmer.';
            g.hidden = false;
            try { await calculer(); const g2 = zone.querySelector('[data-general]'); g2.textContent = g.textContent; g2.hidden = false; } catch { /* le message reste affiché */ }
            return;
          }
          g.textContent = err.message; g.hidden = false; b.disabled = false;
        }
      });
    },
  };
}

async function vueCourse(plan, id) {
  const acts = await chargerActivites().catch(() => []);
  const s = toutesSeances(plan).find((x) => x.id === id && x.type === 'competition');
  if (!s) return { html: `${entete('Course', { retour: '#/entrainement' })}<div class="contenu"><p class="message erreur">Course introuvable.</p></div>` };
  const auj = aujourdhui();
  const st = statutSeance(s, acts, auj);
  const c = (plan.courses || []).find((x) => x.id === id) || null;
  const duJour = acts.filter((a) => a.jour === s.date && ['course', 'trail', 'piste'].includes(a.sport));
  const passee = s.date <= auj;
  const coachNom = etat.planMeta?.coachNom || 'Alex';
  const resultat = s.resultat;

  const blocResultat = resultat ? `<section class="bloc pile"><h2 class="section">Résultat</h2>
      <p><strong>${esc(STATUTS_COURSE[resultat.statut] || resultat.statut)}</strong>${resultat.tempsS ? ` · ${tempsTexte(resultat.tempsS)}` : ''}${resultat.source ? ` · ${esc(SOURCES_RESULTAT[resultat.source])}` : ''}</p>
      ${resultat.source === 'gps' ? '<p class="tres-petit doux">Chrono GPS : estimation personnelle, distincte d’un résultat officiel.</p>' : ''}
      ${resultat.chrono ? `<p class="tres-petit doux">Temps du chronométreur ${esc(resultat.chrono.chronometreur)} · dossard ${esc(resultat.chrono.dossard)}${resultat.chrono.rang ? ` · rang ${resultat.chrono.rang}` : ''}. <a href="#/competition/${esc(resultat.chrono.competitionId)}">Voir le classement</a></p>` : resultat.source === 'officiel' ? '<p class="tres-petit doux">Temps officiel saisi par toi d’après le résultat publié.</p>' : ''}</section>` : '';

  const formResultat = passee && !resultat ? `<form class="bloc pile" data-resultat novalidate><h2 class="section">Confirmer le résultat</h2>
      <p class="petit doux">La course n’est « réalisée » qu’après rattachement de ta sortie ou confirmation du résultat.${st.candidate ? ' Une sortie du même jour existe : rattache-la si c’est bien la course.' : ''}</p>
      <fieldset class="champ" style="border:0"><legend class="label">Issue</legend><div class="puces">
        <label class="puce"><input type="radio" name="statut" value="terminee" checked>Terminée</label><label class="puce"><input type="radio" name="statut" value="abandon">Abandon</label><label class="puce"><input type="radio" name="statut" value="non_partant">Non-partant</label></div></fieldset>
      <fieldset class="champ" style="border:0" data-source><legend class="label">Source du temps</legend><div class="choix">
        ${duJour.length ? duJour.map((a, i) => `<label class="option"><input type="radio" name="source" value="gps:${esc(a.id)}" ${i === 0 ? 'checked' : ''}><span><span class="t">Sortie GPS RUNAX · ${esc(a.titre)}</span><br><span class="d">${F.distance(a.distanceM || 0)} en ${F.dureeCourte(a.dureeMs || 0)} · estimation personnelle</span></span></label>`).join('') : ''}
        <label class="option"><input type="radio" name="source" value="officiel" ${duJour.length ? '' : 'checked'}><span><span class="t">Résultat officiel</span><br><span class="d">Temps publié par l’organisateur (puce ou chronométrage).</span></span></label>
        <label class="option"><input type="radio" name="source" value="declare"><span><span class="t">Temps déclaré</span><br><span class="d">Ton chrono personnel, sans sortie enregistrée.</span></span></label></div></fieldset>
      <div class="champ"><label for="rt">Temps (officiel ou déclaré)</label><input id="rt" name="tempsS" inputmode="numeric" placeholder="ex. 58:40"></div>
      <p class="message erreur" data-general hidden></p><button class="btn" type="submit">Enregistrer le résultat</button></form>` : '';

  const formBilan = resultat && c && !c.bilan ? `<form class="bloc pile" data-bilan novalidate><h2 class="section">Bilan rapide</h2>
      <div class="champ"><label for="br">Ressenti de l’effort (0 à 10)</label><input id="br" name="ressenti" type="range" min="0" max="10" value="6"></div>
      <fieldset class="champ" style="border:0"><legend class="label">Récupération</legend><div class="puces">
        <label class="puce"><input type="radio" name="recuperation" value="bonne" checked>Bonne</label><label class="puce"><input type="radio" name="recuperation" value="moyenne">Moyenne</label><label class="puce"><input type="radio" name="recuperation" value="difficile">Difficile</label></div></fieldset>
      <label class="option"><input type="checkbox" name="douleur"><span><span class="t">Douleur inhabituelle ou malaise</span><br><span class="d">RUNAX suspend alors ses recommandations d’effort. Ce n’est pas un diagnostic.</span></span></label>
      <div class="champ"><label for="bn">Note (facultatif)</label><textarea id="bn" name="note" maxlength="500" rows="2"></textarea></div>
      <button class="btn" type="submit">Enregistrer le bilan</button></form>` : '';

  const retirees = (plan.retirees || []).filter((r) => r.courseId === id);
  const propositions = c?.propositions || [];
  const blocReevaluer = c?.bilan && retirees.length ? `<section class="bloc pile"><h2 class="section">Séances retirées avant la course</h2>
      ${retirees.map((r) => {
        const p = propositions.find((x) => x.retireeId === r.id);
        const libre = r.statut === 'a_reevaluer';
        return `<div class="pile" style="border-top:1px solid var(--filet);padding-top:8px"><strong>${esc(r.seance.libelle || typeSeance(r.seance.type)?.libelle)}</strong><span class="tres-petit doux">Prévue le ${F.jourIso(r.dateOrigine)} · ${libre ? 'à réévaluer' : esc(r.statut)}</span>
          ${libre && p ? `<p class="petit">Proposition : <strong>${esc(ACTIONS_REEVALUATION[p.action])}</strong>. ${esc(p.motif)}</p>
            <div class="boutons">${p.cibleId ? `<button class="btn petit" data-reeval="${esc(r.id)}" data-action="${p.action}" data-cible="${esc(p.cibleId)}">Accepter</button>${p.action !== 'raccourcir' ? `<button class="btn contour petit" data-reeval="${esc(r.id)}" data-action="raccourcir" data-cible="${esc(p.cibleId)}">Version raccourcie</button>` : ''}` : ''}
            <button class="btn contour petit" data-reeval="${esc(r.id)}" data-action="supprimer">Ne pas la refaire</button></div>` : ''}</div>`;
      }).join('')}</section>` : '';

  const annulable = !passee && c?.statut === 'prevue';
  return {
    html: `${entete(s.libelle || 'Course', { retour: '#/entrainement' })}<div class="contenu pile">
      <section class="bloc pile"><h3>${esc(s.libelle || 'Course')}</h3>
        <p class="petit">${F.jourIso(s.date)}${s.course?.heure ? ` à ${esc(s.course.heure)}` : ''}${s.course?.fuseau ? ` · ${esc(s.course.fuseau)}` : ''} · ${F.distance(s.params.distanceM)}${s.objectifPrincipal ? ' · objectif principal' : ''}</p>
        <p class="petit doux">Statut : ${esc(STATUTS_COURSE[st.statut === 'realisee' ? 'terminee' : st.statut] || st.statut)}${s.dureeCourseEstimeeS ? ` · durée estimée ~${Math.round(s.dureeCourseEstimeeS / 60)} min` : ''}</p>
        ${s.dateAConfirmer ? '<p class="message info petit">Date à confirmer : déclare la course choisie avec « Ajouter une compétition » (priorité : objectif principal).</p>' : ''}</section>
      ${!passee ? `<a class="carte-suivi" href="#/plan-course/${encodeURIComponent(id)}">${icone('montre')}<span class="flex1"><strong>Plan de course</strong><br>
        <span class="petit doux">Temps de passage au km selon ton objectif ou ton estimation, et annonces d’avance ou de retard pendant la course.</span></span>${icone('chevron')}</a>` : ''}
      ${blocResultat}${formResultat}${formBilan}${blocReevaluer}
      ${annulable ? '<button class="btn danger" data-annuler-course>Annuler cette course</button><p class="tres-petit doux">Les séances à venir reviennent à leur version d’avant ; ce qui est déjà fait reste.</p>' : ''}
    </div>`,
    apres(r) {
      const recharger = async (msg) => { await chargerPlan({ forcer: true }); if (msg) toast(msg); window.dispatchEvent(new HashChangeEvent('hashchange')); };
      r.querySelector('[data-resultat]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        const statut = f.get('statut');
        const src = String(f.get('source') || '');
        const corps = { statut, versionAttendue: plan.version, cle: `resultat-${id}-${plan.version}` };
        if (statut === 'terminee') {
          if (src.startsWith('gps:')) { corps.source = 'gps'; corps.activiteId = src.slice(4); } else { corps.source = src; corps.tempsS = lireTemps(String(f.get('tempsS') || '')); }
        }
        try { await api(`/api/plan/courses/${encodeURIComponent(id)}/resultat`, { methode: 'POST', corps }); await chargerActivites({ forcer: true }).catch(() => {}); await recharger('Résultat enregistré.'); } catch (err) {
          const g = e.target.querySelector('[data-general]'); g.textContent = err.message; g.hidden = false;
        }
      });
      r.querySelector('[data-bilan]')?.addEventListener('submit', async (e) => {
        e.preventDefault();
        const f = new FormData(e.target);
        try {
          const res = await api(`/api/plan/courses/${encodeURIComponent(id)}/bilan`, { methode: 'POST', corps: { ressenti: Number(f.get('ressenti')), recuperation: f.get('recuperation'), douleur: f.get('douleur') === 'on', note: f.get('note'), versionAttendue: plan.version, cle: `bilan-${id}-${plan.version}` } });
          if (f.get('douleur') === 'on') etat.moi.profil = { ...etat.moi.profil, effortSuspendu: { depuis: Date.now() } };
          await recharger(res.propositions?.length ? 'Bilan enregistré : regarde les propositions pour les séances retirées.' : 'Bilan enregistré.');
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-reeval]');
        if (b) {
          b.disabled = true;
          try {
            const res = await api('/api/plan/reevaluer', { methode: 'POST', corps: { retireeId: b.dataset.reeval, action: b.dataset.action, cibleId: b.dataset.cible, versionAttendue: plan.version, cle: `reeval-${b.dataset.reeval}-${plan.version}` } });
            await recharger(res.enAttente ? `Demande envoyée à ${coachNom}.` : 'Séance réévaluée.');
          } catch (err) { toast(err.message, 'erreur'); b.disabled = false; }
          return;
        }
        if (e.target.closest('[data-annuler-course]')) {
          if (!(await confirmer('Annuler cette course ?', 'La course reste dans l’historique avec le statut « annulée ». Les séances à venir reviennent à leur version d’avant.', { oui: 'Annuler la course', danger: true }))) return;
          try {
            const res = await api(`/api/plan/courses/${encodeURIComponent(id)}/annuler`, { methode: 'POST', corps: { versionAttendue: plan.version, cle: `annuler-${id}-${plan.version}` } });
            await chargerPlan({ forcer: true });
            toast(res.enAttente ? `Demande envoyée à ${coachNom}.` : 'Course annulée, plan recalculé.');
            location.hash = '#/entrainement';
          } catch (err) { toast(err.message, 'erreur'); }
        }
      });
    },
  };
}
