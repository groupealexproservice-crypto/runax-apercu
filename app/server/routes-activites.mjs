// Activités : enregistrement (toujours privé, idempotent), liste, détail, modification,
// publication séparée (visibilité, description, album, carte), médias, export GPX, suppression.

import { effortValide } from '../shared/charge.mjs';
import { writeFileSync, readFileSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { erreur, lireJson, lireCorps } from './http.mjs';
import { empreinte, nettoyerJpeg, dimensionsJpeg } from './securite.mjs';
import { validerTrace, resumer } from '../shared/track.mjs';
import { masquer, apercu, rayonValide } from '../shared/confidentialite.mjs';
import { titreParDefaut } from '../shared/sports.mjs';
import { ecrireGpx } from '../shared/gpx.mjs';
import { isoLocal, isoValide } from '../shared/dates.mjs';
import { recordsBattus, nouvellesReussites, texteCelebration } from '../shared/reussites.mjs';
import { syntheseFractions } from '../shared/fractions.mjs';

const SOURCES = ['gps', 'sans-gps', 'gpx', 'fit'];
export const VISIBILITES_PUBLICATION = ['abonnes', 'club', 'membres'];
export const MEDIAS_MAX = 6;
export const MEDIA_OCTETS_MAX = 6 * 1024 * 1024;

export function idsMedias(base, activiteId) {
  return base.all('SELECT id FROM medias WHERE activite_id = ? ORDER BY ordre, cree_le', activiteId).map((m) => m.id);
}

/** Résumé compact pour les listes (jamais la trace complète). */
export function versListe(base, a, { proprietaire }) {
  const r = JSON.parse(a.resume);
  const segs = JSON.parse(a.trace).segments || [];
  const carte = proprietaire || a.carte_visible;
  const medias = idsMedias(base, a.id);
  return {
    id: a.id, titre: a.titre, sport: a.sport, debut: a.debut, jour: a.jour, visibilite: a.visibilite, source: a.source,
    publieLe: a.publie_le, carteVisible: !!a.carte_visible,
    distanceM: r.distanceM, dureeMs: r.dureeMs, allureSecKm: r.allureSecKm, complet: r.complet, efforts: r.efforts,
    seanceId: proprietaire ? a.seance_id : null, medias, photo: medias.length > 0, legende: a.legende,
    aVerifier: proprietaire ? !!a.doublon_de : undefined, doublonDe: proprietaire ? a.doublon_de || null : undefined,
    nbSeries: a.series ? JSON.parse(a.series).length : 0,
    effort: proprietaire ? a.effort ?? null : undefined,
    fractions: proprietaire ? syntheseFractions(r.fractions) : undefined,
    apercu: carte ? apercu(proprietaire ? segs : masquer(segs, a.masquage), 80) : [],
  };
}

export function routesActivites(r, h) {
  const { base } = h;

  function charger(ctx, id, { proprietaire = false } = {}) {
    const a = base.get('SELECT * FROM activites WHERE id = ?', id);
    if (!a || !h.peutVoir(ctx, a)) throw erreur(404, 'introuvable', 'Sortie introuvable.');
    if (proprietaire && a.utilisateur_id !== ctx.utilisateur.id) throw erreur(403, 'interdit', 'Seul l’auteur peut faire cela.');
    return a;
  }

  function supprimerFichier(id) {
    try { unlinkSync(path.join(h.dossierPhotos, `${id}.jpg`)); } catch { /* déjà absent */ }
  }

  const famille = (sp) => (['course', 'trail', 'piste'].includes(sp) ? 'course' : ['marche', 'randonnee'].includes(sp) ? 'marche' : sp);
  /** Sortie du même compte qui se chevauche dans le temps (≥ 50 % de la plus courte), même famille de sport. */
  function trouverDoublon(uid, sport, debut, resume) {
    const fin = debut + (resume.ecouleMs || resume.dureeMs || 0);
    const voisines = base.all('SELECT id, sport, debut, resume FROM activites WHERE utilisateur_id = ? AND debut BETWEEN ? AND ? AND doublon_de IS NULL', uid, debut - 6 * 3600e3, fin);
    for (const v of voisines) {
      if (famille(v.sport) !== famille(sport)) continue;
      const r = JSON.parse(v.resume);
      const vFin = v.debut + (r.ecouleMs || r.dureeMs || 0);
      const commun = Math.min(fin, vFin) - Math.max(debut, v.debut);
      const plusCourte = Math.min(fin - debut, vFin - v.debut);
      if (plusCourte > 0 && commun / plusCourte >= 0.5) return v;
    }
    return null;
  }
  h.trouverDoublon = trouverDoublon;
  /** Résumés sans la trace (records, réussites) : évite de relire chaque tracé GPS. */
  function resumesLegers(uid) {
    return base.all('SELECT id, sport, jour, titre, resume, doublon_de FROM activites WHERE utilisateur_id = ?', uid).map((a) => {
      const r = JSON.parse(a.resume);
      return { id: a.id, sport: a.sport, jour: a.jour, titre: a.titre, distanceM: r.distanceM, dureeMs: r.dureeMs, complet: r.complet, efforts: r.efforts, aVerifier: !!a.doublon_de };
    });
  }
  /** Carnet de séries (musculation) : exercice, répétitions, charge facultative en kg. */
  function validerSeries(series) {
    if (series == null) return null;
    if (!Array.isArray(series) || series.length > 200) throw erreur(400, 'series_invalides', 'Carnet de séries invalide.');
    return series.map((x) => {
      const exercice = String(x?.exercice || '').trim().slice(0, 60);
      const repetitions = Number(x?.repetitions);
      const chargeKg = x?.chargeKg === '' || x?.chargeKg == null ? null : Number(x.chargeKg);
      if (!exercice || !Number.isInteger(repetitions) || repetitions < 1 || repetitions > 500) throw erreur(400, 'series_invalides', 'Chaque série demande un exercice et un nombre de répétitions (1 à 500).');
      if (chargeKg != null && !(chargeKg >= 0 && chargeKg <= 500)) throw erreur(400, 'series_invalides', 'Charge entre 0 et 500 kg.');
      return { exercice, repetitions, chargeKg: chargeKg == null ? null : Math.round(chargeKg * 10) / 10 };
    });
  }

  r.post('/api/activites', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const b = await lireJson(ctx.req, 6 * 1024 * 1024);
    const id = String(b.id || '');
    if (!/^[0-9a-f-]{36}$/i.test(id)) throw erreur(400, 'id_invalide', 'Identifiant de sortie invalide.');
    let trace;
    try { trace = validerTrace(b.trace); } catch (e) { throw erreur(400, 'trace_invalide', e.message); }
    const source = SOURCES.includes(b.source) ? b.source : trace.gps ? 'gps' : 'sans-gps';
    const masquage = rayonValide(b.masquage) ? Number(b.masquage) : (u.profil.masquageDefaut ?? 200);
    const titre = String(b.titre || '').trim().slice(0, 80) || titreParDefaut(trace.sport, trace.debut);
    const legende = b.legende ? String(b.legende).trim().slice(0, 2000) : null;
    const jour = isoValide(b.jour) ? b.jour : isoLocal(trace.debut);
    const texteTrace = JSON.stringify(trace);
    const emp = empreinte(texteTrace);

    const existant = base.get('SELECT utilisateur_id, empreinte FROM activites WHERE id = ?', id);
    if (existant) {
      if (existant.utilisateur_id === u.id && existant.empreinte === emp) {
        return { ok: true, deja: true, activite: versListe(base, base.get('SELECT * FROM activites WHERE id = ?', id), { proprietaire: true }) };
      }
      throw erreur(409, 'conflit', 'Cet identifiant de sortie est déjà utilisé pour une autre sortie.');
    }
    // Même trace déjà enregistrée (même fichier importé deux fois, renvoi avec un autre identifiant) : une seule sortie.
    const memeTrace = base.get('SELECT * FROM activites WHERE utilisateur_id = ? AND empreinte = ?', u.id, emp);
    if (memeTrace) return { ok: true, deja: true, activite: versListe(base, memeTrace, { proprietaire: true }) };
    const resume = resumer(trace);
    // Même séance venue d'une autre source (téléphone, montre, import) : à vérifier, comptée une seule fois.
    const proche = trouverDoublon(u.id, trace.sport, trace.debut, resume);
    const series = validerSeries(b.series);
    // Chaussures : celles choisies, sinon celles par défaut pour ce sport (aucune si la personne n'en a pas).
    const materielId = b.materielId !== undefined ? h.verifierMateriel(u.id, b.materielId) : h.materielParDefaut(u.id, trace.sport);
    // Effort ressenti (1 à 10) : auto-évaluation facultative, visible par la personne seule.
    const effort = effortValide(b.effort);
    if (effort === undefined) throw erreur(400, 'effort_invalide', 'Effort ressenti : un nombre entier de 1 à 10.', { effort: 'De 1 à 10.' });
    // Enregistrer n'est pas publier : une nouvelle sortie est toujours privée.
    base.run(`INSERT INTO activites (id, utilisateur_id, sport, titre, debut, jour, visibilite, masquage, legende, seance_id, source, resume, trace, empreinte, cree_le, carte_visible, doublon_de, series, materiel_id, effort)
      VALUES (?, ?, ?, ?, ?, ?, 'prive', ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?)`,
    id, u.id, trace.sport, titre, trace.debut, jour, masquage, legende,
    b.seanceId ? String(b.seanceId).slice(0, 80) : null, source, JSON.stringify(resume), texteTrace, emp, Date.now(), proche?.id || null, series ? JSON.stringify(series) : null, materielId, effort);
    if (!proche) try { h.alerterUsure(u.id, materielId); } catch (e) { h.journal.error('[matériel]', e.message); }
    // Passages sur les segments (les siens et ceux partagés) : ne bloque jamais l'enregistrement.
    try { h.analyserTroncons?.(id); } catch (e) { h.journal.error('[segments]', e.message); }
    // Record personnel battu ou réussite obtenue : une seule notification, pour une sortie récente
    // (un import d'archives ne déclenche pas une avalanche) et jamais pour un doublon possible.
    if (!proche && trace.debut > h.maintenant() - 7 * 86400e3) {
      try {
        const apres = resumesLegers(u.id);
        const avant = apres.filter((a) => a.id !== id);
        const texte = texteCelebration(recordsBattus(avant, apres, id), nouvellesReussites(avant, apres));
        if (texte) h.notifier(u.id, 'reussite', texte, `#/activite/${id}`);
      } catch (e) { h.journal.error('[réussites]', e.message); }
    }
    ctx.statut = 201;
    return { ok: true, activite: versListe(base, base.get('SELECT * FROM activites WHERE id = ?', id), { proprietaire: true }) };
  });

  r.get('/api/activites', (ctx) => {
    const u = h.exigerConnexion(ctx);
    return base.all('SELECT * FROM activites WHERE utilisateur_id = ? ORDER BY debut DESC LIMIT 1000', u.id)
      .map((a) => versListe(base, a, { proprietaire: true }));
  });

  r.get('/api/activites/:id', (ctx) => {
    h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id);
    const proprio = a.utilisateur_id === ctx.utilisateur.id;
    const trace = JSON.parse(a.trace);
    const resume = JSON.parse(a.resume);
    const carte = proprio || a.carte_visible;
    const segments = !carte ? [] : proprio ? trace.segments : masquer(trace.segments, a.masquage);
    return {
      id: a.id, titre: a.titre, sport: a.sport, debut: a.debut, jour: a.jour, visibilite: a.visibilite, masquage: a.masquage,
      publieLe: a.publie_le, carteVisible: !!a.carte_visible, legende: a.legende, medias: idsMedias(base, a.id),
      source: a.source, seanceId: proprio ? a.seance_id : null, proprietaire: proprio, auteur: h.auteur(a.utilisateur_id),
      resume: proprio ? resume : { ...resume, rejets: undefined },
      trace: { segments, lacunes: carte ? trace.lacunes : [], pauses: trace.pauses, interruptions: proprio ? trace.interruptions : [] },
      masquee: !proprio && carte && a.masquage > 0, carteMasquee: !carte,
      series: a.series ? JSON.parse(a.series) : [],
      materiel: proprio && a.materiel_id ? (({ id, nom, type }) => ({ id, nom, type }))(base.get('SELECT id, nom, type FROM materiel WHERE id = ?', a.materiel_id) || {}) : null,
      effort: proprio ? a.effort ?? null : null,
      aVerifier: proprio ? !!a.doublon_de : false, doublon: proprio && a.doublon_de ? versListeSure(a.doublon_de, ctx) : null,
    };
  });

  function versListeSure(id, ctx) {
    const d = base.get('SELECT * FROM activites WHERE id = ? AND utilisateur_id = ?', id, ctx.utilisateur.id);
    return d ? versListe(base, d, { proprietaire: true }) : null;
  }

  /** Doublon possible : l'athlète choisit la sortie conservée. Une sortie acceptée compte une seule fois. */
  r.post('/api/activites/:id/rapprochement', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    if (!a.doublon_de) throw erreur(400, 'rien_a_verifier', 'Cette sortie n’est pas marquée « à vérifier ».');
    const autre = base.get('SELECT * FROM activites WHERE id = ? AND utilisateur_id = ?', a.doublon_de, u.id);
    const b = await lireJson(ctx.req);
    const supprimer = (x) => {
      for (const m of base.all('SELECT id FROM medias WHERE activite_id = ?', x.id)) supprimerFichier(m.id);
      base.run('DELETE FROM activites WHERE id = ?', x.id);
    };
    if (b.choix === 'distinctes' || !autre) {
      base.run('UPDATE activites SET doublon_de = NULL WHERE id = ?', a.id);
      return { ok: true, garde: [a.id, autre?.id].filter(Boolean) };
    }
    if (b.choix === 'garder_celle_ci') {
      base.transaction(() => {
        base.run('UPDATE activites SET doublon_de = NULL, seance_id = COALESCE(seance_id, ?) WHERE id = ?', autre.seance_id, a.id);
        supprimer(autre);
      });
      return { ok: true, garde: [a.id] };
    }
    if (b.choix === 'garder_autre') {
      base.transaction(() => {
        if (a.seance_id && !autre.seance_id) base.run('UPDATE activites SET seance_id = ? WHERE id = ?', a.seance_id, autre.id);
        supprimer(a);
      });
      return { ok: true, garde: [autre.id] };
    }
    throw erreur(400, 'champs_invalides', 'Choix : garder_celle_ci, garder_autre ou distinctes.');
  });

  r.patch('/api/activites/:id', async (ctx) => {
    h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    const b = await lireJson(ctx.req);
    const titre = b.titre !== undefined ? String(b.titre).trim().slice(0, 80) || a.titre : a.titre;
    const masquage = b.masquage !== undefined && rayonValide(b.masquage) ? Number(b.masquage) : a.masquage;
    const legende = b.legende !== undefined ? (String(b.legende || '').trim().slice(0, 2000) || null) : a.legende;
    const carte = b.carteVisible !== undefined ? (b.carteVisible ? 1 : 0) : a.carte_visible;
    const seance = b.seanceId !== undefined ? (b.seanceId ? String(b.seanceId).slice(0, 80) : null) : a.seance_id;
    const materiel = b.materielId !== undefined ? h.verifierMateriel(a.utilisateur_id, b.materielId) : a.materiel_id;
    const effort = b.effort !== undefined ? effortValide(b.effort) : a.effort;
    if (effort === undefined) throw erreur(400, 'effort_invalide', 'Effort ressenti : un nombre entier de 1 à 10.', { effort: 'De 1 à 10.' });
    base.run('UPDATE activites SET titre = ?, masquage = ?, legende = ?, carte_visible = ?, seance_id = ?, materiel_id = ?, effort = ? WHERE id = ?', titre, masquage, legende, carte, seance, materiel, effort, a.id);
    if (materiel !== a.materiel_id && !a.doublon_de) h.alerterUsure(a.utilisateur_id, materiel);
    return { ok: true };
  });

  /** Publier (ou modifier la publication) : seule façon de rendre une sortie visible par d'autres. */
  r.post('/api/activites/:id/publication', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    const b = await lireJson(ctx.req);
    if (a.source === 'strava') throw erreur(403, 'strava_prive', 'Une sortie importée de Strava reste privée dans RUNAX.');
    if (!VISIBILITES_PUBLICATION.includes(b.visibilite)) throw erreur(400, 'visibilite_requise', 'Choisis qui peut voir cette publication.');
    if (b.visibilite === 'membres' && u.profil.profilPublic !== true) {
      throw erreur(400, 'profil_prive', 'Ton profil est privé : publie pour tes abonnés ou le Club, ou rends ton profil public.');
    }
    if (b.visibilite === 'club' && h.statutClub(u.id) !== 'membre') throw erreur(400, 'hors_club', 'Réservé aux membres validés du Club RUNAX.');
    const titre = b.titre !== undefined ? String(b.titre).trim().slice(0, 80) || a.titre : a.titre;
    const legende = b.legende !== undefined ? (String(b.legende || '').trim().slice(0, 2000) || null) : a.legende;
    const masquage = rayonValide(b.masquage) ? Number(b.masquage) : a.masquage;
    const carte = b.carteVisible === false ? 0 : 1;
    base.run('UPDATE activites SET visibilite = ?, titre = ?, legende = ?, masquage = ?, carte_visible = ?, publie_le = COALESCE(publie_le, ?) WHERE id = ?',
      b.visibilite, titre, legende, masquage, carte, Date.now(), a.id);
    return { ok: true, activite: versListe(base, base.get('SELECT * FROM activites WHERE id = ?', a.id), { proprietaire: true }) };
  });

  /** Retirer du fil : la sortie redevient privée ; réactions et commentaires sont conservés mais invisibles. */
  r.delete('/api/activites/:id/publication', (ctx) => {
    h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    base.run("UPDATE activites SET visibilite = 'prive', publie_le = NULL WHERE id = ?", a.id);
    return { ok: true };
  });

  r.delete('/api/activites/:id', (ctx) => {
    h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    const medias = idsMedias(base, a.id);
    base.run('DELETE FROM activites WHERE id = ?', a.id);
    medias.forEach(supprimerFichier);
    return { ok: true };
  });

  // --- Médias (album de la sortie) ----------------------------------------
  r.post('/api/activites/:id/medias', async (ctx) => {
    const u = h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    const n = base.get('SELECT COUNT(*) n FROM medias WHERE activite_id = ?', a.id).n;
    if (n >= MEDIAS_MAX) throw erreur(400, 'album_plein', `${MEDIAS_MAX} photos au plus par sortie.`);
    const brut = await lireCorps(ctx.req, MEDIA_OCTETS_MAX);
    let propre;
    try { propre = nettoyerJpeg(brut); } catch (e) { throw erreur(400, 'image_invalide', e.message); }
    const dim = dimensionsJpeg(propre);
    if (!dim || dim.largeur > 4096 || dim.hauteur > 4096) throw erreur(400, 'image_invalide', 'Image trop grande ou illisible (4096 px au plus).');
    const id = h.id();
    writeFileSync(path.join(h.dossierPhotos, `${id}.jpg`), propre);
    base.run('INSERT INTO medias (id, activite_id, utilisateur_id, ordre, largeur, hauteur, cree_le) VALUES (?, ?, ?, ?, ?, ?, ?)', id, a.id, u.id, n, dim.largeur, dim.hauteur, Date.now());
    ctx.statut = 201;
    return { ok: true, id };
  });

  r.delete('/api/activites/:id/medias/:mid', (ctx) => {
    h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    const m = base.get('SELECT id FROM medias WHERE id = ? AND activite_id = ?', ctx.params.mid, a.id);
    if (!m) throw erreur(404, 'introuvable', 'Photo introuvable.');
    base.run('DELETE FROM medias WHERE id = ?', m.id);
    supprimerFichier(m.id);
    return { ok: true };
  });

  r.get('/api/medias/:mid', (ctx) => {
    h.exigerConnexion(ctx);
    const m = base.get('SELECT * FROM medias WHERE id = ?', ctx.params.mid);
    if (!m) throw erreur(404, 'introuvable', 'Photo introuvable.');
    charger(ctx, m.activite_id);
    ctx.fini = true;
    ctx.res.writeHead(200, { 'Content-Type': 'image/jpeg', 'Cache-Control': 'private, max-age=300', 'X-Content-Type-Options': 'nosniff' });
    ctx.res.end(readFileSync(path.join(h.dossierPhotos, `${m.id}.jpg`)));
  });

  r.get('/api/activites/:id/gpx', (ctx) => {
    h.exigerConnexion(ctx);
    const a = charger(ctx, ctx.params.id, { proprietaire: true });
    const t = JSON.parse(a.trace);
    ctx.fini = true;
    ctx.res.writeHead(200, {
      'Content-Type': 'application/gpx+xml; charset=utf-8', 'Cache-Control': 'no-store',
      'Content-Disposition': `attachment; filename="runax-${a.jour}.gpx"`,
    });
    ctx.res.end(ecrireGpx({ titre: a.titre, sport: a.sport, segments: t.segments }));
  });
}
