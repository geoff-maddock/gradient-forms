const pw=require('../render/node_modules/playwright-core');const fs=require('fs');
const modes={swift:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],lvp:['--use-gl=angle','--use-angle=vulkan','--enable-features=Vulkan'],gl:['--use-gl=angle','--use-angle=gl-egl']};
(async()=>{const mode=process.argv[2],ids=process.argv[3].split(','),out=process.argv[4],N=+(process.argv[5]||192);
if(mode==='lvp')process.env.VK_ICD_FILENAMES=process.env.VK_DRIVER_FILES='/usr/share/vulkan/icd.d/lvp_icd.json';
const b=await pw.chromium.launch({...(process.env.CHANNEL?{channel:process.env.CHANNEL}:{executablePath:process.env.CHROME||undefined}),args:[...modes[mode],'--ignore-gpu-blocklist','--disable-gpu-watchdog']});
const p=await b.newPage({viewport:{width:900,height:700}});p.on('console',m=>m.type()==='error'&&!/net::|Failed to load/.test(m.text())&&console.log('ERR',m.text().slice(0,200)));await p.route(/^https?:/,r=>r.abort());await p.goto('file://'+require('path').resolve('dist/index.html')+'');await p.waitForFunction(()=>typeof S!=='undefined'&&!!S&&LAYERS.length>0);
await p.addScriptTag({path:'tests/render/page.js'});
console.log(mode,await p.evaluate(()=>{const x=gl.getExtension('WEBGL_debug_renderer_info');return gl.getParameter(x.UNMASKED_RENDERER_WEBGL)}));
await p.evaluate(()=>{RT.hold();setPlaying(false);SETTINGS.morph=0;grainOverride=0});let T=0;
for(const id of ids){const r=await p.evaluate(async([id,N])=>{RT.vis(id);RT.size(N,1);let t=performance.now();await RT.compile(scenesInUse());const c=performance.now()-t;t=performance.now();RT.frame(.3);const f1=performance.now()-t;t=performance.now();let f;for(let i=0;i<4;i++)f=RT.frame(.1+i*.2);return {c,f1,f:(performance.now()-t)/4,px:Array.from(f)}},[id,N]);
if(out)fs.writeFileSync(`${out}-${mode}-${id}.bin`,Buffer.from(r.px));T+=r.c+r.f1+4*r.f;console.log(id.padEnd(14),'compile',r.c.toFixed(0).padStart(6),'first',r.f1.toFixed(0).padStart(6),'frame',r.f.toFixed(0).padStart(6))}
console.log('total',(T/1000).toFixed(1));await b.close()})().catch(e=>{console.log(String(e).slice(0,600));process.exit(1)})
