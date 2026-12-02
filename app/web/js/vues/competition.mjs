// Compétition en direct : classement à partir des seuls temps du chronométreur partenaire, avec la
// source toujours affichée (provisoire ou officiel). Visible sans compte. Les noms n'apparaissent
// que pour les athlètes qui l'ont choisi ; sinon, le numéro de dossard seul.
// Connecté avec un dossard : mes passages, apparaître ou non, demander une correction,
// et, une fois les résultats officiels publiés, les confirmer dans mon plan.

import { api } from '../api.mjs';
import { etat, chargerPlan } from '../etat.mjs';
import { entete, esc, erreurBloc, toast } from '../ui.mjs';
import { toutesSeances, STATUTS_COURSE } from '../../../shared/plan.mjs';
import * as F from '../../../shared/format.mjs';

const ETIQUETTES = { en_cours: ['ok', 'En direct'], provisoire: ['alerte', 'Provisoire'], officiel: ['info', 'Officiel'] };
const dateLocale = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

export default async function vue({ id }) {
  const lire = () => api(`/api/competitions/${encodeURIComponent(id)}/direct`);
  let c, moi = null;
  try { c = await lire(); } catch (e) { return { sansNav: !etat.moi, html: `${entete('Compétition en direct', { retour: etat.moi ? '#/club/evenements' : undefined })}<div class="contenu">${erreurBloc(e, false)}</div>` }; }
  if (etat.moi) moi = await api(`/api/competitions/${encodeURIComponent(id)}/moi`).catch(() => null);

  const ligne = (l) => `<tr${l.moi ? ' class="moi"' : ''}><td>${l.rang ?? '—'}</td><td>${l.nom ? esc(l.nom) : `Dossard ${esc(l.dossard)}`}${l.nom ? ` <span class="tres-petit doux">n° ${esc(l.dossard)}</span>` : ''}</td>
    <td>${esc(l.point || '—')}</td><td>${l.tempsMs != null ? F.duree(l.tempsMs) : '—'}${l.ecartMs ? ` <span class="tres-petit doux">+${F.duree(l.ecartMs)}</span>` : ''}</td><td class="petit">${esc(l.libelleStatut)}</td></tr>`;
  const tableau = () => `<div class="puces"><span class="etiquette ${ETIQUETTES[c.statut]?.[0] || ''}">${ETIQUETTES[c.statut]?.[1] || esc(c.statut)}</span><span class="etiquette">${F.distance(c.distanceM)}</span></div>
    <p class="petit"><strong>Source :</strong> ${esc(c.source)}.${c.corrigeLe ? ` Corrigés le ${F.dateHeure(c.corrigeLe)}.` : ''}</p>
    <p class="tres-petit doux">Mis à jour ${F.dateHeure(c.majLe)} · ${c.partants} dossard${c.partants > 1 ? 's' : ''} · aucune position GPS : seuls les passages aux points de contrôle (${c.points.map((p) => esc(p.nom)).join(', ')}).</p>
    ${c.classement.length ? `<div style="overflow-x:auto"><table class="tableau"><thead><tr><th>Rang</th><th>Athlète</th><th>Dernier point</th><th>Temps</th><th>État</th></tr></thead><tbody>${c.classement.map(ligne).join('')}</tbody></table></div>` : '<p class="doux petit">Aucun passage reçu pour l’instant.</p>'}
    ${c.horsClassement.length ? `<details><summary class="petit">Hors classement (${c.horsClassement.length})</summary><table class="tableau"><tbody>${c.horsClassement.map(ligne).join('')}</tbody></table></details>` : ''}`;

  function blocMoi() {
    if (!moi?.dossard) return '';
    const res = moi.resultat;
    const date = dateLocale(c.departLe);
    const course = etat.plan ? toutesSeances(etat.plan).find((s) => s.type === 'competition' && s.date === date) : null;
    const dejaConfirme = course?.resultat?.chrono?.competitionId === c.id;
    return `<section class="bloc pile"><h2 class="section">Mon dossard n° ${esc(moi.dossard)}</h2>
      <p>${esc(moi.libelleStatut)}${moi.rang ? ` · rang ${moi.rang}` : ''}</p>
      ${moi.passages.length ? `<ul class="petit" style="margin-left:18px">${moi.passages.map((p) => `<li>${esc(p.point)} : ${F.duree(p.tempsMs)}${p.corrige ? ' <span class="etiquette alerte">corrigé</span>' : ''}</li>`).join('')}</ul>` : '<p class="petit doux">Aucun passage reçu.</p>'}
      <label class="option"><input type="checkbox" data-public ${moi.public ? 'checked' : ''}><span><span class="t">Afficher mon nom dans le classement public</span><br><span class="d">Sinon, seul ton numéro de dossard apparaît. Modifiable à tout moment.</span></span></label>
      ${res ? `<div class="message ${res.statut === 'terminee' ? 'ok' : 'info'}"><strong>Résultat officiel :</strong> ${esc(STATUTS_COURSE[res.statut] || res.statut)}${res.tempsS ? ` en ${F.duree(res.tempsS * 1000)}` : ''} · ${esc(res.chrono.chronometreur)}</div>
        ${dejaConfirme ? '<p class="petit">Confirmé dans ton plan.</p>' : course ? '<button class="btn" data-confirmer>Confirmer ce résultat dans mon plan</button>' : '<p class="petit doux">Cette course n’est pas dans ton plan à cette date : ajoute-la depuis l’événement pour y garder le résultat.</p>'}` : ''}
      ${['provisoire', 'officiel'].includes(c.statut) ? `<details><summary class="petit">Signaler une erreur de temps</summary><form class="pile" data-correction><textarea name="motif" rows="2" maxlength="500" required placeholder="Point concerné, temps attendu, preuve éventuelle…" aria-label="Motif de la demande"></textarea><button class="btn contour petit" type="submit">Demander une correction</button></form></details>` : ''}
      ${moi.corrections.map((x) => `<p class="tres-petit">Demande du ${F.dateHeure(x.creeLe)} : ${{ ouverte: 'en cours', acceptee: 'acceptée', refusee: 'refusée' }[x.statut]}${x.reponse ? ` · « ${esc(x.reponse)} »` : ''}</p>`).join('')}</section>`;
  }

  if (etat.moi) await chargerPlan().catch(() => null);
  let minuteur = null;
  return {
    sansNav: !etat.moi,
    html: `${entete('Compétition en direct', { retour: etat.moi ? `#/evenement/${c.evenementId}` : undefined })}<div class="contenu pile">
      <h3>${esc(c.titre)}</h3><p class="doux petit">${c.lieu ? `${esc(c.lieu)} · ` : ''}départ ${F.dateLongue(c.departLe)} à ${F.heure(c.departLe)}</p>
      <div data-moi>${blocMoi()}</div><section class="bloc pile" data-tableau>${tableau()}</section></div>`,
    apres(r) {
      r.addEventListener('change', async (e) => {
        if (!e.target.matches('[data-public]')) return;
        try { await api(`/api/competitions/${id}/visibilite`, { methode: 'POST', corps: { public: e.target.checked } }); c = await lire(); r.querySelector('[data-tableau]').innerHTML = tableau(); toast(e.target.checked ? 'Ton nom apparaît dans le classement.' : 'Seul ton dossard apparaît.'); }
        catch (err) { toast(err.message, 'erreur'); e.target.checked = !e.target.checked; }
      });
      r.addEventListener('submit', async (e) => {
        if (!e.target.matches('[data-correction]')) return;
        e.preventDefault();
        try {
          await api(`/api/competitions/${id}/corrections`, { methode: 'POST', corps: { motif: new FormData(e.target).get('motif') } });
          moi = await api(`/api/competitions/${id}/moi`); r.querySelector('[data-moi]').innerHTML = blocMoi(); toast('Demande envoyée à l’organisation.');
        } catch (err) { toast(err.message, 'erreur'); }
      });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-confirmer]');
        if (!b) return;
        b.disabled = true;
        const course = toutesSeances(etat.plan).find((s) => s.type === 'competition' && s.date === dateLocale(c.departLe));
        try {
          await api(`/api/plan/courses/${encodeURIComponent(course.id)}/resultat`, { methode: 'POST', corps: { competitionId: c.id, versionAttendue: etat.plan.version, cle: `chrono-${c.id}-${etat.plan.version}` } });
          await chargerPlan({ forcer: true });
          r.querySelector('[data-moi]').innerHTML = blocMoi();
          toast('Résultat officiel ajouté à ton plan.');
        } catch (err) { toast(err.message, 'erreur'); b.disabled = false; }
      });
      if (['en_cours', 'provisoire'].includes(c.statut)) {
        minuteur = setInterval(async () => {
          if (!r.isConnected) { clearInterval(minuteur); return; }
          try { c = await lire(); r.querySelector('[data-tableau]').innerHTML = tableau(); } catch { /* garde le dernier état connu */ }
          if (c.statut === 'officiel') clearInterval(minuteur);
        }, 20000);
      }
    },
  };
}
