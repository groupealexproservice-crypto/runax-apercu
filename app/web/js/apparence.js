// Apparence (claire, sombre ou automatique selon le téléphone), appliquée avant l'affichage pour
// éviter un éclair blanc. Choix gardé sur cet appareil seulement.
(function () {
  var choix = 'auto';
  try { choix = localStorage.getItem('runax-apparence') || 'auto'; } catch (e) { /* stockage indisponible */ }
  var sombre = choix === 'sombre' || (choix === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.classList.toggle('sombre', sombre);
  var m = document.querySelector('meta[name=theme-color]');
  if (m) m.setAttribute('content', sombre ? '#0d0e1f' : '#fbf8f4');
})();
