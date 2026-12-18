import { PHASES } from '../../../shared/bibliotheque.mjs';
import { entete, esc } from '../ui.mjs';

export default function vue() {
  return { html: `${entete('ACADEMY', { retour: '#/vous' })}
    <div class="contenu pile"><h2>Comprendre ton plan</h2>
    <p>Ouvre la phase indiquée dans ta semaine pour retrouver son objectif.</p>
    ${Object.values(PHASES).map(p => `<details class="bloc"><summary><strong>${esc(p.libelle)}</strong></summary><p>${esc(p.resume)}</p></details>`).join('')}
    <h2>Lire une allure</h2>
    <div class="bloc pile"><p>Une allure de 4 min 30 s/km représente 270 secondes par kilomètre. Pour estimer ton temps sur une distance, multiplie cette durée par le nombre de kilomètres.</p>
    <label for="minutes">En combien de minutes parcours-tu 5 km à cette allure ?</label>
    <form class="pile"><input id="minutes" required inputmode="decimal" placeholder="Minutes décimales"><button class="btn">Vérifier</button><output aria-live="polite"></output></form></div>
    <a class="btn secondaire" href="#/entrainement">Retrouver mon plan</a></div>`,
    apres(r) {
      r.querySelector('form').addEventListener('submit', e => {
        e.preventDefault();
        const minutes = Number(r.querySelector('#minutes').value.replace(',', '.'));
        r.querySelector('output').textContent = minutes === 22.5 ? 'Exact ! 1 350 secondes donnent 22 min 30 s.' : 'Multiplie 270 par 5 puis divise par 60. Une demi-minute vaut 0,5 minute.';
      });
    } };
}
