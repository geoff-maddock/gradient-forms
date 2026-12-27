/* ============================================================================
   Install and work offline. The site's sw.js keeps a copy of the page and of
   every font (src/app/). A file, a page inside another one (such as a Claude
   artifact) and a browser without service workers have none, and show nothing.
   ========================================================================== */
const APP_SITE = /^https?:$/.test(location.protocol) && window.isSecureContext && window.top === window && 'serviceWorker' in navigator;
const appAlone = ()=> !!window.matchMedia?.('(display-mode: standalone)').matches || navigator.standalone === true;   // running as an installed app
let appPrompt = null, appKept = null;   // Chrome's offer to install; whether everything is kept (null: not known yet)
// how to install where the browser doesn't let a page ask
function installSteps(ua = navigator.userAgent, touch = navigator.maxTouchPoints){
  const own = ' The app keeps its own library, so first choose Save my library here, then load that file in the app.';
  if(/iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && touch > 1)) return 'Tap Share, then Add to Home Screen.' + own;
  if(/Android/.test(ua)) return 'Open the browser’s menu, then choose Install or Add to Home screen.';
  if(/Firefox\//.test(ua)) return /Windows/.test(ua) ? 'Look for the web app button in the address bar. If there is none, open this page in Chrome or Edge to install it.' : 'Firefox can’t install apps on this computer. Open this page in Chrome or Edge to install it.';
  if(/Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrom|Edg/.test(ua)) return 'In the menu bar, choose File, then Add to Dock.' + own;
  return 'Look for the install button in the address bar, or Install in the browser’s menu. If there is none, it may be installed already.';
}
function syncApp(){
  document.getElementById('appBox').hidden = false;
  document.getElementById('installApp').hidden = appAlone();
  document.getElementById('appMsg').textContent = appKept === null ? 'Saving a copy to work offline…' : appKept ? 'Works offline: the page and every font are kept on this device.' : 'Opens offline, but some fonts aren’t kept yet. Reload with a connection to finish.';
}
async function startApp(){
  try{
    await navigator.serviceWorker.register('sw.js'); syncApp();
    const reg = await navigator.serviceWorker.ready, line = new MessageChannel();
    line.port1.onmessage = e => { appKept = !!e.data; syncApp(); };
    reg.active.postMessage('fill', [line.port2]);
  }catch(e){}   // no sw.js beside this copy, or the browser keeps nothing (a private window)
}
if(APP_SITE){
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); appPrompt = e; });
  window.addEventListener('appinstalled', ()=>{ appPrompt = null; navigator.storage?.persist?.().catch(()=>{}); });   // ask the browser not to clear the library when space runs low
  document.getElementById('installApp').onclick = async e => {
    if(appPrompt){ const p = appPrompt; appPrompt = null; p.prompt(); return; }   // an offer can be used once
    e.stopPropagation();   // the menu stays open to show the steps
    document.getElementById('appMsg').textContent = installSteps();
  };
  const later = ()=>setTimeout(startApp, 2000);   // after the first pictures, which matter more
  if(document.readyState === 'complete') later(); else window.addEventListener('load', later);
}
