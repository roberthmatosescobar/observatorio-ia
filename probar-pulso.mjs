import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {chromium} from 'playwright';
import {generate, approval} from '../scripts/pulso-editorial.mjs';

const root = process.cwd();
const baseline = process.argv[2] && resolve(process.argv[2]);
const now = Date.parse('2026-12-07T14:00:00Z');
const read = file => readFile(resolve(root,file),'utf8').then(JSON.parse);
const [latest, week, sources] = await Promise.all([
  read('data/latest.json'), read('data/week.json'), read('config/sources.json')
]);
const note = {
  ...latest.items.find(row => row.src === 'openai'),
  id:'abcdef123456', t:'OpenAI lanza un nuevo modelo (simulación)',
  f:'OpenAI · Simulación', src:'openai', u:'https://openai.com/',
  d:'2026-12-07T12:00:00Z', score:90, ai_relevant:true
};
const live = generate(now,{items:[note]}, {}, {}, sources.sources);
assert.equal(live.week,'2026-12-07');
assert.equal(live.models.length,1);
assert.equal(live.highlights.length,1);
const issue = {created_at:'2026-12-07T12:30:00Z',notes:live.selection};
const comment = {
  user:{login:'roberthmatosescobar'}, author_association:'OWNER',
  body:'APROBAR 2026-12-07\nLegal | abcdef123456 | Revisión simulada | Acción simulada',
  created_at:'2026-12-07T13:00:00Z', id:123
};
const owner = 'roberthmatosescobar';
const approved = approval(comment,issue,live.week,owner,now);
assert.ok(approved);
assert.equal(approval({...comment,user:{login:'otro'}},issue,live.week,owner,now),null);
assert.equal(approval({...comment,body:comment.body.replace(live.week,'2026-11-30')},issue,live.week,owner,now),null);
const previous = {...approved,week:'2026-11-30',date:'2026-11-30T13:00:00Z',
  items:approved.items.map(row=>({...row, title:'Edición histórica simulada',review:'Revisión histórica simulada'}))};

const mime = {'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
  '.json':'application/json','.css':'text/css; charset=utf-8','.svg':'image/svg+xml',
  '.png':'image/png','.xml':'application/xml','.webmanifest':'application/manifest+json'};
const server = createServer(async (req,res) => {
  try {
    const [,scope,...parts] = new URL(req.url,'http://localhost').pathname.split('/');
    const source = scope === 'antes' ? baseline : root;
    if (!source) throw Error('Vista anterior ausente');
    const path = resolve(source,...(parts.filter(Boolean).length ? parts : ['index.html']));
    if (!path.startsWith(source+sep)) throw Error('Ruta inválida');
    const bytes = await readFile(path);
    res.writeHead(200,{'Content-Type':mime[extname(path)] || 'application/octet-stream'});
    res.end(bytes);
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise(resolve => server.listen(0,'127.0.0.1',resolve));
const address = 'http://127.0.0.1:' + server.address().port;
await mkdir('capturas-etapa-1',{recursive:true});
const browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
try {
  for (const [device,viewport] of Object.entries({escritorio:{width:1440,height:1140},iphone:{width:390,height:844}})) {
    for (const theme of ['light','dark']) {
      const context = await browser.newContext({viewport,serviceWorkers:'block'});
      await context.addInitScript(({date,theme})=>{
        localStorage.setItem('obs:theme',theme);
        const Native = Date;
        window.Date = class extends Native {
          constructor(...args){super(...(args.length ? args : [date]));}
          static now(){return date;}
        };
      },{date:now,theme});
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror',err=>{ errors.push(err.message); console.error(err); });
      let current = live;
      await page.route('**/data/pulso-editorial.json*',route=>route.fulfill({json:current}));
      await page.route('**/data/latest.json*',route=>route.fulfill({json:{...latest,updated:live.generatedAt,items:[note],count:1}}));
      await page.route('**/data/week.json*',route=>route.fulfill({json:{...week,updated:live.generatedAt,items:[note]}}));
      for (const state of [...(baseline?['antes']:[]),'sin-aprobacion','con-aprobacion']) {
        current = {...live,approved:{[previous.week]:previous,...(state==='con-aprobacion'?{[live.week]:approved}:{})}};
        const scope = state === 'antes' ? 'antes' : 'despues';
        for (const [route,heading] of [['hoy','Panorama ejecutivo'],['pulso-semanal','Pulso semanal']]) {
          await page.goto(address+'/'+scope+'/?escenario='+state+'#/'+route);
          await page.getByRole('heading',{name:heading,exact:true}).waitFor({timeout:5000});
          const text = await page.locator('main').innerText();
          if (state === 'antes' && route === 'pulso-semanal') assert.match(text,/23 al 29 de noviembre/);
          if (state !== 'antes') {
            assert.match(text,/Selección automática/);
            assert.match(text,/OpenAI lanza un nuevo modelo/);
            if (route === 'pulso-semanal') assert.match(text,/7 .*dic/iu);
            if (state === 'con-aprobacion') assert.match(text,route==='hoy'?/Revisión simulada/:/Acción simulada/);
            else {
              assert.doesNotMatch(text,/Revisión simulada|Acción simulada/);
              if (route==='pulso-semanal') assert.match(text,/Última edición aprobada/);
            }
          }
          await page.screenshot({path:'capturas-etapa-1/'+device+'-'+theme+'-'+state+'-'+route+'.png',fullPage:device==='iphone'});
        }
      }
      assert.deepEqual(errors,[]);
      await context.close();
    }
  }
  console.log('Verificación del 7 de diciembre: portada y semana en ambos temas y tamaños, con y sin aprobación.');
} finally {
  await browser.close();
  await new Promise(resolve=>server.close(resolve));
}
