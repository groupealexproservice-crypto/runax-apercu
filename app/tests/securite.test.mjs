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

test('photos : rien après la fin de l’image, pas de bloc MPF, profil ICC gardé, JPEG tronqué refusé', () => {
  const seg = (m, data) => { const b = Buffer.alloc(4 + data.length); b[0] = 0xff; b[1] = m; b.writeUInt16BE(data.length + 2, 2); data.copy(b, 4); return b; };
  const base = jpegAvecExif();
  const icc = seg(0xe2, Buffer.from('ICC_PROFILE\0\x01\x01profil', 'binary'));
  const mpf = seg(0xe2, Buffer.from('MPF\0IndexSecondaire', 'binary'));
  // Seconde image ajoutée après la fin (comme certains téléphones), avec son propre EXIF de position.
  const secondaire = Buffer.concat([Buffer.from([0xff, 0xd8]), seg(0xe1, Buffer.from('Exif\0\0GPSLatitude=45.5', 'binary')), Buffer.from([0xff, 0xd9])]);
  const brut = Buffer.concat([base.subarray(0, 2), icc, mpf, base.subarray(2), secondaire]);
  const propre = nettoyerJpeg(brut);
  assert.equal(propre.includes('GPSLatitude'), false);
  assert.equal(propre.includes('MPF'), false);
  assert.ok(propre.includes('ICC_PROFILE'));
  assert.deepEqual([propre.at(-2), propre.at(-1)], [0xff, 0xd9]);
  assert.deepEqual(dimensionsJpeg(propre), { hauteur: 10, largeur: 20 });
  // Données compressées avec octet échappé (FF00) et marqueur de redémarrage (FFD0) : conservées.
  const scan = Buffer.from([0xff, 0xda, 0, 2, 1, 0xff, 0x00, 2, 0xff, 0xd0, 3, 0xff, 0xd9]);
  const avecScan = Buffer.concat([base.subarray(0, base.indexOf(Buffer.from([0xff, 0xda]))), scan]);
  assert.ok(nettoyerJpeg(avecScan).includes(Buffer.from([1, 0xff, 0x00, 2, 0xff, 0xd0, 3])));
  // JPEG progressif : deux scans séparés par une table de Huffman.
  const dht = seg(0xc4, Buffer.from([0, 1, 2]));
  const prog = Buffer.concat([base.subarray(0, base.indexOf(Buffer.from([0xff, 0xda]))), Buffer.from([0xff, 0xda, 0, 2, 7, 7]), dht, Buffer.from([0xff, 0xda, 0, 2, 8, 8, 0xff, 0xd9])]);
  const p2 = nettoyerJpeg(prog);
  assert.ok(p2.includes(Buffer.from([7, 7])) && p2.includes(Buffer.from([8, 8])) && p2.includes(dht));
  // Tronqué : avant la fin, au milieu d'un bloc ou d'un scan.
  assert.throws(() => nettoyerJpeg(base.subarray(0, base.length - 2)), /invalide/);
  assert.throws(() => nettoyerJpeg(base.subarray(0, 25)), /invalide/);
  assert.throws(() => nettoyerJpeg(Buffer.from([0xff, 0xd8, 0xff, 0xe1, 0x00])), /invalide/);
});
