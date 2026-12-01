// Préparation d'une photo avant l'envoi : orientation corrigée, 1600 px au plus,
// réencodage JPEG. Le réencodage supprime les métadonnées (dont la position GPS de la prise de vue).
// Le serveur retire aussi tout bloc de métadonnées restant.

export const COTE_MAX = 1600;

export async function preparerPhoto(fichier) {
  if (!fichier || !/^image\//.test(fichier.type)) throw new Error('Choisis une image.');
  if (fichier.size > 25 * 1024 * 1024) throw new Error('Image trop lourde (25 Mo au plus).');
  let source;
  try { source = await createImageBitmap(fichier, { imageOrientation: 'from-image' }); }
  catch {
    source = await new Promise((ok, ko) => {
      const img = new Image();
      img.onload = () => ok(img); img.onerror = () => ko(new Error('Image illisible.'));
      img.src = URL.createObjectURL(fichier);
    });
  }
  const l = source.width, h = source.height;
  const f = Math.min(1, COTE_MAX / Math.max(l, h));
  const c = document.createElement('canvas');
  c.width = Math.round(l * f); c.height = Math.round(h * f);
  c.getContext('2d').drawImage(source, 0, 0, c.width, c.height);
  const blob = await new Promise((ok) => c.toBlob(ok, 'image/jpeg', 0.86));
  if (!blob) throw new Error('Impossible de préparer cette image.');
  return blob;
}
