// Éléments d'interface partagés : icônes, en-têtes, messages, dialogues.

import { html as esc } from '../../shared/format.mjs';
export { esc };

const P = {
  lune: '<path d="M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z"/>',
  accueil: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 9.8V20h13V9.8"/><path d="M10 20v-5h4v5"/>',
  entrainement: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="m8.5 15 2 2 4.5-4.5"/>',
  enregistrer: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none"/>',
  club: '<circle cx="9" cy="8.5" r="3"/><path d="M3.5 19c.6-3 2.8-4.8 5.5-4.8s4.9 1.8 5.5 4.8"/><circle cx="17" cy="9.5" r="2.4"/><path d="M15.8 14.4c2.4.1 4.1 1.7 4.7 4.6"/>',
  vous: '<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20c.8-4 3.8-6.2 7.5-6.2s6.7 2.2 7.5 6.2"/>',
  carte: '<path d="m3.5 6.5 5.5-2 6 2 5.5-2v13l-5.5 2-6-2-5.5 2z"/><path d="M9 4.5v13M15 6.5v13"/>',
  progression: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
  boutique: '<path d="M5 8h14l-1.2 12H6.2z"/><path d="M9 8V6.5a3 3 0 0 1 6 0V8"/>',
  cloche: '<path d="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15z"/><path d="M10 20.5a2 2 0 0 0 4 0"/>',
  reglages: '<circle cx="12" cy="12" r="3"/><path d="M12 2.8v2.4M12 18.8v2.4M4.2 7.5l2 1.2M17.8 15.3l2 1.2M4.2 16.5l2-1.2M17.8 8.7l2-1.2"/><circle cx="12" cy="12" r="7"/>',
  lecture: '<path d="M8 5.5v13l10.5-6.5z" fill="currentColor" stroke="none"/>',
  pause: '<rect x="7" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none"/><rect x="13.5" y="5.5" width="3.5" height="13" rx="1" fill="currentColor" stroke="none"/>',
  stop: '<rect x="6.5" y="6.5" width="11" height="11" rx="2" fill="currentColor" stroke="none"/>',
  tour: '<path d="M6 21V4"/><path d="M6 4.5h11l-2.5 4 2.5 4H6"/>',
  photo: '<path d="M4 8h3l1.5-2.5h7L17 8h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  bravo: '<path d="m12 3 2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  commentaire: '<path d="M4.5 5.5h15v10h-9l-4.5 4v-4h-1.5z"/>',
  partager: '<path d="M12 15V3.5M7.5 8 12 3.5 16.5 8"/><path d="M5 12v8h14v-8"/>',
  poubelle: '<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13"/>',
  chevron: '<path d="m9 5 7 7-7 7"/>',
  retour: '<path d="M15 5 8 12l7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  position: '<path d="M12 2.5 19.5 20 12 16.2 4.5 20z" fill="currentColor" stroke="none"/>',
  cible: '<circle cx="12" cy="12" r="7.5"/><circle cx="12" cy="12" r="2.2" fill="currentColor"/><path d="M12 1.5v3M12 19.5v3M1.5 12h3M19.5 12h3"/>',
  voix: '<path d="M4.5 9.5h3.5L13 5v14l-5-4.5H4.5z"/><path d="M16.5 9a4 4 0 0 1 0 6M19 6.5a7.5 7.5 0 0 1 0 11"/>',
  muet: '<path d="M4.5 9.5h3.5L13 5v14l-5-4.5H4.5z"/><path d="m16.5 9.5 5 5M21.5 9.5l-5 5"/>',
  fermer: '<path d="M6 6l12 12M18 6 6 18"/>',
  verrou: '<rect x="5" y="10.5" width="14" height="10" rx="2"/><path d="M8 10.5V7.5a4 4 0 0 1 8 0v3"/>',
  globe: '<circle cx="12" cy="12" r="8.5"/><path d="M3.5 12h17M12 3.5c2.5 2.6 3.5 5.4 3.5 8.5s-1 5.9-3.5 8.5c-2.5-2.6-3.5-5.4-3.5-8.5s1-5.9 3.5-8.5z"/>',
  calque: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5M3.5 16.5 12 21l8.5-4.5"/>',
  montre: '<rect x="7" y="6.5" width="10" height="11" rx="2.5"/><path d="M9 6.5 9.5 3h5l.5 3.5M9 17.5 9.5 21h5l.5-3.5M12 10v2.5l1.5 1"/>',
  coeur: '<path d="M12 20s-7.5-4.6-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.4-7.5 10-7.5 10z"/>',
  aide: '<circle cx="12" cy="12" r="8.5"/><path d="M9.6 9.5a2.5 2.5 0 1 1 3.3 2.4c-.6.2-.9.7-.9 1.3v.6"/><circle cx="12" cy="16.8" r=".6" fill="currentColor"/>',
  defi: '<path d="M7.5 4h9v4a4.5 4.5 0 0 1-9 0z"/><path d="M7.5 5.5H4.5c0 2.8 1.2 4.2 3.3 4.4M16.5 5.5h3c0 2.8-1.2 4.2-3.3 4.4M12 12.5V17M8.5 20.5h7M9.5 17h5v3.5h-5z"/>',
  evenement: '<rect x="3.5" y="5" width="17" height="15" rx="2"/><path d="M3.5 10h17M8 3v4M16 3v4"/><circle cx="12" cy="15" r="1.6" fill="currentColor"/>',
  coach: '<path d="M4 20c.6-3.6 3.6-6 8-6s7.4 2.4 8 6"/><circle cx="12" cy="7.5" r="3.5"/><path d="m15.5 4.5 2-1.5M18.5 7.5h2"/>',
  telecharger: '<path d="M12 4v11M7.5 10.5 12 15l4.5-4.5"/><path d="M5 19.5h14"/>',
  bouclier: '<path d="M12 3 4.5 6v5.5c0 4.5 3.2 8 7.5 9.5 4.3-1.5 7.5-5 7.5-9.5V6z"/>',
  horsligne: '<path d="M2.5 8.5a14 14 0 0 1 19 0M5.5 12a9.5 9.5 0 0 1 13 0M8.8 15.3a5 5 0 0 1 6.4 0"/><circle cx="12" cy="19" r="1" fill="currentColor"/><path d="M3 3l18 18"/>',
  courir: '<circle cx="14.5" cy="4.5" r="2"/><path d="m8 21 3-6 3 2.5V21M6 12.5l3.5-4h4l2.5 3.5 3 .5M11 15 9.5 9"/>',
  sante: '<path d="M3.5 12h4l2-5 4 10 2-5h5"/>',
  route: '<circle cx="6" cy="18" r="2.2"/><circle cx="18" cy="6" r="2.2"/><path d="M8 17.5h7a3 3 0 0 0 0-6H9a3 3 0 0 1 0-6h7"/>',
  modifier: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  info: '<circle cx="12" cy="12" r="8.5"/><path d="M12 11v5.5"/><circle cx="12" cy="7.8" r=".7" fill="currentColor"/>',
  drapeau: '<path d="M5.5 21V3.5"/><path d="M5.5 4h12v8h-12"/><path d="M9.5 4v8M13.5 4v8M5.5 8h12"/>',
};

export function icone(nom, classe = '') {
  return `<svg class="i ${classe}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[nom] || ''}</svg>`;
}

export const COULEURS_SEANCE = {
  facile: '#12b37a', longue: '#0e9f8e', trail: '#4f8a2b', recuperation: '#6f8fae', tempo: '#ff9a1a',
  intervalles: '#ff4d6d', cotes: '#f0661f', piste: '#7a5af8', competition: '#2b59ff', renforcement: '#d946ef', mobilite: '#06b6d4',
};

export function entete(titre, { retour, actions = '', logo = false, bordure = false } = {}) {
  return `<header class="entete${bordure ? ' bordure' : ''}">
    ${retour ? `<a class="btn-icone" href="${retour}" aria-label="Retour">${icone('retour')}</a>` : ''}
    ${logo ? `<h1><img class="logo" src="img/logo-graphite.svg" alt="RUNAX"></h1>` : `<h1>${esc(titre)}</h1>`}
    <div class="actions">${actions}</div>
  </header>`;
}

export function avatar(auteur, classe = '', urlPhoto) {
  const photo = auteur?.photo && urlPhoto ? `<img src="${urlPhoto}" alt="" loading="lazy">` : esc(auteur?.initiale || auteur?.nom?.[0] || '?');
  const cle = String(auteur?.id || auteur?.nom || '');
  let n = 0;
  for (const c of cle) n = (n + c.charCodeAt(0)) % 6;
  return `<span class="avatar c${n} ${classe}">${photo}</span>`;
}

export function vide(icn, titre, texte, action = '') {
  return `<div class="vide">${icone(icn)}<h3>${esc(titre)}</h3><p class="doux">${texte}</p>${action}</div>`;
}

export function chargement() {
  return '<div class="chargement"><div class="roue" role="status" aria-label="Chargement"></div></div>';
}

export function erreurBloc(e, reessayer = true) {
  const horsLigne = e?.code === 'hors_ligne';
  return `<div class="vide">${icone(horsLigne ? 'horsligne' : 'info')}<h3>${horsLigne ? 'Hors connexion' : 'Impossible de charger'}</h3>
    <p class="doux">${esc(e?.message || 'Erreur inconnue.')}</p>${reessayer ? '<button class="btn secondaire petit" data-action="recharger">Réessayer</button>' : ''}</div>`;
}

export function toast(texte, type = '') {
  const zone = document.getElementById('toasts');
  const el = document.createElement('div');
  el.className = `toast ${type}`;
  el.textContent = texte;
  zone.append(el);
  setTimeout(() => el.remove(), type === 'erreur' ? 6000 : 3500);
}

/** Dialogue en bas d'écran. `contenu` est du HTML ; renvoie la valeur passée à fermer(). */
export function dialogue(contenu, { monter } = {}) {
  return new Promise((ok) => {
    const d = document.createElement('dialog');
    d.innerHTML = `<div class="poignee"></div>${contenu}`;
    document.body.append(d);
    const fermer = (v) => { d.close(); d.remove(); ok(v); };
    d.addEventListener('cancel', (e) => { e.preventDefault(); fermer(null); });
    d.addEventListener('click', (e) => {
      if (e.target === d) return fermer(null);
      const b = e.target.closest('[data-valeur]');
      if (b) fermer(b.dataset.valeur);
    });
    d.showModal();
    monter?.(d, fermer);
  });
}

export async function confirmer(titre, texte, { oui = 'Confirmer', non = 'Annuler', danger = false } = {}) {
  const v = await dialogue(`<h2>${esc(titre)}</h2><p class="doux" style="margin-bottom:16px">${texte}</p>
    <div class="boutons"><button class="btn ${danger ? 'danger-plein' : ''}" data-valeur="oui">${esc(oui)}</button>
    <button class="btn contour" data-valeur="non">${esc(non)}</button></div>`);
  return v === 'oui';
}

/** Affiche les erreurs de champs renvoyées par l'API sous les champs correspondants. */
export function erreursChamps(form, details = {}) {
  form.querySelectorAll('.erreur[data-pour]').forEach((e) => e.remove());
  form.querySelectorAll('[aria-invalid]').forEach((e) => e.removeAttribute('aria-invalid'));
  let premier;
  for (const [nom, msg] of Object.entries(details || {})) {
    const champ = form.querySelector(`[name="${nom}"]`);
    const conteneur = champ?.closest('.champ') || form.querySelector(`[data-champ="${nom}"]`);
    if (!conteneur) continue;
    const p = document.createElement('p');
    p.className = 'erreur'; p.dataset.pour = nom; p.textContent = msg;
    conteneur.append(p);
    champ?.setAttribute('aria-invalid', 'true');
    premier ||= champ || conteneur;
  }
  premier?.focus?.();
}

export function intensite(n, couleur) {
  return `<span class="intensite" role="img" style="--couleur:${couleur}" aria-label="Intensité ${n} sur 5">${[1, 2, 3, 4, 5].map((i) => `<i class="${i <= n ? 'on' : ''}"></i>`).join('')}</span>`;
}

// --- Visuels d'ambiance -----------------------------------------------------
// Une photo par domaine, jamais réutilisée ailleurs (sauf les quatre bannières des onglets).
// source « runax » : visuels du site RUNAX (paquets fournis) ; « pexels » : photos sous licence Pexels
// (usage commercial gratuit), adresses dans docs/PHOTOS.md. Aucune ne représente des membres ni des
// sorties réelles, et la mention l'indique toujours. Le site RUNAX signale « rendu IA » pour celles marquées ia.
const VISUELS = {
  bienvenue: { alt: 'Deux coureurs en tenue RUNAX', source: 'runax' },
  'objectif-accueil': { alt: 'Coureuse concentrée, en pleine course sous un ciel clair', source: 'pexels', position: 'center 35%' },
  seances: { alt: 'Téléphone qui affiche une coureuse sur une piste', source: 'runax' },
  'sans-plan': { alt: 'Groupe de coureuses au bord de l’eau en ville', source: 'runax', position: 'center 40%' },
  coaching: { alt: 'Entraîneur qui prend des notes avec une athlète', source: 'runax', ia: true, position: 'center 30%' },
  club: { alt: 'Groupe de coureuses avec un entraîneur sur une piste', source: 'runax', ia: true },
  communaute: { alt: 'Deux coureurs sur une piste au lever du soleil', source: 'runax', ia: true },
  boutique: { alt: 'Collection de vêtements techniques RUNAX', source: 'runax' },
  'obj-reprise': { alt: 'Coureuse en footing tranquille dans un parc', source: 'pexels' },
  'obj-premier5k': { alt: 'Coureuse sur une allée de parc', source: 'runax' },
  'obj-5k': { alt: 'Coureurs au départ d’une course sur route', source: 'pexels' },
  'obj-10k': { alt: 'Deux coureurs au bord du fleuve', source: 'runax' },
  'obj-semi': { alt: 'Coureurs sur un grand pont pendant une course', source: 'pexels' },
  'obj-marathon': { alt: 'Marathoniens encouragés par le public en ville', source: 'pexels' },
  'obj-piste': { alt: 'Départ d’une course sur une piste d’athlétisme', source: 'pexels' },
  'obj-trail': { alt: 'Coureur en forêt portant un t-shirt RUNAX', source: 'runax', ia: true },
  'obj-general': { alt: 'Coureuse dans un parc au lever du soleil', source: 'pexels' },
  'obj-renfo': { alt: 'Deux sportives en fente avant', source: 'pexels' },
  'obj-recuperation': { alt: 'Athlète qui se masse la jambe avec un rouleau', source: 'pexels' },
  'niveau-debutant': { alt: 'Deux coureurs souriants pendant une course', source: 'pexels' },
  'niveau-intermediaire': { alt: 'Coureur en pleine foulée sur une allée de parc', source: 'pexels' },
  'niveau-avance': { alt: 'Coureuse en position de départ sur une piste', source: 'pexels' },
  recuperation: { alt: 'Coureuse qui étire sa jambe sur une rambarde', source: 'pexels', position: 'center 55%' },
  materiel: { alt: 'Jambes d’un coureur et chaussures de course sur la route', source: 'pexels', position: 'center 70%' },
  progression: { alt: 'Sportive qui consulte sa montre', source: 'pexels' },
  cartes: { alt: 'Coureuse sur un sentier bordé d’arbres', source: 'pexels', position: 'center 60%' },
  segments: { alt: 'Coureur de trail dans une montée en montagne', source: 'pexels', position: 'center 55%' },
  connexions: { alt: 'Sportive qui règle le téléphone attaché à son bras', source: 'pexels', position: 'center 40%' },
};
export const MENTION_VISUEL = 'Visuel d’ambiance RUNAX, ne représente pas des membres';
export const MENTION_PHOTOS = 'Visuels d’ambiance RUNAX et photos Pexels : ils ne représentent pas des membres';
const mention = (v) => (v.source === 'pexels' ? 'Photo Pexels, ne représente pas des membres' : `${MENTION_VISUEL}${v.ia ? ' · rendu IA' : ''}`);
/** Adresse d'un visuel (grand format ou vignette). */
export const urlVisuel = (nom, { vignette = false } = {}) => `img/visuels/${vignette ? 'vignettes/' : ''}${nom}.webp`;

export function visuel(nom, contenu = '', { hauteur = 220, position } = {}) {
  const v = VISUELS[nom];
  if (!v) return contenu;
  return `<div class="visuel-entete" style="min-height:${hauteur}px">
    <img src="${urlVisuel(nom)}" alt="${esc(v.alt)}" loading="lazy" style="object-position:${position || v.position || 'center'}">
    <div class="voile"></div><div class="dessus">${contenu}</div>
    <span class="mention">${mention(v)}</span></div>`;
}

// Bannières photo des quatre onglets principaux (visuels d'ambiance du site RUNAX, mention toujours visible).
const BANDEAUX = {
  groupe: { f: 'bandeau-groupe.webp', alt: 'Coureurs en groupe au lever du soleil', position: 'center 35%' },
  piste: { f: 'bandeau-piste.webp', alt: 'Coureuse sur une piste d’athlétisme', position: 'center 40%' },
  route: { f: 'bandeau-route.webp', alt: 'Coureurs sur route en ville', position: 'center 45%' },
  trail: { f: 'bandeau-trail.webp', alt: 'Coureur de trail sur une crête au-dessus des nuages', position: 'center 30%' },
};
/** Ligne de parcours pointillée, motif décoratif RUNAX (dessin vectoriel, pas une donnée). */
export const TRACE_DECO = `<svg class="trace-deco" viewBox="0 0 390 140" preserveAspectRatio="none" aria-hidden="true">
  <path d="M-12 118 C 52 70, 104 138, 168 96 S 268 26, 318 58 S 382 92, 404 40" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1 10"/>
  <circle cx="318" cy="58" r="5" fill="currentColor"/><circle cx="318" cy="58" r="12" fill="currentColor" opacity=".25"/></svg>`;

/** Adresse de la photo de couverture d'un membre (version pour forcer le rechargement après un changement). */
export const urlCouverture = (id, version) => `/api/membres/${encodeURIComponent(id)}/couverture${version ? `?v=${version}` : ''}`;

/**
 * Bannière plein écran en haut d'un onglet : photo, voile coloré, logo, actions, titre et contenu.
 * teinte : 'elan' (bleu-violet), 'aube' (orange-rose), 'menthe' (vert-bleu), 'nuit' (bleu profond).
 */
export function banniere({ photo, image, alt = '', teinte = 'elan', surtitre = '', titre = '', texte = '', contenu = '', actions = '', logo = true }) {
  // image : photo choisie par le membre (sa couverture) ; sinon, visuel d'ambiance RUNAX avec sa mention.
  const v = image ? null : BANDEAUX[photo];
  return `<header class="banniere teinte-${teinte}${image ? ' perso' : ''}">
    ${image ? `<img class="fond" src="${esc(image)}" alt="${esc(alt)}" fetchpriority="high">` : ''}
    ${v ? `<img class="fond" src="img/visuels/${v.f}" alt="${esc(v.alt)}" style="object-position:${v.position}" fetchpriority="high">` : ''}
    <div class="voile"></div>${TRACE_DECO}
    <div class="barre-haut">${logo ? '<img class="logo" src="img/logo-craie.svg" alt="RUNAX">' : '<span></span>'}<div class="actions">${actions}</div></div>
    <div class="dessus">${surtitre ? `<span class="surtitre">${surtitre}</span>` : ''}${titre ? `<h1>${titre}</h1>` : ''}${texte ? `<p>${texte}</p>` : ''}${contenu}</div>
    ${v ? `<span class="mention">${MENTION_VISUEL}</span>` : ''}
  </header>`;
}

export function vignette(nom) {
  return VISUELS[nom] ? `<img class="vignette" src="${urlVisuel(nom, { vignette: true })}" alt="" loading="lazy">` : '';
}
