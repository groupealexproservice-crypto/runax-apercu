// Apparence RUNAX : « Zénith » (sombre, par défaut), « Menthe » (clair) ou selon l'appareil.
// Script classique chargé dans <head> (autorisé par la CSP script-src 'self') pour éviter un flash de couleur.
(function () {
  var CLE = 'runax:apparence';
  var media = window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;
  function lire() { try { return localStorage.getItem(CLE) || 'sombre'; } catch (e) { return 'sombre'; } }
  function appliquer(choix) {
    var clair = choix === 'clair' || (choix === 'systeme' && media && media.matches);
    document.documentElement.setAttribute('data-theme', clair ? 'clair' : 'sombre');
    var meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', clair ? '#eef4f0' : '#070908');
  }
  function choisir(choix) {
    try { localStorage.setItem(CLE, choix); } catch (e) { /* stockage indisponible */ }
    appliquer(choix);
  }
  if (media && media.addEventListener) media.addEventListener('change', function () { if (lire() === 'systeme') appliquer('systeme'); });
  appliquer(lire());
  window.RUNAX_APPARENCE = { lire: lire, choisir: choisir };
})();
