// Fails when what a visitor must download grows past the limit.
import { readdirSync, readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const limitKib = 200;
const dir = 'dist/assets';
const bytes = readdirSync(dir)
  .filter((file) => /\.(js|css)$/.test(file))
  .reduce((sum, file) => sum + gzipSync(readFileSync(`${dir}/${file}`)).length, 0);
const kib = bytes / 1024;
console.log(`JavaScript and CSS: ${kib.toFixed(1)} KiB gzipped (limit ${limitKib})`);
process.exit(kib > limitKib ? 1 : 0);
