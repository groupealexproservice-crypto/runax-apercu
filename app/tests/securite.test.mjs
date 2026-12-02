import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hacherMotDePasse, verifierMotDePasse, nettoyerJpeg, dimensionsJpeg } from '../server/securite.mjs';
import { jpegAvecExif } from './aides.mjs';


test('mots de passe hachés (scrypt)', () => {
  const h = hacherMotDePasse('motdepasse1');
  assert.match(h, /^scrypt\$/);
  assert.equal(verifierMotDePasse('motdepasse1', h), true);
  assert.equal(verifierMotDePasse('autre', h), false);
  assert.notEqual(hacherMotDePasse('motdepasse1'), h);
});

test('les métadonnées EXIF (dont la position) sont retirées des photos', () => {
  const brut = jpegAvecExif();
  assert.ok(brut.includes('GPSLatitude'));
  const propre = nettoyerJpeg(brut);
  assert.equal(propre.includes('GPSLatitude'), false);
  assert.equal(propre.includes('commentaire'), false);
  assert.ok(propre.includes('JFIF'));
  assert.deepEqual(dimensionsJpeg(propre), { hauteur: 10, largeur: 20 });
  assert.throws(() => nettoyerJpeg(Buffer.from('PNG')), /JPEG/);
});
