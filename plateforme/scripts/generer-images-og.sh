#!/usr/bin/env bash
# Génère les images de partage (Open Graph et Twitter), 1200 × 630, une par page et une par cours.
# Outils : ffmpeg (librsvg, pour le logo) et ImageMagick (convert). Les images produites sont
# versionnées dans public/og, la CI n'a donc besoin d'aucun de ces outils.
# Usage : bash scripts/generer-images-og.sh   (depuis le dossier plateforme)
set -euo pipefail
# Les majuscules accentuées (« È ») demandent une locale UTF-8.
export LC_ALL=C.UTF-8

racine="$(cd "$(dirname "$0")/.." && pwd)"
sortie="$racine/public/og"
travail="$(mktemp -d)"
trap 'rm -rf "$travail"' EXIT

titre_police="$racine/node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-800-normal.woff"
texte_police="$racine/node_modules/@fontsource/barlow/files/barlow-latin-400-normal.woff"
graphite='#111114'
craie='#F5F4F1'
gris='#A3A1A8'
signal='#FF6038'

mkdir -p "$sortie"

# Logo en image matricielle : 280 × 70 pour les images, 512 × 128 pour Organization.logo.
ffmpeg -hide_banner -loglevel error -y -c:v librsvg -width 560 -height 140 \
  -i "$racine/public/logo/runax-logo-officiel.svg" -frames:v 1 "$travail/logo.png"
ffmpeg -hide_banner -loglevel error -y -c:v librsvg -width 512 -height 128 \
  -i "$racine/public/logo/runax-logo-officiel.svg" -frames:v 1 "$racine/public/logo/runax-logo-512.png"

image() {
  local nom="$1" titre="$2" soustitre="$3"
  convert -size 1200x630 "xc:$graphite" \
    \( "$travail/logo.png" -resize 280x \) -geometry +80+64 -composite \
    -fill "$signal" -draw 'rectangle 80,200 176,208' \
    \( -size 1040x210 -background none -fill "$craie" -font "$titre_police" \
       -pointsize 88 -interline-spacing -6 -gravity northwest caption:"${titre^^}" \) -geometry +80+232 -composite \
    \( -size 1040x90 -background none -fill "$gris" -font "$texte_police" -pointsize 34 \
       -gravity northwest caption:"$soustitre" \) -geometry +80+490 -composite \
    -fill "$gris" -font "$titre_police" -pointsize 28 -gravity southeast \
    -annotate +80+48 'BEYOND YOUR LIMITS' \
    -strip -define png:compression-level=9 -colors 64 "$sortie/$nom.png"
}

image accueil 'Courir mieux, longtemps' 'Piste, route et trail, avec un athlète et coach à Montréal.'
image methode 'La méthode RUNAX' 'Progressivité, intensité maîtrisée, récupération et régularité.'
image programmes 'Programmes' 'Piste, route ou trail : une discipline au choix.'
image programmePiste 'Programme piste' 'Objectifs, niveaux, semaine type et séances.'
image programmeRoute 'Programme route' 'Objectifs, niveaux, semaine type et séances.'
image programmeTrail 'Programme trail' 'Objectifs, niveaux, semaine type et séances.'
image plan 'Mon plan d’entraînement' 'Neuf questions, puis un plan en semaines et en phases.'
image planCalendrier 'Calendrier de mon plan' 'Chaque séance, semaine par semaine.'
image progression 'Ma progression' 'Volume, régularité et records personnels.'
image mesDonnees 'Mes données' 'Voir, exporter ou supprimer ce qui est gardé sur votre appareil.'
image outils 'Des outils qui servent' 'Allures, chronomètre, minuteur et import de traces.'
image outilMinuteur 'Minuteur d’intervalles' 'Répétitions, efforts et récupérations, hors ligne.'
image outilAllures 'Calculateur d’allures' 'Allures, temps de passage et prédictions.'
image outilChronometre 'Chronomètre' 'Départ, pause, reprise, tours et écarts.'
image outilImport 'Import GPX, TCX et FIT' 'Analyse dans le navigateur, sans envoi de fichier.'
image cours 'Vidéothèque' 'Technique, renforcement, mobilité et récupération.'
image abonnement 'Abonnement' 'Une offre, une discipline au choix.'
image courseGratuite 'Course gratuite à Montréal' 'Chaque semaine, ouverte à tous les niveaux.'
image athleteCoach 'Alexandre Ben Amor' 'Athlète et coach.'
image faq 'Questions fréquentes' 'Abonnement, programmes, outils et données.'
image confidentialite 'Confidentialité' 'Vos données et vos droits.'
image conditions 'Conditions d’utilisation' 'Les règles d’utilisation de RUNAX.'
image avertissementSante 'Avertissement santé' 'Courir en sécurité.'
image licences 'Licences' 'Polices, images et vidéos.'
image temoins 'Témoins' 'Vos choix de témoins et de mesure d’audience.'

# Un visuel par cours, titre et résumé tirés du contenu.
for fichier in "$racine"/src/content/cours/fr/*.md; do
  slug="$(basename "$fichier" .md)"
  titre="$(sed -n "s/^titre: '\(.*\)'$/\1/p" "$fichier" | head -1)"
  image "cours-$slug" "$titre" 'Vidéothèque RUNAX'
done

echo "Images de partage générées dans $sortie"
