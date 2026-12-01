// Entraînement : plan en calendrier hebdomadaire, état des séances, accès aux séances guidées.

import { api } from '../api.mjs';
import { chargerPlan, chargerActivites, aujourdhui } from '../etat.mjs';
import { entete, icone, esc, confirmer, toast, visuel, COULEURS_SEANCE } from '../ui.mjs';
import { objectif, statutSeance, toutesSeances, LIBELLES_PHASES } from '../../../shared/plan.mjs';
import { typeSeance } from '../../../shared/seances.mjs';
import { ajouterJours, joursEntre, JOURS } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';

const ETATS = { realisee: ['Réalisée', 'ok'], manquee: ['Manquée', 'erreur'], prevue: ['Prévue', ''] };

export function ligneSeance(s, acts, auj) {
  const t = typeSeance(s.type);
  const st = statutSeance(s, acts, auj);
  const [lib, cls] = ETATS[st.statut];
  return `<a class="seance ${st.statut}" style="--couleur:${COULEURS_SEANCE[s.type]}" href="#/entrainement/seance/${encodeURIComponent(s.id)}">
    <div class="date"><div class="j">${JOURS[(new Date(`${s.date}T12:00:00Z`).getUTCDay() + 6) % 7].slice(0, 3)}</div><div class="n">${Number(s.date.slice(8))}</div></div>
    <div class="flex1"><div class="t">${esc(t.libelle)}</div><div class="doux petit">${s.dureeMin ? `${s.dureeMin} min` : 'Distance de course'} · effort ${esc(t.effort)}</div>
      <div class="puces" style="margin-top:4px"><span class="etiquette ${cls}">${lib}</span>${s.deplaceeDe ? `<span class="etiquette info">Déplacée du ${F.jourIso(s.deplaceeDe)}</span>` : ''}${s.date === auj ? '<span class="etiquette">Aujourd’hui</span>' : ''}</div></div>
    ${icone('chevron', 'chevron')}</a>`;
}

export default async function vue() {
  const [plan, acts] = await Promise.all([chargerPlan({ forcer: true }), chargerActivites().catch(() => [])]);
  const auj = aujourdhui();
  const tuiles = `<nav class="raccourcis" aria-label="Accès rapides" style="grid-template-columns:repeat(3,1fr)">
    <a class="raccourci" href="#/seances">${icone('courir')}Séances guidées</a>
    <a class="raccourci" href="#/recuperation">${icone('sante')}Force, mobilité, récupération</a>
    <a class="raccourci" href="#/objectif">${icone('drapeau')}${plan ? 'Changer d’objectif' : 'Objectif'}</a></nav>`;

  if (!plan) {
    return {
      html: `${entete('Entraînement')}<div class="contenu">
        ${visuel('coureuse', '<h3>Pas encore de plan</h3><p>Reprise, premier 5 km, 5 km, 10 km, semi-marathon, marathon, piste, trail, entraînement général, renforcement et mobilité, ou récupération. Quelques questions, puis un calendrier semaine par semaine.</p><a class="btn" href="#/objectif">Choisir un objectif</a>', { hauteur: 340, position: 'center 20%' })}
        ${tuiles}</div>`,
    };
  }

  let semaineIdx = Math.max(0, Math.min(plan.semaines.length - 1, Math.floor(joursEntre(plan.debut, auj) / 7)));
  const valide = plan.validation?.statut === 'validee';
  const total = toutesSeances(plan).length;
  const faites = toutesSeances(plan).filter((s) => statutSeance(s, acts, auj).statut === 'realisee').length;

  function semaine() {
    const sem = plan.semaines[semaineIdx];
    const jours = [0, 1, 2, 3, 4, 5, 6].map((i) => {
      const d = ajouterJours(sem.debut, i);
      const s = sem.seances.filter((x) => x.date === d);
      return s.length ? s.map((x) => ligneSeance(x, acts, auj)).join('')
        : `<div class="seance repos"><div class="date"><div class="j">${JOURS[i].slice(0, 3)}</div><div class="n">${Number(d.slice(8))}</div></div><div class="flex1"><div class="t" style="color:var(--doux)">Repos</div><div class="doux petit">${d === auj ? 'Aujourd’hui · ' : ''}Récupération, marche ou mobilité légère si tu en as envie.</div></div></div>`;
    }).join('');
    return `<div class="ligne espace"><button class="btn-icone" data-sem="-1" aria-label="Semaine précédente" ${semaineIdx === 0 ? 'disabled' : ''}>${icone('retour')}</button>
      <div style="text-align:center"><strong>Semaine ${sem.numero} sur ${plan.semaines.length}</strong><br><span class="doux petit">${esc(LIBELLES_PHASES[sem.phase])} · ${sem.volumeMin} min prévues</span></div>
      <button class="btn-icone" data-sem="1" aria-label="Semaine suivante" ${semaineIdx >= plan.semaines.length - 1 ? 'disabled' : ''}>${icone('chevron')}</button></div>
      <div class="semaine">${jours}</div>`;
  }

  return {
    html: `${entete('Entraînement', { actions: `<a class="btn-icone" href="#/seances" aria-label="Séances guidées">${icone('courir')}</a>` })}
    <div class="contenu">
      <section class="heros">
        <span class="tres-petit doux" style="letter-spacing:.08em;text-transform:uppercase;font-weight:700">Objectif</span>
        <h3 style="font-size:24px">${esc(objectif(plan.objectif)?.libelle)}</h3>
        <p class="doux petit">Du ${F.jourIso(plan.debut)} au ${F.jourIso(plan.fin)}${plan.questionnaire?.dateObjectif ? ` · course le ${F.jourIso(plan.questionnaire.dateObjectif)}` : ''}</p>
        <div class="progres"><i style="width:${total ? Math.round((faites / total) * 100) : 0}%"></i></div>
        <p class="petit">${faites} séance${faites > 1 ? 's' : ''} réalisée${faites > 1 ? 's' : ''} sur ${total}</p>
        <p class="message ${valide ? 'ok' : 'alerte'} petit">${valide ? `<strong>Validé par ${esc(plan.validation.par)}</strong>, coach RUNAX, le ${F.dateLongue(plan.validation.le)}.${plan.validation.commentaire ? ` « ${esc(plan.validation.commentaire)} »` : ''}` : '<strong>En attente de validation par le coach RUNAX.</strong> Plan construit par les règles de RUNAX, sans allure cible : suis les consignes d’effort.'}</p>
      </section>
      <section class="bloc" data-semaine>${semaine()}</section>
      <details class="bloc"><summary><strong>Pourquoi ce plan ?</strong></summary><ul style="margin:10px 0 0 18px" class="petit">${plan.hypotheses.map((h) => `<li>${esc(h)}</li>`).join('')}</ul>
        <p class="petit doux" style="margin-top:8px">Règles ${esc(plan.regles)}. Déplacer une séance ne recalcule pas le reste du plan.</p></details>
      ${tuiles}
      <button class="btn danger" data-action="arreter">Arrêter ce plan</button>
    </div>`,
    apres(r) {
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-sem]');
        if (b && !b.disabled) { semaineIdx += Number(b.dataset.sem); r.querySelector('[data-semaine]').innerHTML = semaine(); return; }
        if (e.target.closest('[data-action=arreter]')) {
          if (!(await confirmer('Arrêter ce plan ?', 'Il sera archivé. Tes sorties restent dans ton historique.', { oui: 'Arrêter le plan', danger: true }))) return;
          try { await api('/api/plan', { methode: 'DELETE' }); await chargerPlan({ forcer: true }); toast('Plan arrêté.'); window.dispatchEvent(new HashChangeEvent('hashchange')); } catch (err) { toast(err.message, 'erreur'); }
        }
      });
    },
  };
}
