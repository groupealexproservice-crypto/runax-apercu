// Carte géographique (Leaflet + tuiles du fournisseur configuré sur le serveur).
// Le fond montre les rues et sentiers ; s'il ne se charge pas (hors ligne, fournisseur injoignable),
// la carte le dit et le tracé reste dessiné sur fond neutre. Aucun fond n'est simulé.

import { etat } from './etat.mjs';
import { icone } from './ui.mjs';

const TRACE = { color: '#2b59ff', weight: 5, opacity: 1, lineJoin: 'round', lineCap: 'round' };
const CONTOUR = { color: '#ffffff', weight: 9, opacity: 0.95, lineJoin: 'round', lineCap: 'round' };
const LACUNE = { color: '#7a7f8a', weight: 3, opacity: 0.9, dashArray: '4 8' };
// Parcours à suivre : dessiné sous le tracé, plus large et translucide, en pointillé.
const PARCOURS = { color: '#ff8a1f', weight: 7, opacity: 0.55, dashArray: '2 10', lineCap: 'round', lineJoin: 'round' };

let fondMasqueGlobal = false;
try { fondMasqueGlobal = localStorage.getItem('runax:fond-masque') === '1'; } catch { /* stockage indisponible */ }

export function creerCarte(conteneur, { interactive = true, suivreParDefaut = false, boutons = true } = {}) {
  const L = window.L;
  conteneur.classList.add('carte');
  conteneur.innerHTML = '';
  const zone = document.createElement('div');
  zone.style.cssText = 'position:absolute;inset:0';
  conteneur.append(zone);
  const etatEl = document.createElement('div');
  etatEl.className = 'carte-etat';
  etatEl.hidden = true;
  conteneur.append(etatEl);

  if (!L) {
    etatEl.hidden = false;
    etatEl.textContent = 'La bibliothèque de carte ne s’est pas chargée. Recharge la page.';
    return { tracer() {}, position() {}, ajuster() {}, detruire() {}, marqueurs() {}, invalider() {}, surligner() {}, zones() {}, parcours() {} };
  }

  const map = L.map(zone, {
    zoomControl: interactive, attributionControl: true, dragging: interactive, scrollWheelZoom: interactive,
    touchZoom: interactive, doubleClickZoom: interactive, boxZoom: false, keyboard: interactive, tap: interactive,
  }).setView([45.5017, -73.5673], 13);
  map.attributionControl.setPrefix(false);
  map.on('zoomend moveend', () => { conteneur.dataset.zoom = map.getZoom(); });

  const conf = etat.config?.carte;
  let couche = null, charges = 0, erreurs = 0, suivi = suivreParDefaut, fondMasque = fondMasqueGlobal;
  function majEtat() {
    let msg = '';
    if (fondMasque) msg = 'Fond de carte masqué : aucune demande n’est faite au fournisseur de carte. Le tracé continue.';
    else if (!navigator.onLine) msg = 'Hors ligne : le fond de carte ne se charge pas. Le tracé et la position continuent d’être enregistrés.';
    else if (erreurs >= 3 && charges === 0) msg = 'Fond de carte indisponible (fournisseur injoignable). Le tracé est conservé.';
    etatEl.hidden = !msg;
    etatEl.textContent = msg;
  }
  function poserFond() {
    if (couche) { map.removeLayer(couche); couche = null; }
    charges = 0; erreurs = 0;
    if (!fondMasque && conf) {
      couche = L.tileLayer(conf.tuiles, { maxZoom: conf.zoomMax || 19, attribution: conf.attribution, crossOrigin: false });
      couche.on('tileload', () => { charges++; majEtat(); });
      couche.on('tileerror', () => { erreurs++; majEtat(); });
      couche.addTo(map);
    }
    majEtat();
  }
  poserFond();
  const enLigne = () => majEtat();
  window.addEventListener('online', enLigne);
  window.addEventListener('offline', enLigne);

  // Boutons : recentrer sur la position, masquer le fond.
  let btnSuivi, btnFond;
  if (boutons) {
    const b = document.createElement('div');
    b.className = 'carte-boutons';
    b.innerHTML = `<button type="button" data-c="suivi" aria-pressed="${suivi}" aria-label="Suivre ma position">${icone('cible')}</button>
      <button type="button" data-c="fond" aria-pressed="${fondMasque}" aria-label="Masquer le fond de carte">${icone('calque')}</button>`;
    conteneur.append(b);
    btnSuivi = b.querySelector('[data-c=suivi]');
    btnFond = b.querySelector('[data-c=fond]');
    b.addEventListener('click', (e) => {
      const c = e.target.closest('button')?.dataset.c;
      if (c === 'suivi') { suivi = !suivi; btnSuivi.setAttribute('aria-pressed', suivi); if (suivi && derniere) map.setView(derniere, Math.max(map.getZoom(), 16)); }
      if (c === 'fond') {
        fondMasque = !fondMasque; fondMasqueGlobal = fondMasque;
        try { localStorage.setItem('runax:fond-masque', fondMasque ? '1' : '0'); } catch { /* ignoré */ }
        btnFond.setAttribute('aria-pressed', fondMasque); poserFond();
      }
    });
    map.on('dragstart', () => { if (suivi) { suivi = false; btnSuivi.setAttribute('aria-pressed', 'false'); } });
  }

  const couchesParcours = L.layerGroup().addTo(map);
  const groupe = L.layerGroup().addTo(map);
  const marques = L.layerGroup().addTo(map);
  const surlignage = L.layerGroup().addTo(map);
  let pos = null, cercle = null, derniere = null;

  return {
    map,
    /** Dessine les segments ; les lacunes (entre segments) en pointillé. */
    tracer(segments, { lacunes = true } = {}) {
      groupe.clearLayers();
      const lignes = segments.filter((s) => s.length).map((s) => s.map((p) => [p.lat ?? p[0], p.lon ?? p[1]]));
      if (lacunes) for (let i = 1; i < lignes.length; i++) {
        const a = lignes[i - 1][lignes[i - 1].length - 1], b = lignes[i][0];
        L.polyline([a, b], LACUNE).addTo(groupe);
      }
      for (const l of lignes) { if (l.length > 1) { L.polyline(l, CONTOUR).addTo(groupe); L.polyline(l, TRACE).addTo(groupe); } }
      return lignes;
    },
    marqueurs(segments, { arrivee = true } = {}) {
      marques.clearLayers();
      const pleins = segments.filter((s) => s.length);
      if (!pleins.length) return;
      const p0 = pleins[0][0], der = pleins[pleins.length - 1];
      const pN = der[der.length - 1];
      const ll = (p) => [p.lat ?? p[0], p.lon ?? p[1]];
      L.circleMarker(ll(p0), { radius: 8, color: '#fff', weight: 3, fillColor: '#12b37a', fillOpacity: 1 }).bindTooltip('Départ').addTo(marques);
      if (arrivee) L.circleMarker(ll(pN), { radius: 8, color: '#fff', weight: 3, fillColor: '#ff4d6d', fillOpacity: 1 }).bindTooltip('Arrivée').addTo(marques);
    },
    zones(centres, rayon) {
      for (const c of centres) L.circle([c.lat, c.lon], { radius: rayon, color: '#ff9a1a', weight: 2, dashArray: '5 6', fillOpacity: 0.12 }).addTo(marques);
    },
    position(lat, lon, acc) {
      derniere = [lat, lon];
      if (!pos) {
        cercle = L.circle(derniere, { radius: acc || 0, color: '#7a5af8', weight: 1, fillColor: '#7a5af8', fillOpacity: 0.12 }).addTo(map);
        pos = L.circleMarker(derniere, { radius: 9, color: '#fff', weight: 3, fillColor: '#7a5af8', fillOpacity: 1 }).addTo(map);
        map.setView(derniere, 16, { animate: false });
      } else {
        pos.setLatLng(derniere); cercle.setLatLng(derniere); cercle.setRadius(acc || 0);
        if (suivi) map.panTo(derniere, { animate: false });
      }
    },
    ajuster(segments) {
      const pts = segments.flat().map((p) => [p.lat ?? p[0], p.lon ?? p[1]]);
      map.invalidateSize();
      if (pts.length > 1) map.fitBounds(L.latLngBounds(pts), { padding: [24, 24], maxZoom: 17, animate: false });
      else if (pts.length === 1) map.setView(pts[0], 16, { animate: false });
    },
    /** Parcours à suivre (points {lat, lon}), sous le tracé de la sortie ; null l'efface. */
    parcours(points) {
      couchesParcours.clearLayers();
      const l = (points || []).map((p) => [p.lat ?? p[0], p.lon ?? p[1]]);
      if (l.length < 2) return;
      L.polyline(l, PARCOURS).addTo(couchesParcours);
      L.circleMarker(l[0], { radius: 6, color: '#fff', weight: 2, fillColor: '#ff8a1f', fillOpacity: 1 }).bindTooltip('Départ du parcours').addTo(couchesParcours);
      L.circleMarker(l[l.length - 1], { radius: 6, color: '#fff', weight: 2, fillColor: '#8b5cf6', fillOpacity: 1 }).bindTooltip('Arrivée du parcours').addTo(couchesParcours);
    },
    /** Met en évidence une portion (segment) par-dessus le tracé. */
    surligner(points) {
      surlignage.clearLayers();
      const l = (points || []).map((p) => [p.lat ?? p[0], p.lon ?? p[1]]);
      if (l.length < 2) return;
      L.polyline(l, { color: '#ffffff', weight: 10, opacity: 0.95 }).addTo(surlignage);
      L.polyline(l, { color: '#ff4f86', weight: 6, opacity: 1 }).addTo(surlignage);
      L.circleMarker(l[0], { radius: 7, color: '#fff', weight: 3, fillColor: '#ff8a4c', fillOpacity: 1 }).bindTooltip('Début du segment').addTo(surlignage);
      L.circleMarker(l[l.length - 1], { radius: 7, color: '#fff', weight: 3, fillColor: '#8b5cf6', fillOpacity: 1 }).bindTooltip('Fin du segment').addTo(surlignage);
    },
    invalider() { map.invalidateSize(); },
    detruire() {
      window.removeEventListener('online', enLigne);
      window.removeEventListener('offline', enLigne);
      try { map._stop?.(); map.off(); map.remove(); } catch { /* carte déjà retirée */ }
    },
  };
}
