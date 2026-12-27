import { mkdtempSync, readFileSync, rmSync, writeFileSync, unlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { afterEach, describe, expect, it } from 'vitest';

const roots: string[] = [];
afterEach(() => {
  for (const d of roots.splice(0)) rmSync(d, { recursive: true, force: true });
});
const worker = join(process.cwd(), 'tests/fixtures/sec-p0b-durable-restart-worker.cjs');
const run = (d: string, op: string) =>
  spawnSync(process.execPath, [worker, d, op], {
    encoding: 'utf8',
    env: { NODE_ENV: 'test', PATH: process.env.PATH ?? '' },
    timeout: 15000,
  });
const ok = (d: string, op: string) => {
  const r = run(d, op);
  expect(r.status, r.stderr || String(r.error)).toBe(0);
  return r.stdout;
};
const refuse = (d: string, op: string) => {
  const r = run(d, op);
  expect(r.status).toBe(1);
  expect(r.stdout).toBe('');
};
function init() {
  const d = mkdtempSync(join(tmpdir(), 'p0b-restart-'));
  roots.push(d);
  ok(d, 'init');
  return d;
}
const journal = (d: string) => join(d, 'authority', 'events.ndjson');
const ancre = (d: string) => join(d, 'anchor', 'expected.json');
function cut() {
  const d = init();
  ok(d, 'reserve');
  ok(d, 'local');
  expect(run(d, 'crash').status).toBe(73);
  expect(JSON.parse(readFileSync(join(d, 'source', 'live.json'), 'utf8')).outbox.id).toBe('evt-a1');
  ok(d, 'publish');
  expect(JSON.parse(readFileSync(join(d, 'source', 'live.json'), 'utf8')).outbox).toBeNull();
  ok(d, 'cut');
  return d;
}
describe('P0B — redémarrage processus, autorité fictive locale', () => {
  it('relit après crash publication et ACK perdu, source perdue, backup ancien; B intact et quarantaine', () => {
    const d = cut();
    const ancien = readFileSync(join(d, 'backup', 'old.json'), 'utf8');
    rmSync(join(d, 'source'), { recursive: true });
    const r = JSON.parse(ok(d, 'recover'));
    expect(r.etat['fixture-a'].sante).toEqual({ accord: false, donneesHistoriques: false });
    expect(r.etat['fixture-a'].recuperation).toEqual({ accord: true, donneesHistoriques: true });
    expect(r.etat['fixture-b']).toEqual(JSON.parse(ancien)['fixture-b']);
    expect(r.enveloppe.preuve.total).toBe(1);
    expect(r.quarantaine).toBe(true);
    expect(r.ouvertureReelle).toBe(false);
    expect(readFileSync(join(d, 'backup', 'old.json'), 'utf8')).toBe(ancien);
    expect(JSON.parse(ok(d, 'recover'))).toEqual(r);
  }, 30000);
  it('réservation ouverte persiste après disparition de source et refuse coupure', () => {
    const d = init();
    ok(d, 'reserve');
    rmSync(join(d, 'source'), { recursive: true });
    refuse(d, 'cut');
    refuse(d, 'recover');
  }, 30000);
  it('refuse transaction locale non publiée et publication sans réservation', () => {
    const d = init();
    ok(d, 'local');
    refuse(d, 'publish');
    ok(d, 'reserve');
    refuse(d, 'cut');
  }, 30000);
  it('refuse une ancienne coupure cohérente portant le même S mais un watermark plus ancien', () => {
    const d = cut();
    const ancien = init();
    ok(ancien, 'cut');
    expect(JSON.parse(ok(ancien, 'recover')).enveloppe.preuve.total).toBe(0);
    writeFileSync(journal(d), readFileSync(journal(ancien)));
    refuse(d, 'recover');
  }, 30000);
  it.each(['corruption', 'truncation', 'rollback', 'watermark absent', 'authority absent', 'backup altéré'])(
    'refuse %s malgré redémarrage',
    (cas) => {
      const d = cut();
      const contenu = readFileSync(journal(d), 'utf8');
      switch (cas) {
        case 'corruption':
          writeFileSync(journal(d), contenu.replace('evt-a1', 'evt-b2'));
          break;
        case 'truncation':
          writeFileSync(journal(d), contenu.slice(0, -5));
          break;
        case 'rollback':
          writeFileSync(journal(d), contenu.split('\n')[0] + '\n');
          break;
        case 'watermark absent':
          unlinkSync(ancre(d));
          break;
        case 'authority absent':
          unlinkSync(journal(d));
          break;
        case 'backup altéré':
          writeFileSync(join(d, 'backup', 'old.json'), '{}');
          break;
      }
      refuse(d, 'recover');
    },
    30000,
  );
});
