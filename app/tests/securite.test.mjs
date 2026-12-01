import { test } from 'node:test';
import assert from 'node:assert/strict';
import { hacherMotDePasse, verifierMotDePasse, nettoyerJpeg, dimensionsJpeg } from '../server/securite.mjs';

export function jpegAvecExif() {
  const seg = (m, data) => { const b = Buffer.alloc(4 + data.length); b[0] = 0xff; b[1] = m; b.writeUInt16BE(data.length + 2, 2); data.copy(b, 4); return b; };
  const sof = Buffer.from([8, 0, 10, 0, 20, 1, 1, 0x11, 0]);
  return Buffer.concat([
    Buffer.from([0xff, 0xd8]),
    seg(0xe0, Buffer.from('JFIF\0\x01\x01\0\0\x01\0\x01\0\0', 'binary')),
    seg(0xe1, Buffer.from('Exif\0\0GPSLatitude=45.5017', 'binary')),
    seg(0xfe, Buffer.from('commentaire', 'binary')),
    seg(0xc0, sof),
    Buffer.from([0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]),
  ]);
}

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
