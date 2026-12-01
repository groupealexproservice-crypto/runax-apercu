// Séance du plan : déroulé, consignes, état, démarrage guidé et déplacement.

import { api } from '../api.mjs';
import { chargerPlan, chargerActivites, aujourdhui, unites, etat } from '../etat.mjs';
import { entete, icone, esc, toast, dialogue, intensite, COULEURS_SEANCE } from '../ui.mjs';
import { toutesSeances, statutSeance, cibleValidee } from '../../../shared/plan.mjs';
import { typeSeance, totalEtapes, MENTION_PROPOSITION } from '../../../shared/seances.mjs';
import * as F from '../../../shared/format.mjs';

export function listeEtapes(etapes, u = 'km') {
  return `<ol class="etapes">${etapes.map((e) => `<li class="${e.nature}"><span class="b"></span><span class="flex1"><strong>${esc(e.libelle)}${e.repetition && e.nature === 'effort' ? ` ${e.repetition.n}/${e.repetition.total}` : ''}</strong><br><span class="doux">${esc(e.consigne || '')}</span></span>
    <strong>${e.mesure === 'duree' ? F.duree(e.valeur * 1000) : F.distance(e.valeur, u)}</strong></li>`).join('')}</ol>`;
}

export default async function vue({ id }) {
  const [plan, acts] = await Promise.all([chargerPlan(), chargerActivites().catch(() => [])]);
  const s = toutesSeances(plan).find((x) => x.id === id);
  if (!s) return { html: `${entete('Séance', { retour: '#/entrainement' })}<div class="contenu"><p class="message erreur">Séance introuvable dans ton plan actuel.</p></div>` };
  const t = typeSeance(s.type);
  const auj = aujourdhui();
  const st = statutSeance(s, acts, auj);
  const tot = totalEtapes(s.etapes);
  const cible = cibleValidee(plan, s.type);
  const u = unites();
  return {
    html: `${entete(t.libelle, { retour: '#/entrainement' })}
    <div class="contenu">
      <section class="heros" style="border-left:4px solid ${COULEURS_SEANCE[s.type]}">
        <span class="doux petit">${F.jourIso(s.date)}${s.deplaceeDe ? ` · déplacée du ${F.jourIso(s.deplaceeDe)}` : ''}</span>
        <h3 style="font-size:26px">${esc(t.libelle)}</h3>
        <div class="ligne">${intensite(t.intensite, COULEURS_SEANCE[s.type])}<span class="doux petit">Effort ${esc(t.effort)}</span></div>
        <div class="stats deux"><div class="stat"><div class="l">Durée prévue</div><div class="v">${tot.dureeS ? F.dureeCourte(tot.dureeS * 1000) : '—'}</div></div>
          <div class="stat"><div class="l">Distance prévue</div><div class="v">${tot.distanceM ? F.distance(tot.distanceM, u) : '—'}</div></div></div>
        <div class="puces"><span class="etiquette ${st.statut === 'realisee' ? 'ok' : st.statut === 'manquee' ? 'erreur' : ''}">${{ realisee: 'Réalisée', manquee: 'Manquée', prevue: 'Prévue' }[st.statut]}</span></div>
      </section>
      <p>${esc(t.conseil)}</p>
      <p class="message ${cible ? 'ok' : 'alerte'} petit">${cible ? `Allure cible validée par ${esc(plan.validation.par)} : ${F.allureValeur(cible.minSecKm, u)} à ${F.allure(cible.maxSecKm, u)}.` : 'Allure cible : en attente de validation par le coach RUNAX. Guide-toi à l’effort ressenti.'}</p>
      <section class="pile"><h2 class="section">Déroulé</h2>${listeEtapes(s.etapes, u)}<p class="tres-petit doux">${MENTION_PROPOSITION}</p></section>
      ${st.statut === 'realisee' ? `<a class="btn secondaire" href="#/activite/${st.activite.id}">Voir la sortie réalisée</a>` : `
        <button class="btn" data-action="demarrer">${icone('lecture')} Démarrer cette séance</button>
        ${s.type !== 'competition' ? '<button class="btn secondaire" data-action="deplacer">Déplacer la séance</button>' : ''}`}
    </div>`,
    apres(r) {
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        if (b.dataset.action === 'demarrer') {
          sessionStorage.setItem('runax:seance-choisie', JSON.stringify({ ...s, source: 'plan', libelle: t.libelle }));
          const { E, abandonner } = await import('../enregistreur.mjs');
          if (E.phase === 'preparation') await abandonner();
          location.hash = '#/enregistrer';
        }
        if (b.dataset.action === 'deplacer') {
          const nouvelle = await dialogue(`<h2>Déplacer la séance</h2><p class="doux petit">Choisis un jour entre aujourd’hui et le ${F.jourIso(plan.fin)}. Seule cette séance change de jour ; le reste du plan ne bouge pas.</p>
            <form class="pile"><div class="champ"><label for="nd">Nouveau jour</label><input id="nd" type="date" min="${auj > plan.debut ? auj : plan.debut}" max="${plan.fin}" value="${s.date}"></div><p class="message erreur" data-err hidden></p><div data-ap></div>
            <button class="btn" type="button" data-voir>Voir le changement</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
          {
            monter: (d, fermer) => {
              let pret = false;
              d.querySelector('[data-voir]').addEventListener('click', async (ev) => {
                const date = d.querySelector('#nd').value;
                const err = d.querySelector('[data-err]'); err.hidden = true;
                try {
                  if (!pret) {
                    await api('/api/plan/deplacer', { methode: 'POST', corps: { seanceId: s.id, date, aujourdhui: auj, apercu: true } });
                    d.querySelector('[data-ap]').innerHTML = `<p class="message">${esc(t.libelle)} : ${F.jourIso(s.date)} → <strong>${F.jourIso(date)}</strong>. Rien n’est modifié tant que tu ne confirmes pas.</p>`;
                    ev.target.textContent = 'Confirmer le déplacement'; pret = true;
                  } else {
                    await api('/api/plan/deplacer', { methode: 'POST', corps: { seanceId: s.id, date, aujourdhui: auj } });
                    fermer(date);
                  }
                } catch (x) { err.textContent = x.message; err.hidden = false; pret = false; ev.target.textContent = 'Voir le changement'; }
              });
              d.querySelector('#nd').addEventListener('change', () => { pret = false; d.querySelector('[data-voir]').textContent = 'Voir le changement'; d.querySelector('[data-ap]').innerHTML = ''; });
            },
          });
          if (nouvelle) { await chargerPlan({ forcer: true }); toast('Séance déplacée.'); location.hash = '#/entrainement'; }
        }
      });
    },
  };
}
