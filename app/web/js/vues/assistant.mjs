// Discussion avec l'« Assistant BENEX ATHLETIC · IA ». L'assistant comprend et explique ; les changements de
// plan passent par la même carte d'aperçu et la même confirmation que le calendrier.

import { api } from '../api.mjs';
import { etat, chargerPlan } from '../etat.mjs';
import { entete, esc, toast, confirmer } from '../ui.mjs';
import { blocApercu } from './course.mjs';

const LIBELLES = { athlete: 'Toi', assistant: 'Alex · assistant IA BENEX ATHLETIC', regles: 'Alex · assistant IA BENEX ATHLETIC (mode règles)' };

function bulle(m, coachNom) {
  const role = m.role === 'assistant' ? 'assistant' : m.role;
  const auteur = m.role === 'assistant' ? (m.mode === 'ia' ? LIBELLES.assistant : LIBELLES.regles) : m.role === 'coach' ? `${coachNom} · coach` : LIBELLES.athlete;
  const d = m.donnees || {};
  const prop = d.proposition;
  return `<div class="bulle ${role}" data-id="${m.id}"><span class="auteur">${esc(auteur)}</span>${esc(m.texte).replace(/\n/g, '<br>')}
    ${d.sante === 'urgence' ? '<p class="message erreur petit" style="margin-top:8px"><strong>Urgence : 911.</strong> Arrête l’effort.</p>' : ''}
    ${d.lien ? `<p style="margin-top:6px"><a class="petit" href="${esc(d.lien)}">Ouvrir</a></p>` : ''}
    ${d.choix?.length ? `<div class="puces" style="margin-top:8px">${d.choix.map((c) => `<button class="puce" type="button" data-choix="${esc(c)}">${esc(c)}</button>`).join('')}</div>` : ''}
    ${prop ? `<div class="carte-proposition pile"><strong>Aperçu proposé · ${esc(prop.course.nom)}</strong>
      <p class="petit">${prop.resume.changements} séances changent · ${esc(prop.resume.preavis.message)}</p>
      <details><summary class="petit">Voir l’aperçu complet</summary>${blocApercu(prop.apercu, { coachNom })}</details>
      <div class="boutons"><button class="btn petit" data-confirmer-prop="${m.id}" ${prop.resume.conflits.length ? 'disabled' : ''}>Confirmer</button><a class="btn contour petit" href="#/entrainement/course">Modifier dans le calendrier</a></div>
      ${prop.resume.conflits.length ? '<p class="tres-petit doux">Un conflit empêche la confirmation : ouvre l’aperçu pour choisir une option réaliste.</p>' : ''}</div>` : ''}</div>`;
}

export default async function vue() {
  const [donnees] = await Promise.all([api('/api/assistant'), chargerPlan().catch(() => null)]);
  const coachNom = etat.planMeta?.coachNom || etat.config?.coachNom || 'Coach BENEX ATHLETIC';
  let { messages } = donnees;
  const mode = donnees.mode;
  let consentementRequis = donnees.consentementRequis;
  const introduction = mode === 'ia'
    ? 'Je suis une IA. Je comprends tes demandes et t’explique ton plan ; le moteur BENEX ATHLETIC calcule les changements, et tu les confirmes toi-même.'
    : 'L’IA conversationnelle n’est pas connectée sur ce serveur : je réponds avec les règles BENEX ATHLETIC. Les aperçus et confirmations sont les mêmes que dans le calendrier.';

  const fil = () => (messages.length ? messages.map((m) => bulle(m, coachNom)).join('') : `<div class="bulle assistant"><span class="auteur">${esc(mode === 'ia' ? LIBELLES.assistant : LIBELLES.regles)}</span>Salut ! Je peux ajouter une course à ton plan, t’expliquer ta prochaine séance ou tes allures. Par exemple : « Je fais un 10 km dans deux mois ».</div>`);
  const consentement = () => `<section class="bloc pile" data-consentement><h2 class="section">Avant de commencer</h2>
    <p class="petit">Tes messages et un résumé de ton plan (objectif, séances, repères, courses) sont envoyés au fournisseur de l’IA (Anthropic) pour produire les réponses. Aucune donnée importée de Strava n’est utilisée. Tu peux effacer la discussion à tout moment.</p>
    <div class="boutons"><button class="btn" data-accepter>J’accepte</button><button class="btn contour" data-sans-ia>Continuer sans IA (mode règles)</button></div></section>`;
  let sansIA = false;

  return {
    html: `${entete('Assistant', { retour: '#/entrainement', actions: `<a class="btn contour petit" href="#/coaching">Coaching avec ${esc(coachNom)}</a>` })}
    <div class="contenu pile">
      <p class="message info petit">${esc(introduction)} En cas de douleur inhabituelle ou de malaise, je suspends mes conseils d’effort.</p>
      ${consentementRequis ? consentement() : ''}
      <div class="fil-discussion" data-fil aria-live="polite">${fil()}</div>
      <form class="saisie-discussion" data-saisie><textarea name="texte" rows="1" maxlength="1000" placeholder="Écris ton message…" aria-label="Message à l’assistant" required></textarea><button class="btn" type="submit">Envoyer</button></form>
      <button class="btn contour petit" data-effacer>Effacer la discussion</button>
    </div>`,
    apres(r) {
      const zoneFil = r.querySelector('[data-fil]');
      const rafraichir = () => { zoneFil.innerHTML = fil(); zoneFil.lastElementChild?.scrollIntoView({ block: 'end' }); };
      rafraichir();
      async function envoyer(texte) {
        const cle = `msg-${crypto.randomUUID()}`;
        const champ = r.querySelector('[name=texte]');
        champ.disabled = true;
        try {
          const res = await api('/api/assistant/messages', { methode: 'POST', corps: { texte, cle, sansIA } });
          messages = [...messages, ...res.messages];
          champ.value = '';
          rafraichir();
        } catch (err) {
          if (err.code === 'consentement_requis') { toast('Accepte d’abord l’envoi à l’IA, ou continue sans IA.', 'erreur'); return; }
          toast(err.message, 'erreur');
        } finally { champ.disabled = false; champ.focus(); }
      }
      r.querySelector('[data-saisie]').addEventListener('submit', (e) => {
        e.preventDefault();
        const t = new FormData(e.target).get('texte').trim();
        if (t) envoyer(t);
      });
      r.querySelector('[name=texte]').addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); r.querySelector('[data-saisie]').requestSubmit(); }
      });
      r.addEventListener('click', async (e) => {
        const choix = e.target.closest('[data-choix]');
        if (choix) { envoyer(choix.dataset.choix); return; }
        if (e.target.closest('[data-accepter]')) {
          await api('/api/assistant/consentement', { methode: 'POST', corps: { accepte: true } });
          consentementRequis = false; r.querySelector('[data-consentement]')?.remove(); toast('Merci. Tu peux retirer ce consentement en effaçant la discussion.');
          return;
        }
        if (e.target.closest('[data-sans-ia]')) { sansIA = true; r.querySelector('[data-consentement]')?.remove(); toast('Mode règles : rien n’est envoyé à l’IA.'); return; }
        if (e.target.closest('[data-effacer]')) {
          if (!(await confirmer('Effacer la discussion ?', 'Les messages sont supprimés. Ton plan ne change pas.', { oui: 'Effacer', danger: true }))) return;
          await api('/api/assistant', { methode: 'DELETE' });
          await api('/api/assistant/consentement', { methode: 'POST', corps: { accepte: false } }).catch(() => {});
          messages = []; rafraichir();
          return;
        }
        const b = e.target.closest('[data-confirmer-prop]');
        if (b) {
          const m = messages.find((x) => x.id === b.dataset.confirmerProp);
          const prop = m?.donnees?.proposition;
          if (!prop) return;
          b.disabled = true;
          try {
            const res = await api('/api/plan/courses', { methode: 'POST', corps: { course: prop.course, versionAttendue: prop.version, cle: `chat-${m.id}`, depuis: 'assistant' } });
            await chargerPlan({ forcer: true });
            toast(res.enAttente ? `Demande envoyée à ${coachNom} : rien ne change avant sa validation.` : 'Plan ajusté. Retrouve les changements dans Entraînement.');
            b.textContent = res.enAttente ? `Envoyé à ${coachNom}` : 'Confirmé';
          } catch (err) {
            b.disabled = false;
            toast(err.code === 'version_perimee' ? 'Ton plan a changé depuis cette proposition : redemande l’aperçu ou passe par le calendrier.' : err.message, 'erreur');
          }
        }
      });
    },
  };
}
