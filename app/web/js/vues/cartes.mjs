// Cartes et parcours : ta position, tes itinéraires (importés, dessinés ou issus d'une sortie).
// Le dessin relie les points en ligne droite : il ne suit pas les rues (aucun service de calcul d'itinéraire n'est branché).

import { api } from '../api.mjs';
import { unites } from '../etat.mjs';
import { entete, visuel, icone, esc, toast, confirmer, vide, erreurBloc } from '../ui.mjs';
import { creerCarte } from '../carte.mjs';
import { apercuTrace } from '../graph.mjs';
import { suivre } from '../gps.mjs';
import { lireGpx } from '../../../shared/gpx.mjs';
import { distanceM } from '../../../shared/geo.mjs';
import * as F from '../../../shared/format.mjs';

const ORIGINES = { gpx: 'Importé (GPX)', dessin: 'Dessiné', activite: 'Depuis une sortie' };

export default async function vue({ id }) {
  let carte = null, arretGps = null;
  let liste;
  try { liste = await api('/api/parcours'); } catch (e) { return { html: `${entete('Cartes et parcours', { retour: '#/vous' })}<div class="contenu">${erreurBloc(e)}</div>` }; }
  const u = unites();

  if (id) {
    const p = liste.find((x) => x.id === id);
    if (!p) return { redirection: '#/cartes' };
    return {
      html: `${entete(p.nom, { retour: '#/cartes' })}<div class="contenu">
        <div data-carte class="carte haute"></div>
        <div class="stats"><div class="stat"><div class="l">Distance</div><div class="v">${F.distance(p.distanceM, u)}</div></div>
          <div class="stat"><div class="l">Dénivelé positif</div><div class="v">${p.deniveleM != null ? `${p.deniveleM} m` : '—'}</div></div>
          <div class="stat"><div class="l">Origine</div><div class="v" style="font-size:15px">${ORIGINES[p.origine]}</div></div></div>
        ${p.deniveleM == null ? '<p class="tres-petit doux">Dénivelé non calculé : le tracé ne contient pas d’altitudes.</p>' : ''}
        <a class="btn" href="#/enregistrer" data-action="suivre">${icone('route')} Suivre ce parcours</a>
        <p class="tres-petit doux">Pendant la sortie : distance faite et restante sur ce tracé, et une alerte (voix ou vibration) si tu t’en écartes de plus de 40 m environ.${p.origine === 'dessin' ? ' Ce parcours dessiné relie les points en ligne droite : l’écart est mesuré par rapport à ce tracé, pas aux rues.' : ''}</p>
        <button class="btn danger" data-action="supprimer">Supprimer ce parcours</button></div>`,
      apres(r) {
        carte = creerCarte(r.querySelector('[data-carte]'));
        carte.tracer(p.segments, { lacunes: false }); carte.marqueurs(p.segments); carte.ajuster(p.segments);
        r.querySelector('[data-action=suivre]').addEventListener('click', () => {
          try { sessionStorage.setItem('runax:parcours-choisi', p.id); } catch { /* stockage indisponible */ }
        });
        r.querySelector('[data-action=supprimer]').addEventListener('click', async () => {
          if (!(await confirmer('Supprimer ce parcours ?', 'Action définitive.', { oui: 'Supprimer', danger: true }))) return;
          await api(`/api/parcours/${p.id}`, { methode: 'DELETE' }); toast('Parcours supprimé.'); location.hash = '#/cartes';
        });
      },
      quitter() { carte?.detruire(); },
    };
  }

  let dessin = null; // points du parcours en cours de dessin
  return {
    html: `${entete('Cartes et parcours', { retour: '#/vous', actions: `<label class="btn-icone" aria-label="Importer un parcours GPX">${icone('telecharger')}<input type="file" accept=".gpx,application/gpx+xml" class="sr" data-gpx></label>` })}
    <div class="contenu">
      ${visuel('cartes', '<h3>Prépare tes parcours</h3><p>Dessine un tracé ou importe un fichier GPX.</p>', { hauteur: 140 })}
      <div data-carte class="carte haute"></div>
      <p class="tres-petit doux" data-info>Ta position n’est affichée que si tu appuies sur « Me localiser ». Elle n’est ni enregistrée ni envoyée.</p>
      <div class="boutons cote"><button class="btn secondaire" data-action="localiser">${icone('cible')} Me localiser</button><button class="btn secondaire" data-action="dessiner">${icone('route')} Dessiner</button></div>
      <div data-dessin hidden class="bloc compact"><p class="petit">Touche la carte pour ajouter des points. Le tracé relie les points en ligne droite (il ne suit pas les rues). <strong data-dist>0 km</strong></p>
        <div class="champ"><label for="nom">Nom du parcours</label><input id="nom" type="text" maxlength="80"></div>
        <div class="boutons cote"><button class="btn" data-action="enregistrer-dessin">Enregistrer</button><button class="btn contour" data-action="annuler-dessin">Annuler</button></div>
        <button class="lien-btn" data-action="retirer-point">Retirer le dernier point</button></div>
      <section class="pile"><h2 class="section">Tes parcours</h2>
        ${liste.length ? liste.map((p) => `<a class="bloc lien ligne" href="#/cartes/${p.id}"><span style="width:84px;height:56px;flex:none;border-radius:8px;background:#eef2ff;overflow:hidden">${apercuTrace(p.segments.map((s) => s.map((x) => [x.lat, x.lon])))}</span>
          <span class="flex1"><strong>${esc(p.nom)}</strong><br><span class="doux petit">${F.distance(p.distanceM, u)}${p.deniveleM != null ? ` · D+ ${p.deniveleM} m` : ''} · ${ORIGINES[p.origine]}</span></span>${icone('chevron', 'chevron')}</a>`).join('')
          : `<div class="bloc">${vide('route', 'Aucun parcours', 'Importe un fichier GPX, dessine un parcours sur la carte, ou enregistre une de tes sorties comme parcours.')}</div>`}
      </section>
    </div>`,
    apres(r) {
      carte = creerCarte(r.querySelector('[data-carte]'));
      const pts = liste.flatMap((p) => p.segments.flat());
      if (pts.length) carte.ajuster([pts]);
      const majDessin = () => {
        carte.tracer(dessin.length ? [dessin] : [], { lacunes: false });
        carte.marqueurs(dessin.length ? [dessin] : []);
        let d = 0; for (let i = 1; i < dessin.length; i++) d += distanceM(dessin[i - 1], dessin[i]);
        r.querySelector('[data-dist]').textContent = F.distance(d, u);
      };
      carte.map?.on('click', (e) => { if (!dessin) return; dessin.push({ lat: e.latlng.lat, lon: e.latlng.lng }); majDessin(); });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-action]');
        if (!b) return;
        const a = b.dataset.action;
        if (a === 'localiser') {
          arretGps?.();
          r.querySelector('[data-info]').textContent = 'Recherche de ta position…';
          arretGps = suivre((p) => { carte.position(p.lat, p.lon, p.acc); r.querySelector('[data-info]').textContent = `Position affichée (±${Math.round(p.acc)} m). Elle n’est ni enregistrée ni envoyée.`; arretGps?.(); arretGps = null; },
            (err) => { r.querySelector('[data-info]').textContent = err.code === 'refusee' ? 'Position refusée : autorise la localisation dans les réglages pour te situer.' : 'Position indisponible pour l’instant.'; });
        }
        if (a === 'dessiner') { dessin = []; r.querySelector('[data-dessin]').hidden = false; majDessin(); }
        if (a === 'retirer-point' && dessin) { dessin.pop(); majDessin(); }
        if (a === 'annuler-dessin') { dessin = null; r.querySelector('[data-dessin]').hidden = true; carte.tracer([]); carte.marqueurs([]); }
        if (a === 'enregistrer-dessin') {
          const nom = r.querySelector('#nom').value.trim();
          if (!dessin || dessin.length < 2) { toast('Ajoute au moins deux points.', 'erreur'); return; }
          if (nom.length < 2) { toast('Donne un nom au parcours.', 'erreur'); return; }
          try { const res = await api('/api/parcours', { methode: 'POST', corps: { nom, origine: 'dessin', segments: [dessin] } }); toast('Parcours enregistré.'); location.hash = `#/cartes/${res.id}`; } catch (err) { toast(err.message, 'erreur'); }
        }
      });
      r.querySelector('[data-gpx]').addEventListener('change', async (e) => {
        const f = e.target.files[0]; e.target.value = '';
        if (!f) return;
        try {
          const g = lireGpx(await f.text());
          const res = await api('/api/parcours', { methode: 'POST', corps: { nom: g.nom || f.name.replace(/\.gpx$/i, ''), origine: 'gpx', segments: g.segments } });
          toast(`Parcours importé : ${F.distance(res.distanceM, u)}.`);
          location.hash = `#/cartes/${res.id}`;
        } catch (err) { toast(err.message, 'erreur'); }
      });
    },
    quitter() { arretGps?.(); carte?.detruire(); },
  };
}
