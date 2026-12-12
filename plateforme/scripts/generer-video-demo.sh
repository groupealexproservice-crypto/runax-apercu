#!/usr/bin/env sh
# Génère la vidéo de démonstration du lecteur (public/videos/demo-lecteur) avec ffmpeg.
# Composition graphique sans personne, sans son, créée pour RUNAX : aucune licence tierce.
set -eu
cd "$(dirname "$0")/.."
POLICE=node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff
DOSSIER=public/videos/demo-lecteur
mkdir -p "$DOSSIER"
TEXTE="fontfile=$POLICE:fontcolor=0xF5F4F1"
FILTRE="drawbox=x=0:y=ih-12:w=iw*t/30:h=12:color=0xF5F4F1@0.9:t=fill,\
drawtext=$TEXTE:fontsize=40:x=80:y=80:text='DÉMONSTRATION DU LECTEUR',\
drawtext=$TEXTE:fontsize=110:x=80:y=(h-th)/2:text='SOUS-TITRES':enable='lt(t,10)',\
drawtext=$TEXTE:fontsize=110:x=80:y=(h-th)/2:text='CHAPITRES':enable='between(t,10,20)',\
drawtext=$TEXTE:fontsize=110:x=80:y=(h-th)/2:text='VITESSE ET CLAVIER':enable='gte(t,20)',\
drawtext=$TEXTE:fontsize=34:x=80:y=h-110:text='Exemple, aucune leçon de course'"
ffmpeg -y -loglevel error -f lavfi -i "color=c=0x111114:s=1280x720:r=24:d=30" \
  -vf "$FILTRE" -c:v libvpx-vp9 -b:v 0 -crf 45 -row-mt 1 -an "$DOSSIER/video.webm"
ffmpeg -y -loglevel error -f lavfi -i "color=c=0x111114:s=1280x720:r=24:d=30" \
  -vf "$FILTRE" -c:v libx264 -preset veryslow -crf 32 -pix_fmt yuv420p -movflags +faststart -an \
  "$DOSSIER/video.mp4"
ffmpeg -y -loglevel error -ss 2 -i "$DOSSIER/video.mp4" -frames:v 1 -q:v 6 "$DOSSIER/affiche.jpg"
