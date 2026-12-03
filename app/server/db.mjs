// Base de données SQLite (module node:sqlite, intégré à Node.js 22).
// Un seul fichier : donnees/runax.sqlite. Les photos sont dans donnees/photos/.

import { DatabaseSync } from 'node:sqlite';
import { mkdirSync } from 'node:fs';
import path from 'node:path';

const SCHEMA = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS utilisateurs (
  id TEXT PRIMARY KEY, courriel TEXT UNIQUE NOT NULL, nom TEXT NOT NULL, mdp TEXT NOT NULL,
  courriel_verifie INTEGER NOT NULL DEFAULT 0, profil TEXT NOT NULL DEFAULT '{}', photo TEXT, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS sessions (
  empreinte TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  libelle TEXT, cree_le INTEGER NOT NULL, vu_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS jetons (
  empreinte TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  type TEXT NOT NULL, expire_le INTEGER NOT NULL, utilise INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS activites (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  sport TEXT NOT NULL, titre TEXT NOT NULL, debut INTEGER NOT NULL, jour TEXT NOT NULL,
  visibilite TEXT NOT NULL DEFAULT 'prive', masquage INTEGER NOT NULL DEFAULT 200, legende TEXT, photo TEXT,
  seance_id TEXT, source TEXT NOT NULL DEFAULT 'gps', resume TEXT NOT NULL, trace TEXT NOT NULL,
  empreinte TEXT NOT NULL, cree_le INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS activites_utilisateur ON activites(utilisateur_id, debut DESC);
CREATE INDEX IF NOT EXISTS activites_visibilite ON activites(visibilite, debut DESC);
CREATE TABLE IF NOT EXISTS reactions (
  activite_id TEXT NOT NULL REFERENCES activites(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL, PRIMARY KEY (activite_id, utilisateur_id));
CREATE TABLE IF NOT EXISTS commentaires (
  id TEXT PRIMARY KEY, activite_id TEXT NOT NULL REFERENCES activites(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  parent_id TEXT REFERENCES commentaires(id) ON DELETE CASCADE, texte TEXT NOT NULL, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS plans (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  actif INTEGER NOT NULL, contenu TEXT NOT NULL, cree_le INTEGER NOT NULL, modifie_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS plan_versions (
  plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE, version INTEGER NOT NULL,
  contenu TEXT NOT NULL, cree_le INTEGER NOT NULL, PRIMARY KEY (plan_id, version));
CREATE TABLE IF NOT EXISTS plan_changements (
  id TEXT PRIMARY KEY, plan_id TEXT NOT NULL REFERENCES plans(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  type TEXT NOT NULL, statut TEXT NOT NULL, version_avant INTEGER NOT NULL, version_apres INTEGER,
  auteur_id TEXT, auteur_role TEXT NOT NULL, motif TEXT, details TEXT NOT NULL, cle TEXT,
  cree_le INTEGER NOT NULL, traite_par TEXT, traite_le INTEGER, commentaire TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS plan_changements_cle ON plan_changements(utilisateur_id, cle);
CREATE INDEX IF NOT EXISTS plan_changements_plan ON plan_changements(plan_id, cree_le DESC);
CREATE TABLE IF NOT EXISTS coaching_dossiers (
  athlete_id TEXT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
  coach_id TEXT REFERENCES utilisateurs(id) ON DELETE SET NULL,
  statut TEXT NOT NULL, formule TEXT, source TEXT NOT NULL, debut INTEGER, fin INTEGER, maj_par TEXT, maj_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS coaching_historique (
  id TEXT PRIMARY KEY, athlete_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  evenement TEXT NOT NULL, details TEXT, par TEXT, le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS assistant_messages (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  role TEXT NOT NULL, mode TEXT NOT NULL, contenu TEXT NOT NULL, donnees TEXT, cle TEXT, cree_le INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS assistant_messages_cle ON assistant_messages(utilisateur_id, cle);
CREATE INDEX IF NOT EXISTS assistant_messages_fil ON assistant_messages(utilisateur_id, cree_le);
CREATE TABLE IF NOT EXISTS calendriers (
  utilisateur_id TEXT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
  empreinte TEXT NOT NULL UNIQUE, cree_le INTEGER NOT NULL, dernier_acces INTEGER);
CREATE TABLE IF NOT EXISTS coaching_messages (
  id TEXT PRIMARY KEY, athlete_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  auteur_id TEXT REFERENCES utilisateurs(id) ON DELETE SET NULL, role TEXT NOT NULL, texte TEXT NOT NULL, cle TEXT, cree_le INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS coaching_messages_cle ON coaching_messages(athlete_id, cle);
CREATE TABLE IF NOT EXISTS liens_profil (
  utilisateur_id TEXT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
  empreinte TEXT NOT NULL UNIQUE, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS invitations (
  id TEXT PRIMARY KEY, expediteur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  destinataire_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, groupe_id TEXT,
  message TEXT, statut TEXT NOT NULL, cree_le INTEGER NOT NULL, repondu_le INTEGER);
CREATE TABLE IF NOT EXISTS suivis_direct (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  empreinte TEXT NOT NULL UNIQUE, sport TEXT, precis INTEGER NOT NULL DEFAULT 0, position TEXT, maj_le INTEGER,
  cree_le INTEGER NOT NULL, expire_le INTEGER NOT NULL, arrete_le INTEGER);
CREATE TABLE IF NOT EXISTS competitions (
  id TEXT PRIMARY KEY, evenement_id TEXT NOT NULL UNIQUE REFERENCES evenements(id) ON DELETE CASCADE,
  distance_m INTEGER NOT NULL, depart_le INTEGER NOT NULL, chronometreur TEXT NOT NULL, statut TEXT NOT NULL,
  officiel_le INTEGER, corrige_le INTEGER, maj_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS points_controle (
  competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE, id TEXT NOT NULL,
  nom TEXT NOT NULL, distance_m INTEGER, ordre INTEGER NOT NULL, PRIMARY KEY (competition_id, id));
CREATE TABLE IF NOT EXISTS dossards (
  competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE, numero TEXT NOT NULL,
  utilisateur_id TEXT REFERENCES utilisateurs(id) ON DELETE SET NULL, statut TEXT NOT NULL, public INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (competition_id, numero));
CREATE UNIQUE INDEX IF NOT EXISTS dossards_utilisateur ON dossards (competition_id, utilisateur_id) WHERE utilisateur_id IS NOT NULL;
CREATE TABLE IF NOT EXISTS passages (
  competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE, id TEXT NOT NULL, numero TEXT NOT NULL,
  point_id TEXT NOT NULL, temps_ms INTEGER NOT NULL, corrige INTEGER NOT NULL DEFAULT 0, recu_le INTEGER NOT NULL,
  PRIMARY KEY (competition_id, id));
CREATE TABLE IF NOT EXISTS corrections (
  id TEXT PRIMARY KEY, competition_id TEXT NOT NULL REFERENCES competitions(id) ON DELETE CASCADE, numero TEXT NOT NULL,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, motif TEXT NOT NULL, statut TEXT NOT NULL,
  reponse TEXT, traite_par TEXT, traite_le INTEGER, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS connexions (
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, fournisseur TEXT NOT NULL,
  jetons TEXT NOT NULL, compte TEXT, etat TEXT NOT NULL, cree_le INTEGER NOT NULL, synchro_le INTEGER,
  PRIMARY KEY (utilisateur_id, fournisseur));
CREATE TABLE IF NOT EXISTS oauth_etats (
  empreinte TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  fournisseur TEXT NOT NULL, expire_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS essais_terrain (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  rapport TEXT NOT NULL, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS push_abonnements (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, endpoint TEXT NOT NULL,
  p256dh TEXT NOT NULL, auth TEXT NOT NULL, appareil TEXT, cree_le INTEGER NOT NULL, dernier_envoi INTEGER, echecs INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS push_rappels (
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, jour TEXT NOT NULL, PRIMARY KEY (utilisateur_id, jour));
CREATE TABLE IF NOT EXISTS troncons (
  id TEXT PRIMARY KEY, createur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, nom TEXT NOT NULL, sport TEXT NOT NULL,
  distance_m INTEGER NOT NULL, points TEXT NOT NULL, emprise TEXT NOT NULL, public INTEGER NOT NULL DEFAULT 0, test INTEGER NOT NULL DEFAULT 0, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS efforts_troncon (
  troncon_id TEXT NOT NULL REFERENCES troncons(id) ON DELETE CASCADE, activite_id TEXT NOT NULL REFERENCES activites(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, debut INTEGER NOT NULL, duree_ms INTEGER NOT NULL,
  PRIMARY KEY (troncon_id, activite_id, debut));
CREATE INDEX IF NOT EXISTS efforts_troncon_classement ON efforts_troncon(troncon_id, duree_ms);
CREATE TABLE IF NOT EXISTS paiements (
  cle TEXT PRIMARY KEY, sujet TEXT NOT NULL, commande TEXT, courriel TEXT, formule TEXT, paye_le INTEGER,
  resultat TEXT NOT NULL, en_attente INTEGER NOT NULL DEFAULT 0, recu_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS club (
  utilisateur_id TEXT PRIMARY KEY REFERENCES utilisateurs(id) ON DELETE CASCADE,
  statut TEXT NOT NULL, message TEXT, demande_le INTEGER NOT NULL, decide_le INTEGER, decide_par TEXT);
CREATE TABLE IF NOT EXISTS evenements (
  id TEXT PRIMARY KEY, type TEXT NOT NULL, titre TEXT NOT NULL, description TEXT, debut INTEGER NOT NULL,
  lieu TEXT NOT NULL, distance_km REAL, niveau TEXT, places INTEGER, reserve_club INTEGER NOT NULL DEFAULT 0,
  annule INTEGER NOT NULL DEFAULT 0, cree_par TEXT, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS inscriptions (
  evenement_id TEXT NOT NULL REFERENCES evenements(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  statut TEXT NOT NULL, cree_le INTEGER NOT NULL, PRIMARY KEY (evenement_id, utilisateur_id));
CREATE TABLE IF NOT EXISTS defis (
  id TEXT PRIMARY KEY, titre TEXT NOT NULL, description TEXT, mode TEXT NOT NULL, mesure TEXT NOT NULL,
  cible REAL NOT NULL, sports TEXT NOT NULL, debut TEXT NOT NULL, fin TEXT NOT NULL,
  annule INTEGER NOT NULL DEFAULT 0, cree_par TEXT, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS participations (
  defi_id TEXT NOT NULL REFERENCES defis(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  visible INTEGER NOT NULL DEFAULT 1, cree_le INTEGER NOT NULL, PRIMARY KEY (defi_id, utilisateur_id));
CREATE TABLE IF NOT EXISTS ressentis (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  jour TEXT NOT NULL, zone TEXT NOT NULL, cote TEXT, intensite INTEGER NOT NULL, note TEXT, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS parcours (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  nom TEXT NOT NULL, origine TEXT NOT NULL, sport TEXT, distance_m REAL, denivele_m REAL,
  segments TEXT NOT NULL, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS notifications (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  type TEXT NOT NULL, texte TEXT NOT NULL, lien TEXT, lu INTEGER NOT NULL DEFAULT 0, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS abonnements (
  suiveur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  suivi_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  statut TEXT NOT NULL, cree_le INTEGER NOT NULL, PRIMARY KEY (suiveur_id, suivi_id));
CREATE INDEX IF NOT EXISTS abonnements_suivi ON abonnements(suivi_id, statut);
CREATE TABLE IF NOT EXISTS blocages (
  bloqueur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  bloque_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  cree_le INTEGER NOT NULL, PRIMARY KEY (bloqueur_id, bloque_id));
CREATE TABLE IF NOT EXISTS medias (
  id TEXT PRIMARY KEY, activite_id TEXT NOT NULL REFERENCES activites(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  ordre INTEGER NOT NULL, largeur INTEGER, hauteur INTEGER, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS conversations (
  id TEXT PRIMARY KEY, a_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  b_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, cree_le INTEGER NOT NULL, maj_le INTEGER NOT NULL, UNIQUE (a_id, b_id));
CREATE TABLE IF NOT EXISTS messages (
  id TEXT PRIMARY KEY, conversation_id TEXT NOT NULL REFERENCES conversations(id) ON DELETE CASCADE,
  auteur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE, texte TEXT NOT NULL, lu INTEGER NOT NULL DEFAULT 0, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS groupes (
  id TEXT PRIMARY KEY, nom TEXT NOT NULL, description TEXT, prive INTEGER NOT NULL DEFAULT 0, createur_id TEXT, cree_le INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS groupe_membres (
  groupe_id TEXT NOT NULL REFERENCES groupes(id) ON DELETE CASCADE,
  utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  role TEXT NOT NULL, statut TEXT NOT NULL, cree_le INTEGER NOT NULL, PRIMARY KEY (groupe_id, utilisateur_id));
CREATE TABLE IF NOT EXISTS discussions (
  id TEXT PRIMARY KEY, espace TEXT NOT NULL, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  texte TEXT NOT NULL, cree_le INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS discussions_espace ON discussions(espace, cree_le DESC);
CREATE TABLE IF NOT EXISTS materiel (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  nom TEXT NOT NULL, marque TEXT, type TEXT NOT NULL DEFAULT 'chaussures', sports TEXT NOT NULL DEFAULT '[]',
  distance_initiale_m INTEGER NOT NULL DEFAULT 0, limite_m INTEGER, alerte_niveau INTEGER NOT NULL DEFAULT 0,
  retire_le INTEGER, cree_le INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS materiel_utilisateur ON materiel(utilisateur_id);
CREATE TABLE IF NOT EXISTS seances_perso (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  nom TEXT NOT NULL, type TEXT NOT NULL, blocs TEXT NOT NULL, utilisations INTEGER NOT NULL DEFAULT 0,
  utilisee_le INTEGER, cree_le INTEGER NOT NULL, modifie_le INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS seances_perso_utilisateur ON seances_perso(utilisateur_id);
CREATE TABLE IF NOT EXISTS notes_coach (
  id TEXT PRIMARY KEY, athlete_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  coach_id TEXT REFERENCES utilisateurs(id) ON DELETE SET NULL, seance_id TEXT NOT NULL, genre TEXT NOT NULL,
  date TEXT NOT NULL, libelle TEXT, texte TEXT NOT NULL, lu_le INTEGER, cree_le INTEGER NOT NULL, maj_le INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS notes_coach_seance ON notes_coach(athlete_id, seance_id, genre);
CREATE TABLE IF NOT EXISTS points_forme (
  id TEXT PRIMARY KEY, utilisateur_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  seance_id TEXT NOT NULL, jour TEXT NOT NULL, type TEXT, libelle TEXT, sommeil TEXT NOT NULL, energie TEXT NOT NULL,
  jambes TEXT NOT NULL, douleur TEXT NOT NULL, action TEXT NOT NULL, choix TEXT, cree_le INTEGER NOT NULL, maj_le INTEGER NOT NULL);
CREATE UNIQUE INDEX IF NOT EXISTS points_forme_seance ON points_forme(utilisateur_id, seance_id);
CREATE TABLE IF NOT EXISTS modeles_coach (
  id TEXT PRIMARY KEY, coach_id TEXT NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
  genre TEXT NOT NULL, titre TEXT NOT NULL, texte TEXT NOT NULL, utilisations INTEGER NOT NULL DEFAULT 0,
  cree_le INTEGER NOT NULL, maj_le INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS modeles_coach_coach ON modeles_coach(coach_id);
CREATE TABLE IF NOT EXISTS signalements (
  id TEXT PRIMARY KEY, cible_type TEXT NOT NULL, cible_id TEXT NOT NULL, utilisateur_id TEXT NOT NULL,
  motif TEXT NOT NULL, traite INTEGER NOT NULL DEFAULT 0, cree_le INTEGER NOT NULL);
`;

/** Ajoute les colonnes des versions récentes aux bases créées avant elles. */
function migrer(db) {
  const colonnes = (t) => db.prepare(`PRAGMA table_info(${t})`).all().map((c) => c.name);
  if (!colonnes('activites').includes('publie_le')) db.exec('ALTER TABLE activites ADD COLUMN publie_le INTEGER');
  if (!colonnes('activites').includes('carte_visible')) db.exec('ALTER TABLE activites ADD COLUMN carte_visible INTEGER NOT NULL DEFAULT 1');
  if (!colonnes('evenements').includes('photo')) db.exec('ALTER TABLE evenements ADD COLUMN photo TEXT');
  if (!colonnes('utilisateurs').includes('couverture')) db.exec('ALTER TABLE utilisateurs ADD COLUMN couverture TEXT');
  // Ancienne photo unique d'une sortie → premier média de l'album.
  for (const a of db.prepare("SELECT id, utilisateur_id, photo, cree_le FROM activites WHERE photo IS NOT NULL").all()) {
    db.prepare('INSERT OR IGNORE INTO medias (id, activite_id, utilisateur_id, ordre, cree_le) VALUES (?, ?, ?, 0, ?)').run(a.photo, a.id, a.utilisateur_id, a.cree_le);
    db.prepare('UPDATE activites SET photo = NULL WHERE id = ?').run(a.id);
  }
  db.exec("UPDATE activites SET publie_le = cree_le WHERE visibilite <> 'prive' AND publie_le IS NULL");
  // Rapprochement des doublons (téléphone, montre, import) et carnet de séries (musculation).
  if (!colonnes('activites').includes('doublon_de')) db.exec('ALTER TABLE activites ADD COLUMN doublon_de TEXT');
  if (!colonnes('activites').includes('series')) db.exec('ALTER TABLE activites ADD COLUMN series TEXT');
  db.exec('CREATE INDEX IF NOT EXISTS activites_empreinte ON activites(utilisateur_id, empreinte)');
  // Matériel (chaussures) associé à une sortie.
  if (!colonnes('activites').includes('materiel_id')) db.exec('ALTER TABLE activites ADD COLUMN materiel_id TEXT');
  if (!colonnes('activites').includes('effort')) db.exec('ALTER TABLE activites ADD COLUMN effort INTEGER');
  db.exec('CREATE INDEX IF NOT EXISTS activites_materiel ON activites(materiel_id)');
  // Plans versionnés : les plans existants deviennent la version 1, sans perte de contenu.
  if (!colonnes('plans').includes('version')) db.exec('ALTER TABLE plans ADD COLUMN version INTEGER NOT NULL DEFAULT 1');
  if (!colonnes('plans').includes('recalcule_semaine')) db.exec('ALTER TABLE plans ADD COLUMN recalcule_semaine INTEGER');
  for (const p of db.prepare('SELECT p.id, p.version, p.contenu, p.modifie_le FROM plans p LEFT JOIN plan_versions v ON v.plan_id = p.id AND v.version = p.version WHERE v.plan_id IS NULL').all()) {
    db.prepare('INSERT INTO plan_versions (plan_id, version, contenu, cree_le) VALUES (?, ?, ?, ?)').run(p.id, p.version, p.contenu, p.modifie_le);
  }
}

export function ouvrirBase(dossier) {
  mkdirSync(dossier, { recursive: true });
  mkdirSync(path.join(dossier, 'photos'), { recursive: true });
  const db = new DatabaseSync(path.join(dossier, 'runax.sqlite'));
  db.exec(SCHEMA);
  migrer(db);
  const cache = new Map();
  const st = (sql) => {
    let s = cache.get(sql);
    if (!s) { s = db.prepare(sql); cache.set(sql, s); }
    return s;
  };
  return {
    db,
    get: (sql, ...p) => st(sql).get(...p),
    all: (sql, ...p) => st(sql).all(...p),
    run: (sql, ...p) => st(sql).run(...p),
    transaction(fn) {
      db.exec('BEGIN');
      try { const r = fn(); db.exec('COMMIT'); return r; } catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    fermer: () => db.close(),
  };
}
