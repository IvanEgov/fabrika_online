// Converts every source file to UTF-8 without BOM before the build.
// Handles UTF-16 LE/BE, UTF-8 BOM and Windows-1251 (Cyrillic ANSI).
// ASCII-only on purpose so the script itself can never break.

import { readdir, readFile, writeFile, stat } from 'node:fs/promises';
import { join, extname } from 'node:path';

const ROOT = 'src';
const EXTS = new Set(['.ts', '.tsx', '.js', '.jsx', '.css', '.json', '.html']);

const strictUtf8 = new TextDecoder('utf-8', { fatal: true });
const looseUtf8 = new TextDecoder('utf-8');
const utf16le = new TextDecoder('utf-16le');
const utf16be = new TextDecoder('utf-16be');

let cp1251 = null;
try {
    cp1251 = new TextDecoder('windows-1251');
} catch {
    cp1251 = null;
}

async function walk(dir) {
    const out = [];
    let entries;
    try {
        entries = await readdir(dir, { withFileTypes: true });
    } catch {
        return out;
    }
    for (const e of entries) {
        const p = join(dir, e.name);
        if (e.isDirectory()) {
            if (e.name === 'node_modules' || e.name.startsWith('.')) continue;
            out.push(...(await walk(p)));
        } else if (EXTS.has(extname(e.name).toLowerCase())) {
            out.push(p);
        }
    }
    return out;
}

function decode(bytes) {
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) {
        return { text: utf16le.decode(bytes.subarray(2)), enc: 'utf-16le' };
    }
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
        return { text: utf16be.decode(bytes.subarray(2)), enc: 'utf-16be' };
    }
    const hasBom = bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf;
    try {
        return { text: strictUtf8.decode(bytes), enc: hasBom ? 'utf-8-bom' : 'utf-8' };
    } catch {
        if (cp1251) return { text: cp1251.decode(bytes), enc: 'windows-1251' };
        return { text: looseUtf8.decode(bytes), enc: 'invalid-utf-8' };
    }
}

const files = await walk(ROOT);
let fixed = 0;
let scanned = 0;

for (const file of files) {
    const info = await stat(file);
    if (!info.isFile() || info.size === 0) continue;
    scanned++;
    const bytes = await readFile(file);
    const { text, enc } = decode(bytes);
    if (enc === 'utf-8') continue;
    await writeFile(file, text, 'utf8');
    console.log(`  ${enc.padEnd(14)} -> utf-8  ${file}`);
    fixed++;
}

console.log(`encoding: ${scanned} files scanned, ${fixed} converted`);