import { describe, expect, it, vi } from 'vitest';
import { passportLabels, projectPassport } from '@/lib/career/passport';

const REFERENCE = '2027-01-15';
const DRAFT = { schemaVersion: 1, status: 'draft-not-published' };
const selected = { public: true, origin: 'manual' };
const run = (overrides: Record<string, unknown> = {}) => ({
  ...selected,
  discipline: 'road-running',
  date: '2027-01-10',
  distanceMetres: 10000,
  durationSeconds: 2700,
  method: 'self-timed',
  state: 'declared',
  ...overrides,
});
const draft = (input: Record<string, unknown>, reference: unknown = REFERENCE) =>
  projectPassport({ preparePublicDraft: true, ...input }, reference);

describe('CAREER-MVP-01 — passeport volontaire, fictif et non publié', () => {
  it.each([null, undefined, [], {}, { preparePublicDraft: 'true' }, { preparePublicDraft: 1 }])(
    'aucune projection par défaut : %j',
    (input) => expect(projectPassport(input, REFERENCE)).toEqual(DRAFT),
  );
  it('ne projette aucun champ sans choix général même en présence de choix locaux', () => {
    expect(
      projectPassport({ publicName: { ...selected, value: 'Athlète Fictif' }, results: [run()] }, REFERENCE),
    ).toEqual(DRAFT);
  });
  it('ne projette aucun champ sans opt-in local ou origine manuelle explicite', () => {
    expect(
      draft({
        publicName: { public: false, origin: 'manual', value: 'Athlète Fictif' },
        disciplines: [
          { public: true, kind: 'road-running' },
          { origin: 'manual', kind: 'track-running' },
        ],
        goals: [
          { ...selected, origin: 'strava', discipline: 'road-running', targetDate: '2027-03-01', distanceMetres: 5000 },
        ],
        results: [
          run({ public: false }),
          run({ origin: 'strava' }),
          run({ origin: 'connecteur' }),
          run({ origin: 'calculated' }),
        ],
        milestones: [{ public: 1, origin: 'manual', kind: 'first-event', date: '2027-01-11' }],
        partnershipInterests: [{ public: 'true', origin: 'manual', kind: 'seeking-sponsorship' }],
      }),
    ).toEqual(DRAFT);
  });
  it('reconstruit exactement une projection synthétique complète sans ID, données privées ni partenariat affirmé', () => {
    const source = { ...selected, kind: 'public-results-reference-declared', url: 'javascript:private' };
    const input = {
      publicName: { ...selected, value: 'Athlète Fictif', internalId: 'SECRET' },
      disciplines: [
        { ...selected, kind: 'road-running' },
        { ...selected, kind: 'road-running' },
      ],
      goals: [
        {
          ...selected,
          discipline: 'track-running',
          targetDate: '2027-03-01',
          distanceMetres: 5000,
          targetDurationSeconds: { ...selected, value: 1200 },
        },
      ],
      results: [
        run({
          state: 'to-review',
          source,
          id: 'SECRET',
          coachEmail: 'PRIVATE@example.test',
          gps: [45, -73],
          age: 21,
          health: 'SECRET',
          address: 'SECRET',
          birthday: 'SECRET',
        }),
      ],
      milestones: [{ ...selected, kind: 'first-event', date: '2027-01-10', contact: 'SECRET' }],
      partnershipInterests: [{ ...selected, kind: 'seeking-sponsorship', partner: 'Fausse marque' }],
      partner: 'Fausse marque',
      userId: 'SECRET',
      birthDate: 'SECRET',
      email: 'PRIVATE@example.test',
    };
    const projection = draft(input);
    expect(projection).toEqual({
      ...DRAFT,
      publicName: 'Athlète Fictif',
      disciplines: ['road-running'],
      goals: [
        {
          discipline: 'track-running',
          targetDate: '2027-03-01',
          distanceMetres: 5000,
          targetDurationSeconds: 1200,
          state: 'declared',
        },
      ],
      results: [
        {
          discipline: 'road-running',
          date: '2027-01-10',
          distanceMetres: 10000,
          durationSeconds: 2700,
          method: 'self-timed',
          state: 'to-review',
          source: 'public-results-reference-declared',
        },
      ],
      milestones: [{ kind: 'first-event', date: '2027-01-10', state: 'declared' }],
      partnershipInterests: ['seeking-sponsorship'],
    });
    expect(JSON.stringify(projection)).not.toMatch(/SECRET|PRIVATE|Fausse marque|javascript:|\bverified\b/);
    expect(JSON.stringify(draft(input))).toBe(JSON.stringify(projection));
  });
  it('choisit séparément une provenance et un temps cible optionnels : rien par héritage ou par défaut', () => {
    expect(
      draft({
        goals: [
          {
            ...selected,
            discipline: 'road-running',
            targetDate: REFERENCE,
            distanceMetres: 5000,
            targetDurationSeconds: 1200,
          },
        ],
        results: [
          run({ source: { public: false, origin: 'manual', kind: 'athlete-statement' } }),
          run({ source: { origin: 'manual', kind: 'athlete-statement' } }),
        ],
      }),
    ).toEqual({
      ...DRAFT,
      goals: [{ discipline: 'road-running', targetDate: REFERENCE, distanceMetres: 5000, state: 'declared' }],
      results: Array.from({ length: 2 }, () => ({
        discipline: 'road-running',
        date: '2027-01-10',
        distanceMetres: 10000,
        durationSeconds: 2700,
        method: 'self-timed',
        state: 'declared',
      })),
    });
  });
  it.each([
    '',
    'Athlète\n',
    'Athlète\r',
    'Athlète\u2028',
    'Athlète\u2029',
    'Athlète\u202eFictif',
    'Athlète\u0000',
    '<svg onload=alert(1)>',
    '<script>',
    'athlete@example.test',
    '514-555-0100',
    'https://example.test',
    '12 Rue Fictive',
    'javascript:alert(1)',
    'A'.repeat(61),
    '  Athlète Fictif ',
    '\u0301',
  ])('refuse le nom hors format %j', (value) => {
    expect(draft({ publicName: { ...selected, value } })).toEqual(DRAFT);
  });
  it('accepte un nom international choisi et normalise NFC sans interpolation HTML', () => {
    expect(draft({ publicName: { ...selected, value: 'E\u0301mile-Demo 李' } })).toEqual({
      ...DRAFT,
      publicName: 'Émile-Demo 李',
    });
  });
  it.each([
    { date: '2027-02-29' },
    { date: '2027-01-16' },
    { date: '2027-01-10\n' },
    { date: '2027-1-10' },
    { date: '2027-04-31' },
    { date: '2027-00-10' },
    { date: '2027-01-00' },
    { date: '1899-12-31' },
    { distanceMetres: 0 },
    { distanceMetres: 99 },
    { distanceMetres: 1_000_001 },
    { distanceMetres: '10000' },
    { distanceMetres: NaN },
    { distanceMetres: Infinity },
    { durationSeconds: 0 },
    { durationSeconds: 1.5 },
    { durationSeconds: 604801 },
    { durationSeconds: Number.MAX_SAFE_INTEGER + 1 },
    { durationSeconds: '2700' },
    { discipline: 'unsupported' },
    { method: 'computed' },
    { state: 'verified' },
    { state: true },
    { state: undefined },
    { source: { ...selected, kind: 'verified' } },
    { source: { ...selected, origin: 'strava', kind: 'athlete-statement' } },
    { source: { public: true, kind: 'athlete-statement' } },
  ])('rejette une déclaration invalide sans correction ni score : %j', (overrides) => {
    expect(draft({ results: [run(overrides)] })).toEqual(DRAFT);
  });
  it.each(['2027-02-29', '2027-01-15\n', '2027-01-15T00:00:00Z', '2101-01-01', undefined])(
    'refuse une référence hors contrat sans exposer de fragment %j',
    (reference) => expect(projectPassport({ preparePublicDraft: true, results: [run()] }, reference)).toEqual(DRAFT),
  );
  it('contrôle jours bissextiles et bornes exactes, sans horloge cachée', () => {
    expect(
      draft({
        results: [
          run({ date: '2024-02-29', distanceMetres: 100, durationSeconds: 1 }),
          run({ date: REFERENCE, distanceMetres: 1000000, durationSeconds: 604800 }),
        ],
      }).results,
    ).toHaveLength(2);
    expect(draft({ results: [run({ date: '1900-02-29' })] })).toEqual(DRAFT);
  });
  it('rejette objectifs passés, temps cible opt-in invalide, jalons futurs et intérêts inconnus', () => {
    expect(
      draft({
        goals: [
          { ...selected, discipline: 'road-running', targetDate: '2027-01-14', distanceMetres: 5000 },
          {
            ...selected,
            discipline: 'road-running',
            targetDate: REFERENCE,
            distanceMetres: 5000,
            targetDurationSeconds: { ...selected, value: -1 },
          },
        ],
        milestones: [
          { ...selected, kind: 'first-event', date: '2027-01-16' },
          { ...selected, kind: 'verified-record', date: REFERENCE },
        ],
        partnershipInterests: [{ ...selected, kind: 'confirmed-partner' }],
      }),
    ).toEqual(DRAFT);
  });
  it('rejette une collection trop longue, accepte vingt éléments et ignore les trous', () => {
    const accepted = Array.from({ length: 20 }, () => run());
    expect(draft({ results: accepted }).results).toHaveLength(20);
    expect(draft({ results: [...accepted, run()] })).toEqual(DRAFT);
    const sparse = new Array(20);
    sparse[19] = run();
    expect(draft({ results: sparse }).results).toHaveLength(1);
  });
  it('n’invoque pas get, toJSON, toString ou opt-in hérité et ne copie pas les attributs supplémentaires', () => {
    const trap = vi.fn(() => {
      throw new Error('ne pas lire');
    });
    const name = {
      ...selected,
      get value() {
        return trap();
      },
      toJSON: trap,
    };
    const malicious = run({
      toJSON: trap,
      extra: {
        get secret() {
          return trap();
        },
      },
      method: { toString: trap },
    });
    const inherited = Object.create({ ...selected, ...run() });
    const future = { ...run(), source: { ...selected, kind: 'athlete-statement', toJSON: trap } };
    const output = draft({ publicName: name, results: [malicious, inherited, future], toJSON: trap });
    expect(output).toEqual({
      ...DRAFT,
      results: [
        {
          discipline: 'road-running',
          date: '2027-01-10',
          distanceMetres: 10000,
          durationSeconds: 2700,
          method: 'self-timed',
          state: 'declared',
          source: 'athlete-statement',
        },
      ],
    });
    expect(JSON.stringify(output)).not.toContain('toJSON');
    expect(trap).not.toHaveBeenCalled();
    const ownGetter = Object.defineProperty({}, 'preparePublicDraft', { get: trap });
    expect(projectPassport(ownGetter, REFERENCE)).toEqual(DRAFT);
    expect(trap).not.toHaveBeenCalled();
  });
  it('ne propage pas un objet JSON avec __proto__, constructor ou propriété privée', () => {
    const fixture = JSON.parse(
      '{"preparePublicDraft":true,"publicName":{"public":true,"origin":"manual","value":"Profil Fictif","__proto__":{"secret":"CONFIDENTIEL"},"constructor":{"contact":"CONFIDENTIEL"}}}',
    );
    expect(draft(fixture)).toEqual({ ...DRAFT, publicName: 'Profil Fictif' });
    expect(Object.hasOwn(draft(fixture), '__proto__')).toBe(false);
  });
  it('reconstruit des objets séparés, sans mutation ni fuite entre deux dossiers', () => {
    const a = Object.freeze(run());
    const first = draft({ results: [a] });
    first.results![0]!.distanceMetres = 999;
    const second = draft({ results: [a] });
    expect(second.results?.[0]?.distanceMetres).toBe(10000);
    expect(a.distanceMetres).toBe(10000);
    const other = draft({ publicName: { ...selected, value: 'Autre Profil Fictif' } });
    expect(other.results).toBeUndefined();
    expect(draft({})).toEqual(DRAFT);
  });
  it('les libellés FR/EN ne suggèrent ni publication, résultat vérifié ou partenariat confirmé', () => {
    const fr = passportLabels('fr'),
      en = passportLabels('en');
    expect(fr.status).toBe('Brouillon — non publié');
    expect(en.status).toBe('Draft — not published');
    expect(fr.results).toContain('non vérifiés');
    expect(en.results).toContain('not verified');
    expect(fr.partnershipInterests).toContain('aucun partenariat confirmé');
    expect(en.partnershipInterests).toContain('no confirmed partnership');
    expect(fr.state['to-review']).toBe('À vérifier');
    expect(en.state['to-review']).toBe('To be reviewed');
    expect(Object.keys(fr.discipline)).toEqual(Object.keys(en.discipline));
    expect(Object.keys(fr.partnership)).toEqual(Object.keys(en.partnership));
    fr.state.declared = 'Mutation de test';
    expect(passportLabels('fr').state.declared).toBe('Déclaré');
  });
});
