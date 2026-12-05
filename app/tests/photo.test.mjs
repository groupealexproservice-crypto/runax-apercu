// Diagnostic des formats photo côté client (HEIC, PNG, JPEG) — logique pure, sans canvas.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagnostiquerImage } from '../web/js/photo.mjs';

test('diagnostiquerImage : JPEG, PNG, WebP, HEIC par type ou extension', () => {
  assert.equal(diagnostiquerImage({ type: 'image/jpeg', name: 'a.jpg' }).jpeg, true);
  assert.equal(diagnostiquerImage({ type: 'image/png', name: 'a.png' }).png, true);
  assert.equal(diagnostiquerImage({ type: 'image/webp', name: 'a.webp' }).webp, true);
  assert.equal(diagnostiquerImage({ type: 'image/heic', name: 'IMG_1.HEIC' }).heic, true);
  assert.equal(diagnostiquerImage({ type: '', name: 'photo.heif' }).heic, true);
  assert.equal(diagnostiquerImage({ type: 'image/heif', name: 'x' }).heic, true);
  assert.equal(diagnostiquerImage({ type: 'application/pdf', name: 'x.pdf' }).image, false);
  assert.equal(diagnostiquerImage({ type: '', name: 'notes.txt' }).image, false);
});
