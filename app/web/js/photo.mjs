// Préparation d'une photo avant l'envoi : orientation corrigée, 1600 px au plus,
// réencodage JPEG. Le réencodage supprime les métadonnées (dont la position GPS de la prise de vue).
// Le serveur retire aussi tout bloc de métadonnées restant.
// HEIC/HEIF : acceptés seulement si le navigateur peut les décoder (souvent iPhone Safari récent) ;
// sinon message clair — aucune conversion serveur HEIC (pas de dépendance payante ni de binaire).

export const COTE_MAX = 1600;

/** Analyse type / nom de fichier (testable hors navigateur). */
export function diagnostiquerImage(fichier) {
  const type = String(fichier?.type || '').toLowerCase();
  const nom = String(fichier?.name || '').toLowerCase();
  const heic = /heic|heif/.test(type) || /\.heic$|\.heif$/.test(nom);
  const png = type === 'image/png' || /\.png$/.test(nom);
  const webp = type === 'image/webp' || /\.webp$/.test(nom);
  const jpeg = type === 'image/jpeg' || type === 'image/jpg' || /\.jpe?g$/.test(nom);
  const image = type.startsWith('image/') || heic || png || webp || jpeg || /\.(png|jpe?g|webp|gif|bmp)$/.test(nom);
  return { type, nom, heic, png, webp, jpeg, image };
}

export async function preparerPhoto(fichier) {
  if (!fichier) throw new Error('Choisis une image.');
  const d = diagnostiquerImage(fichier);
  if (!d.image) throw new Error('Choisis une image (JPEG, PNG, WebP ou HEIC).');
  if (fichier.size > 25 * 1024 * 1024) throw new Error('Image trop lourde (25 Mo au plus).');

  let source;
  try {
    source = await createImageBitmap(fichier, { imageOrientation: 'from-image' });
  } catch {
    try {
      source = await new Promise((ok, ko) => {
        const img = new Image();
        const url = URL.createObjectURL(fichier);
        img.onload = () => { URL.revokeObjectURL(url); ok(img); };
        img.onerror = () => { URL.revokeObjectURL(url); ko(new Error('decode')); };
        img.src = url;
      });
    } catch {
      if (d.heic) {
        throw new Error('Ce HEIC n’a pas pu être lu sur cet appareil. Exporte la photo en JPEG depuis Photos, ou choisis une autre image.');
      }
      throw new Error('Image illisible. Essayez un JPEG ou un PNG.');
    }
  }

  const l = source.width, h = source.height;
  if (!l || !h) throw new Error('Image illisible.');
  const f = Math.min(1, COTE_MAX / Math.max(l, h));
  const c = document.createElement('canvas');
  c.width = Math.round(l * f); c.height = Math.round(h * f);
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  if (typeof source.close === 'function') try { source.close(); } catch { /* ImageBitmap optionnel */ }
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
  if (!blob) {
    if (d.heic) throw new Error('Impossible de convertir ce HEIC en JPEG ici. Exporte en JPEG depuis Photos.');
    throw new Error('Impossible de préparer cette image.');
  }
  return blob;
}
