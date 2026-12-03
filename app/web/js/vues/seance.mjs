// Séance du plan : déroulé, consignes, état, démarrage guidé et déplacement.

import { api } from '../api.mjs';
import { chargerPlan, chargerActivites, aujourdhui, unites, etat } from '../etat.mjs';
import { entete, icone, esc, toast, dialogue, confirmer, intensite, COULEURS_SEANCE } from '../ui.mjs';
import { toutesSeances, statutSeance, allureReference } from '../../../shared/plan.mjs';
import { SEANCES_CLES } from '../../../shared/bibliotheque.mjs';
import { typeSeance, totalEtapes, MENTION_PROPOSITION } from '../../../shared/seances.mjs';
import * as F from '../../../shared/format.mjs';
import { chargerNotesCoach, blocNotesSeance, notesDeSeance, marquerLues } from '../notes-coach.mjs';
import { chargerPointsForme, blocPointForme, brancherPointForme } from '../point-forme.mjs';

export function listeEtapes(etapes, u = 'km') {
  return `<ol class="etapes">${etapes.map((e) => `<li class="${e.nature}"><span class="b"></span><span class="flex1"><strong>${esc(e.libelle)}${e.repetition && e.nature === 'effort' ? ` ${e.repetition.n}/${e.repetition.total}` : ''}</strong><br><span class="doux">${esc(e.consigne || '')}</span></span>
    <strong>${e.mesure === 'duree' ? F.duree(e.valeur * 1000) : F.distance(e.valeur, u)}</strong></li>`).join('')}</ol>`;
}

export default async function vue({ id }) {
  const [plan, acts, notes] = await Promise.all([chargerPlan(), chargerActivites().catch(() => []), chargerNotesCoach()]);
  const s = toutesSeances(plan).find((x) => x.id === id);
  if (!s) return { html: `${entete('Séance', { retour: '#/entrainement' })}<div class="contenu"><p class="message erreur">Séance introuvable dans ton plan actuel.</p></div>` };
  const t = typeSeance(s.type);
  const auj = aujourdhui();
  const st = statutSeance(s, acts, auj);
  // Point de forme : séance du jour encore à faire (pas une course).
  const formeOuverte = s.date === auj && st.statut === 'prevue' && s.type !== 'competition';
  const formes = formeOuverte ? await chargerPointsForme() : null;
  const tot = totalEtapes(s.etapes);
  const ref = allureReference(plan, s);
  const u = unites();
  const sem = plan.semaines.find((w) => w.seances.some((x) => x.id === s.id));
  const but = (s.cle && SEANCES_CLES[s.cle]?.but) || { tonique: 'Développer une foulée vive et relâchée, sans sprint maximal.', 'cote-douce': 'Développer la force et la foulée en pente douce.', soutenu: 'Tenir un rythme soutenu, régulier et maîtrisé.', 'specifique-5k': 'Apprendre à répéter un effort régulier à l’allure du 5 km.', 'controle-3km': 'Mettre à jour ton repère sur un effort contrôlé.', 'rappel-leger': 'Garder de la vivacité avant la course, sans fatigue.' }[s.cle] || t.conseil;
  const suspendu = !!etat.moi.profil?.effortSuspendu;
  const ligneAllure = suspendu ? '<p class="message alerte petit"><strong>Recommandations d’effort suspendues</strong> après ton signalement : reste très facile ou au repos, et demande l’avis d’un professionnel si besoin.</p>'
    : ref ? `<p class="message ${ref.statut === 'validee' ? 'ok' : 'info'} petit"><strong>${esc(ref.libelle)}</strong> : ${F.allureValeur(ref.minSecKm, u)} à ${F.allure(ref.maxSecKm, u)}.${ref.statut === 'validee' ? '' : ' Repère indicatif calculé par RUNAX, non validé par un coach : l’effort perçu reste ta référence.'}</p>`
      : '<p class="message info petit">Pas de repère d’allure : suis la durée et l’effort perçu indiqués.</p>';
  return {
    html: `${entete(s.libelle || t.libelle, { retour: '#/entrainement' })}
    <div class="contenu">
      <section class="vedette" style="--couleur:${COULEURS_SEANCE[s.type]}">
        <span class="petit">${F.jourIso(s.date)}${s.deplaceeDe ? ` · déplacée du ${F.jourIso(s.deplaceeDe)}` : ''}</span>
        <h3 style="font-size:26px">${esc(s.libelle || t.libelle)}</h3>
        <div class="ligne">${intensite(t.intensite, COULEURS_SEANCE[s.type])}<span class="doux petit">Effort ${esc(t.effort)}</span></div>
        <div class="stats deux"><div class="stat"><div class="l">Durée totale</div><div class="v">${s.dureeEstimeeS ? F.dureeCourte(s.dureeEstimeeS * 1000) : tot.dureeS ? F.dureeCourte(tot.dureeS * 1000) : '—'}</div></div>
          <div class="stat"><div class="l">Distance prévue</div><div class="v">${tot.distanceM ? F.distance(tot.distanceM, u) : '—'}</div></div></div>
        <div class="puces"><span class="etiquette ${st.statut === 'realisee' ? 'ok' : st.statut === 'manquee' ? 'erreur' : ''}">${{ realisee: 'Réalisée', manquee: 'Manquée', prevue: 'Prévue' }[st.statut]}</span></div>
      </section>
      ${blocNotesSeance(notes, s.id)}
      ${formeOuverte ? blocPointForme(s, formes) : ''}
      <section class="bloc pile"><h2 class="section">Pourquoi cette séance ?</h2><p>${esc(but)}</p>${sem?.but ? `<p class="petit doux">But de la semaine ${sem.numero} : ${esc(sem.but)}.</p>` : ''}
        ${s.ajustement ? `<p class="petit"><strong>Ajustée :</strong> ${esc(s.ajustement)}</p>` : ''}${s.variante === 'temps' ? '<p class="petit doux">Variante en temps : sans repère d’allure exploitable, les fractions se font en durée.</p>' : ''}
        ${s.etapes.some((e) => e.optionnel) ? '<p class="petit doux">Le renforcement en fin de séance est facultatif.</p>' : ''}</section>
      ${ligneAllure}
      <section class="pile"><h2 class="section">Déroulé</h2>${listeEtapes(s.etapes, u)}<p class="tres-petit doux">${MENTION_PROPOSITION}</p></section>
      ${st.statut === 'realisee' ? `<a class="btn secondaire" href="#/activite/${st.activite.id}">Voir la sortie réalisée</a>` : `
        <button class="btn" data-action="demarrer">${icone('lecture')} Démarrer cette séance</button>
        ${s.type !== 'competition' ? `<button class="btn secondaire" data-action="deplacer">Déplacer la séance</button>
          ${s.date >= auj ? `<section class="bloc pile"><h2 class="section">Pas en forme ou pas le temps ?</h2>
            <p class="petit doux">Une séance manquée ne se rattrape pas par une séance de plus : RUNAX propose plutôt une version courte ou du repos.</p>
            <div class="boutons"><button class="btn contour petit" data-ajuster="raccourcir" data-raison="fatigue">Fatigué·e : version courte</button><button class="btn contour petit" data-ajuster="raccourcir" data-raison="temps">Moins de temps : version courte</button><button class="btn contour petit" data-ajuster="repos" data-raison="indisponible">Repos à la place</button></div></section>` : ''}` : ''}`}
    </div>`,
    apres(r) {
      const ns = notesDeSeance(notes, s.id);
      marquerLues([ns.consigne, ns.retour]);
      const demarrer = async () => {
        sessionStorage.setItem('runax:seance-choisie', JSON.stringify({ ...s, source: 'plan', libelle: s.libelle || t.libelle }));
        const { E, abandonner } = await import('../enregistreur.mjs');
        if (E.phase === 'preparation') await abandonner();
        location.hash = '#/enregistrer';
      };
      if (formeOuverte) brancherPointForme(r, s, plan, { demarrer });
      r.addEventListener('click', async (e) => {
        const aj = e.target.closest('[data-ajuster]');
        if (aj) {
          const repos = aj.dataset.ajuster === 'repos';
          if (!(await confirmer(repos ? 'Repos à la place ?' : 'Passer à la version courte ?', repos ? 'La séance est retirée de ce jour, sans être reportée ailleurs. Tu peux annuler cet ajustement depuis l’historique des versions.' : 'Même séance, environ un tiers plus courte. Tu peux annuler cet ajustement depuis l’historique des versions.', { oui: repos ? 'Prendre du repos' : 'Version courte' }))) return;
          aj.disabled = true;
          try {
            const res = await api(`/api/plan/seances/${encodeURIComponent(s.id)}/ajuster`, { methode: 'POST', corps: { action: aj.dataset.ajuster, raison: aj.dataset.raison, versionAttendue: plan.version, cle: `ajuster-${s.id}-${plan.version}` } });
            await chargerPlan({ forcer: true });
            toast(res.enAttente ? 'Demande envoyée à ton coach.' : repos ? 'Repos noté.' : 'Version courte prévue.');
            location.hash = '#/entrainement';
          } catch (err) { toast(err.message, 'erreur'); aj.disabled = false; }
          return;
        }
        const b = e.target.closest('[data-action]');
        if (!b) return;
        if (b.dataset.action === 'demarrer') await demarrer();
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
                    await api('/api/plan/deplacer', { methode: 'POST', corps: { seanceId: s.id, date, versionAttendue: plan.version, cle: `depl-${s.id}-${date}-${plan.version}` } });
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
