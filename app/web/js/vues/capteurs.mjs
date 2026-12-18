// Capteurs et montres : autorisations séparées (position précise, écran verrouillé, fréquence cardiaque),
// pause automatique, ceinture ou montre en diffusion Bluetooth, import d'un fichier de montre (FIT, GPX, TCX).
// Rien n'est coché d'avance ; chaque choix est journalisé et peut être retiré ici.
// Présentation au thème Zénith : état en un coup d'œil, cartes d'autorisation, capteur cardio, import de fichier.

import { api } from '../api.mjs';
import { etat, chargerMoi, chargerActivites } from '../etat.mjs';
import { entete, esc, toast, confirmer, dialogue, icone } from '../ui.mjs';
import { E, abonner, brancherCapteurFc, debrancherCapteurFc } from '../enregistreur.mjs';
import { voieFc } from '../capteurs-fc.mjs';
import { choisir, estAccorde } from '../consentements.mjs';
import { CONSENTEMENTS } from '../../../shared/consentements.mjs';
import { lireFichierMontre, versTraceImport, FORMATS_ACCEPTES } from '../../../shared/import-montre.mjs';
import { resumer } from '../../../shared/track.mjs';
import { SPORTS } from '../../../shared/sports.mjs';
import { isoLocal } from '../../../shared/dates.mjs';
import * as F from '../../../shared/format.mjs';

const NATIF = () => !!window.Capacitor?.isNativePlatform?.();

export default async function vue() {
  await chargerMoi().catch(() => {});
  let desabonner = null;

  const ICONES = { gps_precis: 'localisation', gps_arriere_plan: 'verrou', frequence_cardiaque: 'coeur' };
  const accordeType = (type) => etat.moi?.consentements?.[type]?.accorde === true;

  const carteConsentement = (type) => {
    const c = CONSENTEMENTS[type];
    const e = etat.moi?.consentements?.[type];
    const accorde = e?.accorde === true;
    const etiquette = accorde ? `<span class="etiquette ok">Accordé${e.le ? ` le ${F.dateLongue(e.le)}` : ''}</span>` : `<span class="etiquette">${e ? 'Retiré' : 'Non accordé'}</span>`;
    const horsWeb = type === 'gps_arriere_plan' && !NATIF() ? '<p class="tres-petit doux">Sans effet dans le navigateur : il ne sert que dans l’application installée.</p>' : '';
    return `<li class="service consentement${accorde ? ' accorde' : ''}" data-consentement="${type}">
      <div class="ligne haut"><span class="pastille-ico">${icone(ICONES[type] || 'bouclier')}</span>
        <div class="flex1 pile" style="gap:6px"><div class="ligne espace tete-souple"><strong>${esc(c.titre)}</strong>${etiquette}</div>
        <span class="doux petit">${esc(c.texte)}</span>${horsWeb}</div></div>
      <div class="boutons">${accorde
    ? `<button class="btn contour petit" data-retirer="${type}">Retirer mon accord</button>`
    : `<button class="btn petit" data-accorder="${type}">J’accepte</button>`}</div></li>`;
  };

  const blocFc = () => {
    const v = voieFc();
    const f = E.fc;
    const ok = estAccorde('frequence_cardiaque');
    const etatCle = !f ? 'aucun' : f.etat;
    const etatTxt = !f ? 'Aucun capteur connecté.' : f.etat === 'recherche' ? 'Recherche…' : f.etat === 'reconnexion' ? 'Connexion perdue, nouvel essai…' : f.etat === 'connecte'
      ? `${esc(f.nom || 'Capteur')} : ${f.bpm ? `<strong>${f.bpm}</strong> bpm` : 'en attente de mesure'}${f.batterie != null ? ` · batterie ${f.batterie} %` : ''}` : esc(f.message || 'Déconnecté.');
    const libVoie = v.voie === 'aucune' ? 'Bluetooth indisponible ici' : v.voie === 'native' ? 'Bluetooth de l’application' : 'Bluetooth du navigateur';
    return `<section class="bloc pile capteur-fc etat-${etatCle}" data-bloc-fc>
      <div class="ligne tete-souple"><span class="pastille-ico grande">${icone('bluetooth')}</span><div class="flex1"><h3>Fréquence cardiaque</h3><span class="petit doux">${libVoie}</span></div>
        <span class="etiquette ${etatCle === 'connecte' ? 'ok' : etatCle === 'reconnexion' ? 'alerte' : ''}">${etatCle === 'connecte' ? 'Connecté' : etatCle === 'recherche' ? 'Recherche' : etatCle === 'reconnexion' ? 'Reconnexion' : 'Déconnecté'}</span></div>
      <div class="bpm" aria-hidden="true">${icone('coeur')}<b>${f?.bpm || '—'}</b><span>bpm</span></div>
      <p class="petit" role="status" data-etat-fc>${etatTxt}</p>
      <p class="petit doux">Ceintures cardio (Polar, Garmin HRM, Wahoo, Coros…) et montres en mode « diffusion de la fréquence cardiaque » (profil Bluetooth standard). Sur une montre Garmin : menu des capteurs ou des contrôles, « Diffuser la fréquence cardiaque ». Les mesures restent privées.</p>
      ${v.voie === 'aucune' ? `<p class="message alerte petit">${esc(v.raison)}</p>` : ''}
      ${!ok ? '<p class="message petit">Accepte d’abord « Fréquence cardiaque » dans tes autorisations.</p>' : ''}
      <div class="boutons">${f && f.etat !== 'deconnecte'
    ? '<button class="btn contour petit" data-action="fc-off">Déconnecter</button>'
    : `<button class="btn petit" data-action="fc-on" ${!ok || v.voie === 'aucune' ? 'disabled' : ''}>${icone('bluetooth')} Connecter un capteur</button>`}</div>
      <p class="tres-petit doux">Vérifié en simulation seulement : aucune ceinture ni montre réelle n’a encore été essayée avec BENEX ATHLETIC.</p></section>`;
  };

  const resume = () => {
    const types = Object.keys(CONSENTEMENTS);
    return `<div class="etat-capteurs" aria-label="État des autorisations">${types.map((t) => `<div class="tuile-etat${accordeType(t) ? ' on' : ''}">${icone(ICONES[t] || 'bouclier')}
      <span class="t">${esc(CONSENTEMENTS[t].titre)}</span><span class="e">${accordeType(t) ? 'Accordé' : 'Non accordé'}</span></div>`).join('')}</div>`;
  };

  const html = () => `${entete('Capteurs et montres', { retour: '#/appareils' })}<div class="contenu pile">
    ${resume()}
    <section class="bloc"><h3>Tes autorisations</h3><p class="petit doux">Trois choix séparés. Aucun n’est accordé d’avance ; tu peux les retirer à tout moment.</p>
      <ul class="liste">${Object.keys(CONSENTEMENTS).map(carteConsentement).join('')}</ul></section>
    <div data-zone-fc>${blocFc()}</div>
    <section class="bloc pile"><h3>Pause automatique</h3>
      <label class="interrupteur"><span>Mettre la sortie en pause quand je m’arrête (feu rouge, discussion) et reprendre quand je repars.</span><input type="checkbox" data-auto-pause ${etat.moi?.profil?.autoPause === true ? 'checked' : ''}></label>
      <p class="tres-petit doux">Désactivée par défaut. Sans elle, le chrono continue à l’arrêt, mais la distance ne dérive plus.</p></section>
    <section class="bloc pile import-montre"><div class="ligne"><span class="pastille-ico grande">${icone('fichier')}</span><div class="flex1"><h3>Importer un fichier de montre</h3>
      <span class="puces" style="margin-top:6px"><span class="etiquette">FIT</span><span class="etiquette">GPX</span><span class="etiquette">TCX</span></span></div></div>
      <p class="petit doux">Fichiers FIT (Garmin, Coros, Polar, Suunto, Wahoo…), GPX ou TCX exportés depuis ta montre ou son application. La distance est recalculée par BENEX ATHLETIC ; la sortie reste privée.</p>
      <label class="btn secondaire depot-fichier">${icone('telecharger')} Choisir un fichier<input type="file" class="sr" accept="${FORMATS_ACCEPTES}" data-fichier></label></section>
    <p class="petit doux">Comptes Garmin Connect, Strava, Apple Santé, Health Connect : voir <a href="#/appareils">Connexions</a>.</p>
  </div>`;

  async function importer(fichier) {
    const lu = lireFichierMontre(new Uint8Array(await fichier.arrayBuffer()), fichier.name);
    const nb = lu.segments.reduce((s, x) => s + x.length, 0);
    const choix = await dialogue(`<h2>Importer une sortie</h2>
      <p class="doux petit">« ${esc(fichier.name)} » (${lu.format.toUpperCase()}) : ${nb} positions${lu.fc.length ? `, ${lu.fc.length} mesures cardiaques` : ''}${lu.pauses.length ? `, ${lu.pauses.length} pause(s)` : ''}.</p>
      ${lu.fc.length && !estAccorde('frequence_cardiaque') ? '<p class="message alerte petit">Sans ton accord « Fréquence cardiaque », les mesures cardiaques de ce fichier ne seront pas importées.</p>' : ''}
      <form class="pile" data-imp>
        <div class="champ"><label for="t">Titre</label><input id="t" name="titre" type="text" maxlength="80" value="${esc(lu.nom || '')}"></div>
        <div class="champ"><label for="s">Sport</label><select id="s" name="sport">${SPORTS.map((s) => `<option value="${s.id}" ${s.id === (lu.sport || 'course') ? 'selected' : ''}>${s.libelle}</option>`).join('')}</select></div>
        <button class="btn" type="button" data-ok>Importer</button><button class="btn contour" type="button" data-valeur="">Annuler</button></form>`,
    { monter: (d, fermer) => d.querySelector('[data-ok]').addEventListener('click', () => fermer(Object.fromEntries(new FormData(d.querySelector('[data-imp]'))))) });
    if (!choix) return;
    const trace = versTraceImport(lu, choix.sport);
    if (!estAccorde('frequence_cardiaque')) trace.fc = [];
    const res = resumer({ ...trace, candidats: [] });
    const rep = await api('/api/activites', { methode: 'POST', corps: { id: crypto.randomUUID(), trace, titre: choix.titre, masquage: etat.moi.profil?.masquageDefaut ?? 200, source: lu.format, jour: isoLocal(trace.debut) } });
    await chargerActivites({ forcer: true }).catch(() => {});
    if (rep.deja) { toast('Ce fichier est déjà importé : aucune sortie en double.'); location.hash = `#/activite/${rep.activite.id}`; return; }
    toast(rep.activite.aVerifier ? 'Importée. Une sortie proche existe déjà : choisis celle à garder.' : `Sortie importée${res.distanceM ? ` : ${F.distance(res.distanceM)}` : ''}.`);
    location.hash = `#/activite/${rep.activite.id}`;
  }

  return {
    html: html(),
    apres(r) {
      const majFc = () => { const z = r.querySelector('[data-zone-fc]'); if (z) z.innerHTML = blocFc(); };
      let vu = '';
      desabonner = abonner(() => {
        if (!r.isConnected) { desabonner?.(); return; }
        const cle = JSON.stringify(E.fc || null);
        if (cle !== vu) { vu = cle; majFc(); }
      });
      const redessiner = () => { r.innerHTML = html(); };
      r.addEventListener('click', async (e) => {
        const b = e.target.closest('[data-accorder],[data-retirer],[data-action]');
        if (!b) return;
        try {
          if (b.dataset.accorder) { await choisir(b.dataset.accorder, true, { source: 'reglages' }); toast('Accord enregistré.'); redessiner(); }
          if (b.dataset.retirer) {
            const type = b.dataset.retirer;
            let effacer = false;
            if (type === 'frequence_cardiaque') {
              effacer = await confirmer('Retirer ton accord ?', 'Plus aucune fréquence cardiaque ne sera enregistrée. Veux-tu aussi effacer celles déjà gardées avec tes sorties ?', { oui: 'Retirer et effacer', non: 'Non, les garder', danger: true });
              if (!effacer && !(await confirmer('Retirer sans effacer ?', 'Les mesures déjà gardées restent visibles par toi seul ; tu pourras les effacer plus tard.', { oui: 'Retirer seulement' }))) return;
              await debrancherCapteurFc();
            }
            const rep = await choisir(type, false, { source: 'reglages', effacer });
            toast(rep.effacees ? `Accord retiré, mesures effacées de ${rep.effacees} sortie(s).` : 'Accord retiré.');
            redessiner();
          }
          if (b.dataset.action === 'fc-on') { b.disabled = true; await brancherCapteurFc(); majFc(); }
          if (b.dataset.action === 'fc-off') { await debrancherCapteurFc(); majFc(); }
        } catch (err) { if (err?.name !== 'NotFoundError') toast(err.message, 'erreur'); majFc(); }
      });
      r.addEventListener('change', async (e) => {
        if (e.target.matches('[data-auto-pause]')) {
          try { await api('/api/profil', { methode: 'PUT', corps: { profil: { autoPause: e.target.checked } } }); if (etat.moi) etat.moi.profil = { ...etat.moi.profil, autoPause: e.target.checked }; toast(e.target.checked ? 'Pause automatique activée.' : 'Pause automatique désactivée.'); } catch (err) { toast(err.message, 'erreur'); e.target.checked = !e.target.checked; }
        }
        if (e.target.matches('[data-fichier]')) {
          const f = e.target.files[0];
          e.target.value = '';
          if (f) importer(f).catch((err) => toast(err.message, 'erreur'));
        }
      });
    },
  };
}
