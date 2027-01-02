#!/usr/bin/env node
// Builds the speech-recognition runtime of the page (REC) into site/assets/asr/ (git-ignored, like the audio):
//   transformers.js  Transformers.js with ONNX Runtime Web (WebAssembly only) in one ES module, for the worker
//   ort-wasm-simd-threaded.wasm  the runtime (≈14 MB; cached on first use, never precached)
// Versions are pinned here; the files come from npm.   node tools/asr/vendor.mjs
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { ROOT, SITE, ok } from '../lib/util.mjs';

// 3.8.1: 4.x expects a cache_position input that decoders exported by optimum 1.x do not have
const TJS = '3.8.1', ESBUILD = '0.24.0';
const OUT = path.join(SITE, 'assets/asr');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'asr-'));
const sh = (cmd, args) => execFileSync(cmd, args, { cwd: tmp, stdio: ['ignore', 'ignore', 'inherit'] });
fs.writeFileSync(path.join(tmp, 'package.json'), '{"private":true}');
sh('npm', ['install', '--no-audit', '--no-fund', '--ignore-scripts', `@huggingface/transformers@${TJS}`, `esbuild@${ESBUILD}`]);
fs.writeFileSync(path.join(tmp, 'entry.js'), "export { pipeline, env } from '@huggingface/transformers';\n");
fs.mkdirSync(OUT, { recursive: true });
sh(path.join(tmp, 'node_modules/.bin/esbuild'), ['entry.js', '--bundle', '--format=esm', '--minify', '--platform=browser', '--target=es2020',
  '--alias:onnxruntime-web/webgpu=onnxruntime-web/wasm', '--legal-comments=none', `--outfile=${path.join(OUT, 'transformers.js')}`]);
const ortDist = path.join(tmp, 'node_modules/onnxruntime-web/dist');
for (const f of ['ort-wasm-simd-threaded.wasm', 'ort-wasm-simd-threaded.mjs']) fs.copyFileSync(path.join(ortDist, f), path.join(OUT, f));
fs.writeFileSync(path.join(OUT, 'VERSION'), `@huggingface/transformers ${TJS}; onnxruntime-web ${JSON.parse(fs.readFileSync(path.join(tmp, 'node_modules/onnxruntime-web/package.json'))).version}\n`);
fs.rmSync(tmp, { recursive: true, force: true });
for (const f of fs.readdirSync(OUT)) console.log(f, Math.round(fs.statSync(path.join(OUT, f)).size / 1024), 'KB');
ok(`speech runtime in ${path.relative(ROOT, OUT)}`);
