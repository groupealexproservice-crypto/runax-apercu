// Tableau de bord du coach (Alex) : uniquement les athlètes de ses dossiers.
// Demandes de changement à valider (version exacte), courses et bilans à revoir, validation du plan
// avec allures cibles facultatives. Les avis du coach sont signés de son nom.

import { api } from '../api.mjs';
import { etat } from '../etat.mjs';
import { entete, esc, toast, erreurBloc, vide, dialogue } from '../ui.mjs';
import { objectif, NIVEAUX } from '../../../shared/plan.mjs';
import { TYPES_SEANCE } from '../../../shared/seances.mjs';
import { JOURS } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';
import { blocAttention, resumeAttention } from '../attention-coach.mjs';

const versSec = (t) => { const m = /^(\d{1,2}):([0-5]\d)$/.exec(String(t).trim()); return m ? Number(m[1]) * 60 + Number(m[2]) : null; };

export default async function vue() {
  if (!['coach', 'admin'].includes(etat.moi.role)) return { redirection: '#/vous' };
  let dossiers;
  try { dossiers = await api('/api/coach/dossiers'); } catch (e) { return { html: `${entete('Tableau de bord coach', { retour: '#/vous' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const demandes = dossiers.flatMap((d) => d.demandes.map((c) => ({ ...c, athlete: d.athlete, plan: d.plan })));
  const courses = dossiers.flatMap((d) => d.courses.map((c) => ({ ...c, athlete: d.athlete })));

  const carteDemande = (c) => `<div class="bloc pile"><div class="ligne espace"><strong>${esc(c.athlete.nom)}</strong>${c.athlete.test ? '<span class="etiquette test">Test</span>' : ''}<span class="etiquette alerte">${esc(c.libelle)}</span></div>
    <p class="petit">${esc(c.motif || '')}</p><p class="tres-petit doux">Demandé le ${F.dateHeure(c.creeLe)} · version ${c.versionAvant} (actuelle : ${c.plan?.version ?? '?'})${c.plan && c.plan.version !== c.versionAvant ? ' · <strong>périmée</strong> : l’athlète doit refaire l’aperçu' : ''}</p>
    ${c.alertes.length ? c.alertes.map((a) => `<p class="message alerte petit">${esc(a)}</p>`).join('') : ''}
    <details><summary class="petit">${c.changements.length} séance(s) concernée(s)</summary><ul class="tres-petit" style="margin-left:16px">${c.changements.map((x) => `<li>${F.jourIso(x.date)} : ${esc(x.avant || 'Repos')} → ${esc(x.apres || 'Repos')} · ${esc(x.motif)}</li>`).join('')}</ul></details>
    <div class="champ"><label for="com-${c.id}">Ton avis (signé ${esc(etat.moi.nom)})</label><textarea id="com-${c.id}" data-commentaire="${c.id}" maxlength="600" rows="2"></textarea></div>
    <div class="boutons"><button class="btn petit" data-decision="valider" data-id="${c.id}">Valider cette version</button><button class="btn contour petit" data-decision="refuser" data-id="${c.id}">Refuser</button></div></div>`;

  const carteDossier = (d) => {
    const q = d.plan?.questionnaire;
    return `<div class="bloc compact pile" data-dossier="${esc(d.athlete.id)}"><div class="ligne espace"><strong>${esc(d.athlete.nom)}</strong>${d.athlete.test ? '<span class="etiquette test">Test</span>' : ''}
      <span class="etiquette ${d.plan?.validation?.statut === 'validee' ? 'ok' : 'alerte'}">${d.plan?.validation?.statut === 'validee' ? `Validé (v${d.plan.validation.version})` : 'À valider'}</span></div>
      ${blocAttention(d)}
      ${d.plan ? `<p class="petit">${esc(objectif(d.plan.objectif)?.libelle)} · ${F.jourIso(d.plan.debut)} → ${F.jourIso(d.plan.fin)} · version ${d.plan.version}</p>
      <p class="doux petit">${esc(NIVEAUX.find((n) => n.id === q.niveau)?.libelle)} · plus longue ${q.plusLongueMin} min · jours : ${q.jours.map((j) => JOURS[j].slice(0, 3)).join(', ')}${d.plan.reperes?.observee ? ` · observée ${F.allure(d.plan.reperes.observee.allureSecKm)}` : ''}${d.plan.reperes?.objectif ? ` · objectif ${F.allure(d.plan.reperes.objectif.allureSecKm)}` : ''}</p>
      <a class="btn contour petit" href="#/coach/athlete/${d.athlete.id}">Ouvrir le fil et le plan</a>
      <button class="btn petit" data-valider="${d.plan.id}" data-version="${d.plan.version}">${d.plan.validation?.statut === 'validee' ? 'Revoir la validation' : 'Valider ce plan'}</button>` : '<p class="petit doux">Pas encore de plan.</p>'}</div>`;
  };

  return {
    html: `${entete('Tableau de bord coach', { retour: '#/vous' })}<div class="contenu pile">
      <p class="doux petit">Seuls les athlètes de tes dossiers apparaissent ici. Une validation porte sur une version précise du plan : si l’athlète a changé quelque chose depuis, la demande est périmée.</p>
      <h2 class="section">Demandes à valider (${demandes.length})</h2>${demandes.length ? demandes.map(carteDemande).join('') : vide('coach', 'Aucune demande', '')}
      <h2 class="section">Courses à revoir (${courses.length})</h2>${courses.length ? `<ul class="pile petit">${courses.map((c) => `<li class="bloc compact"><strong>${esc(c.athlete.nom)}</strong> · ${esc(c.nom)} · ${F.jourIso(c.date)} · ${F.distance(c.distanceM)} · ${c.dans >= 0 ? `dans ${c.dans} j` : esc(c.statut)}${c.bilan ? ` · bilan : ressenti ${c.bilan.ressenti}/10, récupération ${esc(c.bilan.recuperation)}${c.bilan.douleur ? ', <strong>douleur signalée</strong>' : ''}` : ''}</li>`).join('')}</ul>` : '<p class="doux petit">Aucune.</p>'}
      <h2 class="section">Dossiers (${dossiers.length})</h2>${resumeAttention(dossiers)}${dossiers.length ? dossiers.map(carteDossier).join('') : vide('coach', 'Aucun dossier assigné', 'L’équipe RUNAX t’assigne les athlètes suivis.')}
    </div>`,
    apres(r) {
      r.addEventListener('click', async (e) => {
        const dec = e.target.closest('[data-decision]');
        if (dec) {
          dec.disabled = true;
          const commentaire = r.querySelector(`[data-commentaire="${dec.dataset.id}"]`)?.value || '';
          try {
            await api(`/api/coach/changements/${dec.dataset.id}/decision`, { methode: 'POST', corps: { decision: dec.dataset.decision, commentaire } });
            toast(dec.dataset.decision === 'valider' ? 'Version validée et appliquée.' : 'Demande refusée.');
            window.dispatchEvent(new HashChangeEvent('hashchange'));
          } catch (err) { toast(err.message, 'erreur'); dec.disabled = false; if (err.code === 'version_perimee') window.dispatchEvent(new HashChangeEvent('hashchange')); }
          return;
        }
        const b = e.target.closest('[data-valider]');
        if (!b) return;
        const types = TYPES_SEANCE.filter((t) => !['renforcement', 'mobilite'].includes(t.id));
        const res = await dialogue(`<h2>Valider le plan (version ${b.dataset.version})</h2><form class="pile" data-v>
          <p class="petit doux">Allures cibles en min:s par km (facultatif). N’en saisis que si tu les as fixées toi-même : elles s’afficheront « Validé par ${esc(etat.moi.nom)} ».</p>
          ${types.map((t) => `<div class="grille-2"><div class="champ"><label for="${t.id}-min">${esc(t.libelle)} : de</label><input id="${t.id}-min" name="${t.id}-min" placeholder="5:30" inputmode="numeric"></div><div class="champ"><label for="${t.id}-max">à</label><input id="${t.id}-max" name="${t.id}-max" placeholder="6:00" inputmode="numeric"></div></div>`).join('')}
          <div class="champ"><label for="c">Ton avis pour l’athlète</label><textarea id="c" name="commentaire" maxlength="600"></textarea></div>
          <p class="message erreur" data-err hidden></p>
          <button class="btn" type="button" data-ok>Valider cette version</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
        {
          monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', async () => {
            const f = new FormData(d.querySelector('[data-v]'));
            const cibles = {};
            for (const t of types) {
              const a = f.get(`${t.id}-min`), z = f.get(`${t.id}-max`);
              if (!a && !z) continue;
              const min = versSec(a), max = versSec(z);
              if (min == null || max == null) { const er = d.querySelector('[data-err]'); er.textContent = `Format min:s attendu pour ${t.libelle}.`; er.hidden = false; return; }
              cibles[t.id] = { minSecKm: min, maxSecKm: max };
            }
            try { await api(`/api/coach/plans/${b.dataset.valider}/validation`, { methode: 'POST', corps: { cibles, commentaire: f.get('commentaire'), versionAttendue: Number(b.dataset.version) } }); fermer('ok'); }
            catch (x) { const er = d.querySelector('[data-err]'); er.textContent = x.message; er.hidden = false; }
          }),
        });
        if (res === 'ok') { toast('Plan validé.'); window.dispatchEvent(new HashChangeEvent('hashchange')); }
      });
    },
  };
}
