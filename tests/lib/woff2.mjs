// The tables and the name records of a shipped WOFF2 font, with no dependency (TST-140).
import zlib from 'node:zlib';

const KNOWN = ['cmap', 'head', 'hhea', 'hmtx', 'maxp', 'name', 'OS/2', 'post', 'cvt ', 'fpgm', 'glyf', 'loca', 'prep', 'CFF ', 'VORG', 'EBDT', 'EBLC', 'gasp',
  'hdmx', 'kern', 'LTSH', 'PCLT', 'VDMX', 'vhea', 'vmtx', 'BASE', 'GDEF', 'GPOS', 'GSUB', 'EBSC', 'JSTF', 'MATH', 'CBDT', 'CBLC', 'COLR', 'CPAL', 'SVG ', 'sbix',
  'acnt', 'avar', 'bdat', 'bloc', 'bsln', 'cvar', 'fdsc', 'feat', 'fmtx', 'fvar', 'gvar', 'hsty', 'just', 'lcar', 'mort', 'morx', 'opbd', 'prop', 'trak', 'Zapf',
  'Silf', 'Glat', 'Gloc', 'Feat', 'Sill', 'DSIG'];

/** { tag → the table's bytes } (`glyf`/`loca` as transformed by WOFF2). */
export function woff2Tables(buf) {
  if (buf.toString('latin1', 0, 4) !== 'wOF2') throw new Error('not a WOFF2 file');
  const numTables = buf.readUInt16BE(12), compLen = buf.readUInt32BE(20);
  let o = 48; const u128 = () => { let v = 0; for (let i = 0; i < 5; i++) { const b = buf[o++]; v = v * 128 + (b & 0x7f); if (!(b & 0x80)) return v; } throw new Error('bad UIntBase128'); };
  const dir = [];
  for (let i = 0; i < numTables; i++) {
    const flags = buf[o++], idx = flags & 0x3f, ver = flags >> 6;
    const tag = idx === 0x3f ? buf.toString('latin1', o, (o += 4)) : KNOWN[idx];
    const orig = u128(), transformed = tag === 'glyf' || tag === 'loca' ? ver === 0 : ver !== 0;
    dir.push({ tag, len: transformed ? u128() : orig });
  }
  const data = zlib.brotliDecompressSync(buf.subarray(o, o + compLen));
  let at = 0;
  return Object.fromEntries(dir.map(t => [t.tag, data.subarray(at, (at += t.len))]));
}

/** The strings of one name ID in the Windows Unicode records (platform 3). */
export function nameStrings(buf, nameId) {
  const t = woff2Tables(buf).name, count = t.readUInt16BE(2), base = t.readUInt16BE(4), out = [];
  for (let i = 0; i < count; i++) {
    const r = 6 + i * 12;
    if (t.readUInt16BE(r) !== 3 || t.readUInt16BE(r + 6) !== nameId) continue;
    const len = t.readUInt16BE(r + 8), off = base + t.readUInt16BE(r + 10);
    out.push(Buffer.from(t.subarray(off, off + len)).swap16().toString('utf16le'));
  }
  return out;
}
