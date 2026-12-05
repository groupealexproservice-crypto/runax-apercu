#!/bin/bash
# Sauvegarde quotidienne de RUNAX : base SQLite (copie cohérente) et dossier des photos.
# Installation : copier dans /usr/local/bin/runax-sauvegarde, rendre exécutable, puis
# ajouter une tâche cron : 0 3 * * * /usr/local/bin/runax-sauvegarde
# Prérequis : paquet sqlite3 (apt install sqlite3).
set -euo pipefail

DONNEES=/var/lib/runax
DEST=/var/backups/runax
GARDER_JOURS=14
horodatage=$(date +%Y-%m-%d_%H%M)

install -d -m 700 "$DEST"

# 1) Copie cohérente de la base (ne pas copier le fichier brut pendant une écriture)
sqlite3 "$DONNEES/runax.sqlite" ".backup '$DEST/runax-$horodatage.sqlite'"

# 2) Photos, si le dossier existe
if [ -d "$DONNEES/photos" ]; then
  tar -C "$DONNEES" -czf "$DEST/photos-$horodatage.tar.gz" photos
fi

# 3) Rotation : suppression des sauvegardes plus anciennes que GARDER_JOURS jours
find "$DEST" -type f \( -name 'runax-*.sqlite' -o -name 'photos-*.tar.gz' \) -mtime +"$GARDER_JOURS" -delete

echo "Sauvegarde RUNAX terminée : $horodatage"
