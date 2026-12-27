// IP-SBOM-01 — lecture seule; aucun téléchargement ni installation.
// Depuis la racine du dépôt : node docs/strategy/reproduire-sbom-npm-2027.mjs > /tmp/sbom-npm-observe.json
// Pour le verrou seul, ajouter --lock-only. Les sorties sont une nomenclature
// descriptive, pas un SBOM d'artefact ni une preuve de licence juridique.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const root = process.cwd();
const lockOnly = process.argv.includes('--lock-only');
const read = p => fs.readFileSync(path.join(root, p));
const parse = p => JSON.parse(read(p));
const sha256 = b => crypto.createHash('sha256').update(b).digest('hex');
const gitBlob = b => crypto.createHash('sha1').update(Buffer.from('blob ' + b.length + '\0')).update(b).digest('hex');
const lock = parse('package-lock.json');
const pkg = parse('package.json');
const expected = { lock: 'c0da0b7e3366ef1242fd0002be53a5b70e6fad43', package: '292c16979295752a025468f4709abb9a2e5cb3ab' };
const actual = { lock: gitBlob(read('package-lock.json')), package: gitBlob(read('package.json')) };
if (actual.lock !== expected.lock || actual.package !== expected.package) {
  throw new Error('Verrou ou package.json différent de la référence 937bbe30; ne pas présenter comme inventaire de ce SHA.');
}
const direct = new Set(Object.keys({ ...pkg.dependencies, ...pkg.devDependencies }));
const branch = '937bbe30a32aa706906d29ee9a587b0e81dba5be';
const nameFromPath = k => k.split('node_modules/').at(-1);
const sorted = xs => [...xs].sort((a,b) => a < b ? -1 : a > b ? 1 : 0);
const exists = p => fs.existsSync(path.join(root,p));
const licenseValue = v => typeof v === 'string' ? v : v && typeof v.type === 'string' ? v.type : null;
const notices = /^(?:licen[cs]e|notice|copying|copyright|ofl|third[-_ ]?party[-_ ]?(?:notices?|licen[cs]es?)|patents?)(?:[._ -].*)?$/i;
function noticeFiles(packagePath) {
  const found = [];
  function visit(dir, rel = '') {
    for (const entry of fs.readdirSync(path.join(root,dir),{ withFileTypes: true })) {
      if (entry.isSymbolicLink() || entry.name === 'node_modules' || entry.name === '.git') continue;
      const r = rel ? rel + '/' + entry.name : entry.name;
      const full = dir + '/' + entry.name;
      if (entry.isDirectory()) visit(full,r);
      else if (entry.isFile() && notices.test(entry.name)) found.push([r,sha256(read(full))]);
    }
  }
  visit(packagePath);
  return found.sort((a,b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
}
const entries = sorted(Object.keys(lock.packages).filter(Boolean)).map(k => {
  const v = lock.packages[k];
  const row = { path:k, version:v.version ?? null, class:v.dev===true?'dev':v.devOptional===true?'devOptional':'non-dev',
    direct:direct.has(k.replace(/^node_modules\//,'')), optional:v.optional===true,
    licenseDeclared:licenseValue(v.license), integrityRecorded:Boolean(v.integrity),
    os:v.os??null,cpu:v.cpu??null,libc:v.libc??null, installed:null, versionObserved:null, licenseObserved:null, notices:null };
  if (!lockOnly) {
    row.installed = exists(k + '/package.json');
    if (row.installed) {
      const observed = parse(k+'/package.json');
      row.versionObserved = observed.version??null;
      row.licenseObserved = licenseValue(observed.license);
      row.notices = noticeFiles(k);
    }
  }
  return row;
});
const actualInstalled = entries.filter(x=>x.installed===true);
const count = (xs,key) => xs.reduce((a,x)=>(a[key(x)]=(a[key(x)]??0)+1,a),{});
const knownFontPackages = [
  ['@fontsource/barlow-condensed','barlow-condensed-latin-600-normal.woff'],
  ['@fontsource/barlow-condensed','barlow-condensed-latin-700-normal.woff'],
  ['@fontsource/barlow-condensed','barlow-condensed-latin-700-normal.woff2'],
  ['@fontsource/barlow-condensed','barlow-condensed-latin-800-normal.woff2'],
  ['@fontsource-variable/inter','inter-latin-wght-normal.woff2']
];
const fontBlobs = ['caccfe2a810eb91dfeb4ab48e3564d9071dc9a5e','e9ffa4f265a40f646eb6bf0551326b4329b78628','3726e9dccc00171c2b54534fc148d5dc5dcfddf7','33c8a26ee2cd79dc94efb1b5a0364b250693d47e','808ce167a5ad86f09a4989773cdab7a40d3bb590'];
const fonts = knownFontPackages.map(([packageName,file],i)=>{
  const source = 'app/fonts/'+file, p='node_modules/'+packageName+'/files/'+file;
  const bytes=read(source), blob=gitBlob(bytes);
  if(blob!==fontBlobs[i]) throw new Error('Police différente du candidat');
  const found = !lockOnly && exists(p), copy=found?read(p):null;
  return {path:source,gitBlob:blob,sha256:sha256(bytes),packageName,packageVersion:lock.packages['node_modules/'+packageName].version,
    sourceRelative:'files/'+file,sourceObserved:lockOnly?null:found,
    identicalToInstalled:copy?bytes.equals(copy):null,
    noticePath:!lockOnly&&exists('node_modules/'+packageName+'/LICENSE')?'LICENSE':null,
    noticeSha256:!lockOnly&&exists('node_modules/'+packageName+'/LICENSE')?sha256(read('node_modules/'+packageName+'/LICENSE')):null,
    noticeContainsOfl11:!lockOnly&&exists('node_modules/'+packageName+'/LICENSE')?/SIL OPEN FONT LICENSE Version 1\.1/i.test(read('node_modules/'+packageName+'/LICENSE').toString('utf8')):null,
    noticeContainsCopyright:!lockOnly&&exists('node_modules/'+packageName+'/LICENSE')?/Copyright/i.test(read('node_modules/'+packageName+'/LICENSE').toString('utf8')):null};
});
let sbomVerification=null;
let hiddenLockVerification=null;
if(!lockOnly) {
  const bom = JSON.parse(execFileSync('npm',['sbom','--sbom-format','cyclonedx','--logs-max=0','--loglevel=error'],{cwd:root,encoding:'utf8',maxBuffer:25*1024*1024}));
  const countPairs = xs => count(xs,x=>JSON.stringify([x.name,x.version]));
  const a=countPairs(actualInstalled.map(x=>({name:nameFromPath(x.path),version:x.versionObserved})));
  const b=countPairs(bom.components??[]);
  const pairDiff=sorted(new Set([...Object.keys(a),...Object.keys(b)])).filter(k=>a[k]!==b[k]).map(k=>({pair:JSON.parse(k),installedPathCount:a[k]??0,sbomCount:b[k]??0}));
  const declaredBom = JSON.parse(execFileSync('npm',['sbom','--package-lock-only','--sbom-format','cyclonedx','--logs-max=0','--loglevel=error'],{cwd:root,encoding:'utf8',maxBuffer:25*1024*1024}));
  const expectedPairs = new Set(entries.map(x=>JSON.stringify([nameFromPath(x.path),x.version])));
  const declaredPairs = new Set((declaredBom.components??[]).map(x=>JSON.stringify([x.name,x.version])));
  const lockPairDiff=sorted(new Set([...expectedPairs,...declaredPairs])).filter(k=>expectedPairs.has(k)!==declaredPairs.has(k)).map(k=>JSON.parse(k));
  sbomVerification={format:bom.bomFormat,specVersion:bom.specVersion,components:bom.components?.length??null,dependencyRecords:bom.dependencies?.length??null,componentPairDiscrepancies:pairDiff, lockOnlyComponents:declaredBom.components?.length??null,lockOnlyDependencyRecords:declaredBom.dependencies?.length??null,lockOnlyPairSetDiscrepancies:lockPairDiff};
  if (exists('node_modules/.package-lock.json')) {
    const hidden = parse('node_modules/.package-lock.json');
    const keys = sorted(Object.keys(hidden.packages??{}).filter(Boolean));
    const actualKeys = new Set(actualInstalled.map(x=>x.path));
    hiddenLockVerification={entries:keys.length,onlyHidden:keys.filter(k=>!actualKeys.has(k)),onlyObserved:[...actualKeys].filter(k=>!keys.includes(k)),versionDifferences:actualInstalled.filter(x=>hidden.packages[x.path]?.version!==x.versionObserved).map(x=>x.path)};
  }
}
const summary = { lockEntries:entries.length, lockClass:count(entries,x=>x.class), direct:entries.filter(x=>x.direct).length,
  installed:lockOnly?null:actualInstalled.length, installedClass:lockOnly?null:count(actualInstalled,x=>x.class),
  notInstalled:lockOnly?null:entries.filter(x=>x.installed===false).length,
  notInstalledRequired:lockOnly?null:entries.filter(x=>x.installed===false&&!x.optional).length,
  versionDifferences:lockOnly?null:actualInstalled.filter(x=>x.version!==x.versionObserved).map(x=>x.path),
  licenseDifferences:lockOnly?null:actualInstalled.filter(x=>x.licenseDeclared!==x.licenseObserved).map(x=>x.path),
  installedNoticeFiles:lockOnly?null:actualInstalled.reduce((n,x)=>n+x.notices.length,0),
  installedWithNotices:lockOnly?null:actualInstalled.filter(x=>x.notices.length>0).length,
  installedWithoutNoticeByFilename:lockOnly?null:actualInstalled.filter(x=>x.notices.length===0).map(x=>x.path) };
const manifest={schema:'BENEX-IP-SBOM-01-v1',scope:lockOnly?'lock-only':'lock-and-observed-node-modules',candidate:branch,
  packageGitBlob:actual.package,lockGitBlob:actual.lock,lockfileVersion:lock.lockfileVersion,
  platform:lockOnly?null:process.platform,arch:lockOnly?null:process.arch,node:lockOnly?null:process.version,
  npm:lockOnly?null:execFileSync('npm',['--version','--logs-max=0','--loglevel=error'],{encoding:'utf8'}).trim(),
  summary,sbomVerification,hiddenLockVerification,fonts,entries};
const { entries: manifestEntries, ...header } = manifest;
console.log(JSON.stringify(header, null, 2).slice(0, -2) + ',\n  "entries": [\n' + manifestEntries.map(row => '    ' + JSON.stringify(row)).join(',\n') + '\n  ]\n}');
