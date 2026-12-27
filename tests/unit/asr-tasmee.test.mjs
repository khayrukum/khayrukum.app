// TST-149 (REC-25): Tasmee Engine and Tilawa v6 beside the other judges (tools/asr/tasmee-check.py, tilawa-check.mjs)
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { agree } from '../../tools/asr/agree.mjs';
import { skeleton } from '../../site/assets/js/core/recite-check.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const py = (file, ...a) => execFileSync('python3', [path.join(ROOT, file), ...a], { encoding: 'utf8' });

test('TST-149: a word Tasmee calls wrong or never reached is marked; a vowel or a madd is a note beside the words', () => {
  assert.match(py('tools/asr/tasmee-check.py', '--selftest'), /selftest ok/);
});

test('TST-149: donor.py simplifies a word as the page does (skeleton)', () => {
  assert.match(py('tools/asr/donor.py'), /selftest ok/);
  const words = [...new Set([...Object.values(JSON.parse(read('site/data/tuhfa/abyat.json')).abyat).flat(), ...[2, 36, 78].flatMap(s => JSON.parse(read(`site/data/quran/${String(s).padStart(3, '0')}.json`)).ayat)].flatMap(t => t.split(' ')))];
  const out = JSON.parse(execFileSync('python3', ['-c', 'import json,sys; sys.path.insert(0, sys.argv[1]); from donor import bare; print(json.dumps([bare(w) for w in json.load(sys.stdin)]))', path.join(ROOT, 'tools/asr')], { input: JSON.stringify(words), encoding: 'utf8' }));
  assert.ok(words.length > 3000); assert.deepEqual(out, words.map(skeleton));
});

// bench.py's own choice of clips, from the site's texts and word times, without numpy or any sound
const CHOOSE = String.raw`
import json, os, random, sys, tempfile, types
np = types.ModuleType('numpy'); np.random = types.SimpleNamespace(default_rng=lambda s: None); np.concatenate = lambda p: []; np.float32 = float; sys.modules['numpy'] = np
sys.path.insert(0, sys.argv[1]); import bench, donor
bench.load = lambda p: []; bench.phone = lambda x, r: []; bench.write_wav = lambda p, x: None
real, Random = donor.other_word, random.Random
def clips(args, seed, rule):
    bench.other_word = rule; bench.random = types.SimpleNamespace(Random=lambda s: Random(seed))
    with tempfile.TemporaryDirectory() as d:
        sys.argv = ['bench.py', *args, '--models', '', '--out', os.devnull, '--dump', d]; bench.main()
        return json.load(open(os.path.join(d, 'cases.json'), encoding='utf-8'))
def derived(seed, rule):  # clips from outside: six short texts of one reader that share their words
    bench.other_word = rule; bench.cut_word = bench.put_word = lambda *a: []
    texts = [['باب', 'دار', w, 'باب', 'دار'] for w in ('قمر', 'بحر', 'نهر', 'جبل', 'سهل', 'واد')]
    items = [dict(base=dict(key=f't:{i + 1}', reader='r1', expected=t), case='ok', k=None, audio=[]) for i, t in enumerate(texts)]
    return bench.derive_cases(items, lambda a, w: [dict(start=i, end=i + 1, gop=0) for i in range(len(w))], Random(seed), None)[0]
abyat = json.load(open(os.path.join(bench.ROOT, 'site/data/tuhfa/abyat.json'), encoding='utf-8'))['abyat']
def text(key, all_):
    s, n = key.split(':')
    if all_: return next(c['expected'] for c in all_ if c['key'] == key)
    return ' '.join(abyat[n]).split() if s == 't' else bench.words_of(json.load(open(os.path.join(bench.ROOT, f'site/data/quran/{int(s):03d}.json'), encoding='utf-8'))['ayat'][int(n) - 1])
out = {}
for name, make, seeds in (('quran', lambda s, r: clips(['--audio', 'x', '--parts', 'm01,m05,m61', '--per-part', '25'], s, r), range(7, 27)), ('tuhfa', lambda s, r: clips(['--tuhfa', 'x'], s, r), range(7, 27)), ('derived', derived, range(20))):
    r = out[name] = dict(replaced=0, itself=0, before=0, moved=0, first=None)
    for seed in seeds:
        new, old = make(seed, real), make(seed, lambda words, j, word: j)
        for a, b in zip(new, old, strict=True):
            if a['case'] != 'sub': assert a == b; continue
            same = lambda c: donor.bare(text(c['donor'].split(' ')[0], new if name == 'derived' else None)[int(c['donor'].split(' ')[2]) - 1]) == donor.bare(c['expected'][c['k']])
            r['replaced'] += 1; r['itself'] += same(a); r['before'] += same(b); r['moved'] += a != b and not same(b)
        if seed == 7: r['first'] = new == old
print(json.dumps(out))`;

test('TST-149: a word is never replaced by itself, wherever the bench replaces one, and no other clip changes', () => {
  const r = JSON.parse(execFileSync('python3', ['-c', CHOOSE, path.join(ROOT, 'tools/asr')], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
  for (const [name, x] of Object.entries(r)) {
    assert.ok(x.replaced > 100 && x.before > 0, `${name}: without the rule it does happen (${JSON.stringify(x)})`);
    assert.deepEqual([x.itself, x.moved], [0, 0], name);
  }
  assert.ok(r.quran.first && r.tuhfa.first, 'the clips measured so far (the bench\'s own seed) are the same ones');
});

test('TST-149: its notes are not word mistakes in the pairs, and a verse it does not grade is left out, not clean', () => {
  const row = (wav, o) => ({ wav, case: 'ok', k: null, expected: ['a', 'b'], ...o });
  const g = agree(new Map([['tasmee', [row('0', { marks: ['right', 'right'], pron: [{ i: 1, cls: 'madd' }] }), row('1', { marks: null, pron: [], unheard: true })]]]));
  assert.deepEqual([g[0].n, g[0].clean], [1, 1]);
});

test('TST-149: both come at a fixed version, Tasmee with checksums, and Tilawa sends nothing', () => {
  const models = read('tools/asr/tajweed-models.sh');
  for (const f of ['tasmee/package.whl', 'tasmee/tools/quran_phonemizer.py', 'tasmee/tools/build_tables.py'])
    assert.match(models, new RegExp(`^get ${f.replaceAll('.', '\\.')} \\S+ [0-9a-f]{64}$`, 'm'), f);
  assert.match(models, /tasmee-engine\/[0-9a-f]{40}/, 'a commit, not a branch');
  const job = read('.github/workflows/asr-bench.yml').split(/^  (?=[a-z]+:$)/m).find(j => j.startsWith('tajweed:'));
  assert.match(job, /--legacy-peer-deps .*@tilawa\/core@3\.0\.0/, 'its peers do not change the runtime of the other models');
  assert.match(job, /not the page/, 'and the job stops if they do');
  const steps = job.split(/^      - /m).slice(1), at = re => steps.findIndex(x => re.test(x));
  assert.ok(at(/secrets\./) > 0 && at(/secrets\./) < at(/npm install|pip install|tajweed-models|setup-(python|node)/), 'the R2 keys are used and gone before anything is installed');
  assert.match(read('tools/asr/tajweed-bench.sh'), /TILAWA_TELEMETRY=0 node \S*tilawa-check\.mjs/);
  assert.match(read('tools/asr/tilawa-check.mjs'), /telemetry: false/);
});
