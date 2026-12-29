// Which browser the tests in this folder drive.
//   --browser=chromium   Playwright's Chromium with software WebGL2, or CHROME=/path/to/chrome (the default)
//   --browser=chrome     the Chrome installed on this computer, drawing the way it normally does
//   --browser=firefox    Playwright's Firefox
//   --browser=webkit     Playwright's WebKit, the engine Safari is built on. Use it on a Mac: elsewhere it draws differently
//   --angle=d3d11-warp   Chromium and Chrome: how it draws. This one is Direct3D in software, for Windows without a graphics card;
//   --angle=gl-egl       is the computer's own OpenGL, on Linux without a graphics card Mesa's software one (apt: libegl-mesa0 libgl1-mesa-dri)
// Install one with:  npx --prefix tests/render playwright-core install firefox
'use strict';
const opt = k => { const a = process.argv.find(a => a.startsWith(`--${k}=`)); return a ? a.slice(k.length + 3) : ''; };
const BROWSER = opt('browser') || 'chromium', ENGINE = BROWSER === 'chrome' ? 'chromium' : BROWSER, ANGLE = opt('angle');
if(!['chromium', 'chrome', 'firefox', 'webkit'].includes(BROWSER)){ console.error('No such browser: ' + BROWSER); process.exit(2); }
let playwright;
try{ playwright = require('playwright-core'); }
catch(e){ console.error(`The render tests need Playwright. Run:\n  npm install --prefix tests/render\n  npx --prefix tests/render playwright-core install ${ENGINE}`); process.exit(2); }
// args: more switches for Chromium and Chrome
function launch(args = []){
  if(ENGINE === 'firefox') return playwright.firefox.launch({firefoxUserPrefs: {'webgl.force-enabled': true, 'media.navigator.streams.fake': true, 'media.navigator.permission.disabled': true, 'media.autoplay.default': 0}});
  if(ENGINE === 'webkit') return playwright.webkit.launch();
  const draw = ANGLE ? ['--use-gl=angle', '--use-angle=' + ANGLE] : BROWSER === 'chrome' ? [] : ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'];
  return playwright.chromium.launch({...(BROWSER === 'chrome' ? {channel: 'chrome'} : {executablePath: process.env.CHROME || undefined}), args: [...draw, '--ignore-gpu-blocklist', '--disable-gpu-watchdog', ...args]});
}
module.exports = {BROWSER, ENGINE, launch};
