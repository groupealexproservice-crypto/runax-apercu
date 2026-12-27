/* eslint-disable @typescript-eslint/no-require-imports -- Test-only child uses a CommonJS TypeScript loader to replay the unmodified parent fixture. */
// Test-only subprocess; no service or external connection.
// Transpile the existing reference in the child, without copying its logic.
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
const crypto = require('node:crypto');
const root = path.resolve(__dirname, '../..');
const resolve = Module._resolveFilename;
Module._resolveFilename = function (name, ...args) {
  return resolve.call(this, name.startsWith('@/') ? path.join(root, name.slice(2)) : name, ...args);
};
require.extensions['.ts'] = (module, file) =>
  module._compile(
    ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true },
    }).outputText,
    file,
  );

const { JournalFixture, reconcilierFixture } = require('./sec-p0b-durable-proof-reference.ts');
const CLE = new Uint8Array(32).fill(7);
const ADAPT = new Uint8Array(32).fill(9);
const c = new Map([['fixture-1', CLE]]);
const T1 = '2026-01-01T00:01:00.000Z';
const T4 = '2026-01-01T00:04:00.000Z';
const R = { version: 1, id: 'evt-a1', compte: 'fixture-a', finalite: 'sante', instant: '2026-01-01T00:02:00.000Z' };
const initial = () =>
  Object.fromEntries(
    ['fixture-a', 'fixture-b'].map((k) => [
      k,
      {
        sante: { accord: true, donneesHistoriques: true },
        recuperation: { accord: true, donneesHistoriques: true },
      },
    ]),
  );
const safe = (v) => {
  if (!v) throw Error('fixture refusal');
};
const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const digest = (obj) => crypto.createHash('sha256').update(JSON.stringify(obj)).digest('hex');
const syncWrite = (file, data, mode) => {
  const fd = fs.openSync(file, mode);
  try {
    fs.writeFileSync(fd, data);
    fs.fsyncSync(fd);
  } finally {
    fs.closeSync(fd);
  }
};

function run(dir, op) {
  safe(process.env.NODE_ENV === 'test' && path.basename(dir).startsWith('p0b-restart-'));
  const backup = path.join(dir, 'backup', 'old.json');
  const live = path.join(dir, 'source', 'live.json');
  const log = path.join(dir, 'authority', 'events.ndjson');
  const anchor = path.join(dir, 'anchor', 'expected.json');
  const journal = new JournalFixture('fixture-1', CLE);
  let s, cut;
  const appliquer = (ev) => {
    switch (ev.kind) {
      case 'S':
        safe(!s);
        s = journal.sauvegarde(ev.hash, ev.instant);
        break;
      case 'reserve':
        journal.reserve(ev.r);
        break;
      case 'durable':
        journal.durable(ev.r);
        break;
      case 'C':
        cut = journal.coupure(ev.instant);
        break;
      default:
        throw Error('unknown fixture entry');
    }
  };
  const append = (ev) => {
    appliquer(ev);
    syncWrite(log, JSON.stringify(ev) + '\n', 'a');
  };
  if (op === 'init') {
    for (const d of ['backup', 'source', 'authority', 'anchor']) fs.mkdirSync(path.join(dir, d));
    const etat = initial();
    syncWrite(backup, JSON.stringify(etat), 'wx');
    syncWrite(live, JSON.stringify({ etat, outbox: null }), 'wx');
    append({ kind: 'S', hash: digest(etat), instant: T1 });
    return;
  }
  const content = fs.readFileSync(log, 'utf8');
  safe(content.endsWith('\n'));
  for (const line of content.slice(0, -1).split('\n')) appliquer(JSON.parse(line));
  switch (op) {
    case 'reserve':
      append({ kind: 'reserve', r: R });
      break;
    case 'local': {
      // Source mutation and outbox are a single fixture file, not a database transaction.
      const source = read(live);
      source.etat['fixture-a'].sante = { accord: false, donneesHistoriques: false };
      source.outbox = R;
      syncWrite(live, JSON.stringify(source), 'w');
      break;
    }
    case 'publish':
    case 'crash': {
      const source = read(live);
      safe(source.etat['fixture-a'].sante.accord === false && JSON.stringify(source.outbox) === JSON.stringify(R));
      append({ kind: 'durable', r: R });
      if (op === 'crash') process.exit(73); // after journal fsync, before caller ACK
      source.outbox = null;
      syncWrite(live, JSON.stringify(source), 'w');
      break;
    }
    case 'cut':
      append({ kind: 'C', instant: T4 });
      syncWrite(anchor, JSON.stringify({ sauvegarde: s, coupure: cut }), 'wx');
      break;
    case 'recover': {
      const result = reconcilierFixture(read(backup), journal.flux(), read(anchor), c, ADAPT);
      console.log(JSON.stringify(result));
      break;
    }
    default:
      throw Error('unknown operation');
  }
}
try {
  run(process.argv[2], process.argv[3]);
} catch {
  process.exitCode = 1;
}
