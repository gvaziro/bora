// Иконки приложения: галу на фоне плитки. Запускать, только если меняется рисунок.
import sharp from 'sharp';
import { writeFileSync } from 'node:fs';
const galo = `<path d="M38 78C10 78 4 50 14 30c4 14 12 20 22 24Z" fill="#6fa0e2"/><path d="M40 72C20 62 20 36 34 20c0 14 6 24 14 32Z" fill="#f2b632"/><path d="M46 66C34 52 38 32 50 22c-2 12 2 22 8 30Z" fill="#3fb37f"/>
<path d="M52 102v12m-7 0h13M70 102v12m-6 0h13" stroke="#f2b632" stroke-width="4.5" stroke-linecap="round" fill="none"/>
<path d="M34 74c0-14 12-18 24-24 8-4 10-14 12-22 3-10 24-9 25 6 1 12-3 18-3 30 0 26-12 42-32 42-16 0-26-14-26-32Z" fill="#fff"/>
<path d="M71 19c-5-9 4-14 8-7 1-9 12-8 11 0 7-4 11 5 4 10Z" fill="#e2503a"/><path d="M94 34l14 5-14 5Z" fill="#f2b632"/><path d="M92 46c5 2 5 12 0 14-4-3-4-10 0-14Z" fill="#e2503a"/>
<circle cx="83" cy="33" r="3.4" fill="#14213d"/><path d="M58 92c-9-7-13-12-9-18 3-4 8-2 9 2 1-4 6-6 9-2 4 6 0 11-9 18Z" fill="#e2503a"/>
<g fill="#1f4e9c"><circle cx="74" cy="66" r="2.6"/><circle cx="82" cy="72" r="2.6"/><circle cx="78" cy="82" r="2.6"/></g>`;
const make = (scale, round) => { const o = (120 - 120 * scale) / 2; return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120"><rect width="120" height="120" rx="${round}" fill="#1f4e9c"/><g fill="#2a5fb5"><circle r="30"/><circle cx="120" r="30"/><circle cy="120" r="30"/><circle cx="120" cy="120" r="30"/></g><g transform="translate(${o} ${o}) scale(${scale})">${galo}</g></svg>`; };
const clip = make(0.8, 26).replace('<g fill="#2a5fb5">', '<clipPath id="c"><rect width="120" height="120" rx="26"/></clipPath><g fill="#2a5fb5" clip-path="url(#c)">');
writeFileSync('public/icons/icon.svg', clip);
const png = (svg, size, name) => sharp(Buffer.from(svg), { density: 600 }).resize(size, size).png({ compressionLevel: 9 }).toFile(`public/icons/${name}.png`);
await Promise.all([png(clip, 192, 'icon-192'), png(clip, 512, 'icon-512'), png(make(0.62, 0), 512, 'maskable-512'), png(make(0.78, 0), 180, 'apple-180')]);
