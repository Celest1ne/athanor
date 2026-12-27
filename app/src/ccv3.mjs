// CCv3 (Character Card V3) builder + PNG embedder + validator. Standard Node ESM.
import zlib from 'node:zlib';
import { createRequire } from 'node:module';

const zz = zlib.default ?? zlib;
const defflate = zz.deflateSync;
const inflate = zz.inflateSync;

export function buildCcv3(data) {
  return { spec: 'chara_card_v3', spec_version: '3.0', data };
}

// Ooba / TextGeneration JSON (per oobabooga/character-editor index.html)
export function buildOoba(data) {
  return {
    char_name: data.name,
    char_persona: [data.description, data.personality].filter(Boolean).join('\n'),
    world_scenario: data.scenario ?? '',
    char_greeting: data.first_mes ?? '',
    example_dialogue: data.mes_example ?? '',
  };
}

export function buildCcv2(data) {
  return {
    spec: 'chara_card_v2',
    spec_version: '2.0',
    data: {
      name: data.name,
      description: data.description,
      personality: data.personality,
      scenario: data.scenario,
      first_mes: data.first_mes,
      mes_example: data.mes_example,
      alternate_greetings: data.alternate_greetings ?? [],
      system_prompt: data.system_prompt,
      creator_notes: data.creator_notes,
      tags: data.tags ?? [],
      creator: data.creator ?? 'Athanor',
      character_version: data.character_version ?? '1.0',
      character_book: data.character_book ?? null,
      extensions: data.extensions ?? {},
    },
  };
}

// ---------------- CRC32 / PNG chunk helpers

const CRCRC = (() => {
  const t = [];
  for (let z = 0; z < 256; z++) t[z] = 0;
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? ((0xedb88320 ^ (c >>> 1)) >>> 0) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

export function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = (CRCRC[(c ^ buf[i]) & 0xff] ^ (c >>> 8)) >>> 0;
  }
  return (c ^ 0xffffffff) >>> 0;
}

function be32(v) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(v >>> 0);
  return b;
}

function chunk(type, data) {
  const tb = Buffer.from(type, 'ascii');
  const body = Buffer.concat([tb, data]);
  return Buffer.concat([be32(data.length), body, be32(crc32(body))]);
}

function ihdrChunk(width, height) {
  const d = Buffer.alloc(13);
  d.writeUInt32BE(width, 0);
  d.writeUInt32BE(height, 4);
  d[8] = 8; d[9] = 2; d[10] = 0; d[11] = 0; d[12] = 0;
  return chunk('IHDR', d);
}

function scanlines(width, height) {
  const rowLen = 1 + width * 3;
  const raw = Buffer.alloc(rowLen * height);
  for (let y = 0; y < height; y++) {
    const off = y * rowLen;
    raw[off] = 0;
    const r = 250 - Math.floor((y / height) * 20);
    const g = 236 - Math.floor((y / height) * 50);
    const b = 210 - Math.floor((y / height) * 60);
    for (let x = 0; x < width; x++) {
      raw[off + 1 + x * 3] = r;
      raw[off + 2 + x * 3] = g;
      raw[off + 3 + x * 3] = b;
    }
  }
  return raw;
}

export function embedCardInPng(cardJson, { width = 480, height = 640 } = {}) {
  const json = typeof cardJson === 'string' ? cardJson : JSON.stringify(cardJson);
  const value = Buffer.from(json, 'utf8').toString('base64');
  const textData = Buffer.concat([Buffer.from('ccv3\0', 'ascii'), Buffer.from(value, 'ascii')]);
  const png = Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    ihdrChunk(width, height),
    chunk('tEXt', textData),
    chunk('IDAT', defflate(scanlines(width, height))),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  return png;
}

export function extractPngChunks(buffer) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buffer.length < 8 || !buffer.subarray(0, 8).equals(sig)) {
    throw new Error('not a PNG');
  }
  const chunks = {};
  let off = 8;
  while (off + 8 <= buffer.length) {
    const len = buffer.readUInt32BE(off);
    const type = buffer.toString('ascii', off + 4, off + 8);
    const dataStart = off + 8;
    const dataEnd = dataStart + len;
    const data = buffer.subarray(dataStart, dataEnd);
    if (type === 'tEXt') {
      const zero = data.indexOf(0);
      if (zero > 0) chunks[data.toString('latin1', 0, zero)] = data.toString('latin1', zero + 1);
    }
    if (type === 'IEND') break;
    off = dataEnd + 4;
  }
  return chunks;
}

export function decodeCcv3FromPng(buffer) {
  const chunks = extractPngChunks(buffer);
  const v = chunks.ccv3 ?? chunks.chara;
  if (!v) throw new Error('no card chunk in PNG');
  const s = v.trim();
  const json = s[0] === '{' || s[0] === '[' ? s : Buffer.from(s, 'base64').toString('utf8');
  return JSON.parse(json);
}

// cross-check with Loom's compiled CJS parser (E:\awe\dist-electron)
export function loomParse(buffer, jsonObj) {
  try {
    const requare = createRequire(import.meta.url ?? import.meta.url);
    const st = requare('E:\\awe\\dist-electron\\electron\\sillytavern.js');
    return {
      byBuffer: st.parseCharacterCardBuffer(buffer).fields,
      byJson: jsonObj ? st.parseCharacterCardJson(jsonObj).fields : null,
    };
  } catch (e) {
    return { error: String(e?.message ?? e) };
  }
}

// ---------------- CHARX (.charx = zip with card.json at root)

function le16(v) {
  const b = Buffer.alloc(2);
  b.writeUInt16LE(v >>> 0);
  return b;
}

function le32(v) {
  const b = Buffer.alloc(4);
  b.writeUInt32LE(v >>> 0);
  return b;
}

export function buildCharx(cardJson, extraFiles = []) {
  const files = [
    { name: 'card.json', data: Buffer.from(typeof cardJson === 'string' ? cardJson : JSON.stringify(cardJson), 'utf8') },
    ...extraFiles,
  ];
  const parts = [];
  const central = [];
  let offset = 0;
  for (const f of files) {
    const nameBuf = Buffer.from(f.name, 'ascii');
    const crc = crc32(f.data) >>> 0;
    const lh = Buffer.concat([
      le32(0x04034b50), le16(20), le16(0), le16(0), le16(0), le16(0),
      le32(crc), le32(f.data.length), le32(f.data.length), le16(nameBuf.length), le16(0),
      nameBuf,
    ]);
    parts.push(lh, f.data);
    central.push(Buffer.concat([
      le32(0x02014b50), le16(20), le16(20), le16(0), le16(0), le16(0), le16(0),
      le32(crc), le32(f.data.length), le32(f.data.length), le16(nameBuf.length), le16(0), le16(0),
      le16(0), le16(0), le32(0), le32(offset),
      nameBuf,
    ]));
    offset += lh.length + f.data.length;
  }
  const cd = Buffer.concat(central);
  const end = Buffer.concat([
    le32(0x06054b50), le16(0), le16(0), le16(files.length), le16(files.length),
    le32(cd.length), le32(offset), le16(0),
  ]);
  return Buffer.concat([...parts, cd, end]);
}

export function readCharx(zipBuf) {
  const files = {};
  let off = 0;
  while (off + 4 <= zipBuf.length) {
    const sig = zipBuf.readUInt32LE(off);
    if (sig !== 0x04034b50) break;
    const nlen = zipBuf.readUInt16LE(off + 26);
    const elen = zipBuf.readUInt16LE(off + 28);
    const usize = zipBuf.readUInt32LE(off + 22);
    const name = zipBuf.subarray(off + 30, off + 30 + nlen).toString('ascii');
    const dataStart = off + 30 + nlen + elen;
    files[name] = zipBuf.subarray(dataStart, dataStart + usize);
    off = dataStart + usize;
  }
  return files;
}

