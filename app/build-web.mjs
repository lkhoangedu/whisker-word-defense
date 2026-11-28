// Copies the game (the folder above) into www/, the folder the phone apps load, and adds the app-only pieces:
// the bundled font, the ad settings and native.js. The game's own files are never changed by this.
import { cpSync, rmSync, mkdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname, here = new URL('.', import.meta.url).pathname, www = here + 'www/';
rmSync(www, { recursive: true, force: true }); mkdirSync(www);
for (const d of ['js', 'img', 'audio']) cpSync(root + d, www + d, { recursive: true });
cpSync(here + 'native/fonts', www + 'fonts', { recursive: true });
cpSync(here + 'native/app-config.js', www + 'js/app-config.js');
cpSync(here + 'native/native.js', www + 'js/native.js');
let html = readFileSync(root + 'index.html', 'utf8');
const fontsOut = html.replace(/<link rel="preconnect"[^>]*>\s*/g, '').replace(/<link href="https:\/\/fonts\.googleapis\.com[^>]*>/, '<link href="fonts/fonts.css" rel="stylesheet">');
if (fontsOut === html || /fonts\.googleapis/.test(fontsOut)) throw new Error('Google Fonts link not found in index.html: update build-web.mjs');
html = fontsOut.replace('<script src="js/data.js"></script>', '<script src="js/app-config.js"></script>\n<script src="js/native.js"></script>\n<script src="js/data.js"></script>');
if (!html.includes('js/native.js')) throw new Error('script list changed in index.html: update build-web.mjs');
writeFileSync(www + 'index.html', html);
const ads = /ads: '(\w+)'/.exec(readFileSync(here + 'native/app-config.js', 'utf8'))[1];
console.log('www/ ready (ads: ' + ads + ')');
