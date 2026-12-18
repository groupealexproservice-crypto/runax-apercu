// « Essai terrain » : préparer une vraie sortie de test sur téléphone, puis lire le rapport mesuré
// (précision et régularité du GPS, écran verrouillé, batterie, voix, vibrations).
// Les rapports restent sur l'appareil ; l'envoi à l'équipe BENEX ATHLETIC est un choix explicite.

import { api } from '../api.mjs';
import { entete, esc, toast, confirmer } from '../ui.mjs';
import { dire } from '../voix.mjs';
import * as essai from '../essai-terrain.mjs';
import * as F from '../../../shared/format.mjs';

const RESULTATS = { ok: ['ok', 'Réussi'], a_verifier: ['alerte', 'À vérifier'], echec: ['erreur', 'Échec'], non_teste: ['', 'Non testé'] };

export default async function vue() {
  let liste = essai.rapports();
  const cap = essai.capacites();
  const app = essai.appareil();
  const carteRapport = (r) => `<section class="bloc pile" data-rapport="${r.id}"><div class="ligne espace"><strong>${F.dateHeure(r.creeLe)}</strong><span class="etiquette">${esc(r.sport || '')} · ${F.duree((r.mesures.dureeS || 0) * 1000)}</span></div>
    <p class="tres-petit doux">${esc(r.appareil?.application || '')} · ${r.mesures.nbPositions} positions${r.envoyeLe ? ` · envoyé à l’équipe le ${F.dateHeure(r.envoyeLe)}` : ''}</p>
    <table class="tableau"><tbody>${r.verdicts.map((v) => `<tr><td>${esc(v.essai)}</td><td><span class="etiquette ${RESULTATS[v.resultat][0]}">${RESULTATS[v.resultat][1]}</span></td><td class="petit">${esc(v.detail)}</td></tr>`).join('')}</tbody></table>
    ${r.mesures.annonces.voix ? `<div class="ligne petit">Annonces vocales entendues ? <button class="btn petit ${r.confirmations.voix === true ? '' : 'contour'}" data-confirmer="voix" data-valeur="1">Oui</button><button class="btn petit ${r.confirmations.voix === false ? '' : 'contour'}" data-confirmer="voix" data-valeur="0">Non</button></div>` : ''}
    ${r.mesures.annonces.vibrations ? `<div class="ligne petit">Vibrations senties ? <button class="btn petit ${r.confirmations.vibrations === true ? '' : 'contour'}" data-confirmer="vibrations" data-valeur="1">Oui</button><button class="btn petit ${r.confirmations.vibrations === false ? '' : 'contour'}" data-confirmer="vibrations" data-valeur="0">Non</button></div>` : ''}
    <div class="boutons"><button class="btn contour petit" data-telecharger>Télécharger (JSON)</button><button class="btn contour petit" data-envoyer>Envoyer à l’équipe BENEX ATHLETIC</button><button class="btn contour petit" data-supprimer>Supprimer</button></div></section>`;
  const html = () => `${entete('Essai terrain', { retour: '#/appareils' })}<div class="contenu pile">
    <p class="message info petit">Un essai ne vaut que dehors, sur un vrai téléphone. Un GPS simulé ou un essai à l’intérieur ne prouve rien : le rapport le mesurerait sans le savoir.</p>
    <section class="bloc pile"><h3>1. Préparer</h3>
      <label class="option"><input type="checkbox" data-armer ${essai.arme() ? 'checked' : ''}><span><span class="t">Mesurer mes prochaines sorties</span><br><span class="d">Garde sur ce téléphone les instants et la précision de chaque position (jamais les coordonnées), les passages écran verrouillé, la batterie si le navigateur la donne, et les annonces déclenchées.</span></span></label>
      <p class="petit">Ce téléphone : ${esc(app.application)} · GPS ${cap.gpsNatif ? 'natif (arrière-plan possible)' : cap.geolocalisation ? 'du navigateur' : 'indisponible'} · écran allumé ${cap.ecranAllume ? 'possible' : 'non géré'} · vibrations ${cap.vibrations ? 'possibles' : 'non gérées (iPhone : jamais dans le navigateur)'} · synthèse vocale ${cap.voix ? `(${cap.voixFrancaises} voix en français)` : 'indisponible'} · batterie ${cap.batterie ? 'lisible' : 'non lisible'}.</p>
      <div class="boutons"><button class="btn contour petit" data-test="vibrer">Tester une vibration</button><button class="btn contour petit" data-test="voix">Tester la voix</button></div></section>
    <section class="bloc pile"><h3>2. Sortir</h3><ol class="petit" style="margin-left:18px">
      <li>Active la voix et les vibrations dans le guidage, puis démarre une sortie d’au moins 20 minutes, dehors.</li>
      <li>10 minutes écran allumé, puis 10 minutes écran verrouillé, téléphone en poche.</li>
      <li>Note le pourcentage de batterie au départ et à l’arrivée si ton téléphone ne le donne pas.</li>
      <li>Termine la sortie : le rapport apparaît ci-dessous. Indique si tu as entendu la voix et senti les vibrations.</li></ol></section>
    <h2 class="section">Rapports (${liste.length})</h2>${liste.length ? liste.map(carteRapport).join('') : '<p class="doux petit">Aucun rapport pour l’instant.</p>'}
  </div>`;
  return {
    html: html(),
    apres(r) {
      const redessiner = () => { liste = essai.rapports(); r.innerHTML = html(); };
      r.addEventListener('change', (e) => { if (e.target.matches('[data-armer]')) { essai.armer(e.target.checked); toast(e.target.checked ? 'Tes prochaines sorties seront mesurées.' : 'Mesure arrêtée.'); } });
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.dataset.test === 'vibrer') { const ok = typeof navigator.vibrate === 'function' && navigator.vibrate([300, 120, 300]); toast(ok ? 'Vibration demandée : l’as-tu sentie ?' : 'Ce navigateur ne gère pas les vibrations.', ok ? '' : 'erreur'); return; }
        if (b.dataset.test === 'voix') { toast(dire('Test de la voix BENEX ATHLETIC. Un kilomètre. Allure moyenne six minutes.') ? 'Annonce lancée : l’as-tu entendue ?' : 'Synthèse vocale indisponible.'); return; }
        const carte = b.closest('[data-rapport]');
        if (!carte) return;
        const rap = liste.find((x) => x.id === carte.dataset.rapport);
        if (b.dataset.confirmer) { essai.confirmer(rap.id, b.dataset.confirmer, b.dataset.valeur === '1'); redessiner(); return; }
        if (b.matches('[data-telecharger]')) {
          const { brut, ...sansBrut } = rap;
          const url = URL.createObjectURL(new Blob([JSON.stringify(sansBrut, null, 2)], { type: 'application/json' }));
          const a = Object.assign(document.createElement('a'), { href: url, download: `runax-essai-${new Date(rap.creeLe).toISOString().slice(0, 16).replace(':', 'h')}.json` });
          a.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
          return;
        }
        if (b.matches('[data-envoyer]')) {
          if (!(await confirmer('Envoyer ce rapport ?', 'L’équipe BENEX ATHLETIC reçoit les mesures, les verdicts et le type de téléphone, sans aucune coordonnée. Il sert à corriger l’application.', { oui: 'Envoyer' }))) return;
          try {
            const { brut, ...sansBrut } = rap;
            await api('/api/essais-terrain', { methode: 'POST', corps: { rapport: sansBrut } });
            const l = essai.rapports(); const i = l.findIndex((x) => x.id === rap.id); if (i >= 0) { l[i].envoyeLe = Date.now(); essai.enregistrerRapports(l); }
            toast('Rapport envoyé. Merci !'); redessiner();
          } catch (err) { toast(err.message, 'erreur'); }
          return;
        }
        if (b.matches('[data-supprimer]')) { essai.enregistrerRapports(essai.rapports().filter((x) => x.id !== rap.id)); redessiner(); }
      });
    },
  };
}
