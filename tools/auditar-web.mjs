
import {strict as assert} from 'node:assert';
import {createServer} from 'node:http';
import {readFile, mkdir} from 'node:fs/promises';
import {resolve, extname, sep} from 'node:path';
import {chromium, devices} from 'playwright';
import axeCore from 'axe-core';
import {resolveRoute} from '../assets/router.js';

const root = process.cwd();
const before = process.argv[2] ? resolve(process.argv[2]) : null;
const types = {'.html':'text/html','.js':'text/javascript','.css':'text/css','.json':'application/json',
  '.svg':'image/svg+xml','.png':'image/png','.webmanifest':'application/manifest+json','.xml':'application/xml'};
const server = createServer(async (req,res) => {
  try {
    const [,scope,...parts] = new URL(req.url,'http://localhost').pathname.split('/');
    const base = scope === 'antes' ? before : root;
    const path = resolve(base,parts.join('/') || 'index.html');
    if (!path.startsWith(base+sep)) throw Error('Ruta inválida');
    const type = types[extname(path)] || 'text/plain';
    res.writeHead(200,{'Content-Type':type+(type.startsWith('image/')?'':'; charset=utf-8')});
    res.end(await readFile(path));
  } catch { if (!res.headersSent) res.writeHead(404); res.end(); }
});
const pages = [
  'hoy','hoy?vista=edicion','noticias','noticias?vista=archivo','pulso-semanal','pulso-semanal?vista=preparar',
  'radar','ia-aplicada','herramientas','herramientas?vista=directorio','comparador','automatizacion','caene',
  'beneficios','briefing','boletin','lecturas','libros','podcasts','ideas','alertas','mas','mercado','asistente',
  'preferencias','regulacion','regulacion?tab=fechas','tendencias','archivo','temas','tema/agentes','area/legal',
  'estudios','estudios?area=legal','glosario','informe','metodo'
];
const links = {
  'edicion':'hoy?vista=edicion','noticias-clave?vista=visita':'noticias?vista=visita',
  'semana?x=1':'pulso-semanal?x=1&vista=preparar','ideas-original':'ideas'
};
for (const [from,to] of Object.entries(links)) assert.equal(resolveRoute('#/'+from).hash,'#/'+to);
assert.equal(resolveRoute('#/tema/%E0%A4%A').arg,'%E0%A4%A');
await mkdir('capturas-consolidacion',{recursive:true});
await new Promise(done => server.listen(0,'127.0.0.1',done));
const origin = 'http://127.0.0.1:' + server.address().port;
let browser;
const failures = [];
try {
  browser = await chromium.launch(process.env.CHROMIUM_PATH ? {executablePath:process.env.CHROMIUM_PATH} : {});
  for (const [device,options] of Object.entries({escritorio:{viewport:{width:1440,height:1000}},movil:devices['iPhone 13']})) {
    for (const theme of ['light','dark']) {
      const context = await browser.newContext({...options, serviceWorkers:'block'});
      await context.addInitScript(mode => localStorage.setItem('obs:theme',mode),theme);
      await context.route('**/*',route => route.request().url().startsWith(origin) ? route.continue() : route.abort());
      const page = await context.newPage();
      page.on('pageerror',err => failures.push(device + '/' + theme + ' ' + page.url() + ' ' + err.message));
      for (const item of pages) {
        const target = origin + '/despues/#/' + item;
        await page.goto(target,{waitUntil:'domcontentloaded'});
        try {
          await page.locator('main h1').first().waitFor({timeout:5000});
          const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
          if (overflow > 1) failures.push([device,theme,item,'desborde',overflow].join(' '));
          await page.addScriptTag({content:axeCore.source});
          const result = await page.evaluate(() => window.axe.run({runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}}));
          for (const error of result.violations) failures.push([device,theme,item,error.id,error.nodes.map(node=>node.target.join(' ')).join(', ')].join(' '));
          await page.screenshot({path:'capturas-consolidacion/'+device+'-'+theme+'-'+item.replace(/[^a-z0-9-]/g,'-')+'.png',animations:'disabled'});
        } catch (error) { failures.push(item + ' ' + error.message); }
      }
      for (const [from,to] of Object.entries(links)) {
        await page.goto(origin + '/despues/#/' + from);
        await page.waitForURL(url => url.hash === '#/'+to);
      }
      if (device === 'movil') {
        await page.setViewportSize({width:320,height:780});
        await page.goto(origin + '/despues/#/metodo',{waitUntil:'domcontentloaded'});
        const quality = page.getByRole('heading',{name:'Calidad de la última edición'});
        await quality.waitFor({timeout:5000});
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
        if (overflow > 1) failures.push([device,theme,'metodo (320 px)','desborde',overflow].join(' '));
        await page.setViewportSize(options.viewport);
      }
      if (before) {
        for (const name of ['hoy','briefing','tendencias','metodo']) {
          await page.goto(origin + '/antes/#/' + name);
          await page.locator('main h1').first().waitFor();
          await page.screenshot({path:'capturas-consolidacion/antes-'+device+'-'+theme+'-'+name+'.png'});
        }
      }
      await context.close();
    }
  }
  for (const file of ['feed.xml','boletin.xml','manifest.webmanifest','sw.js']) {
    const response = await fetch(origin+'/despues/'+file);
    assert.equal(response.status,200,file);
  }
  console.log(JSON.stringify({rutas:pages.length,perfiles:4,incidencias:failures},null,2));
  if (failures.length) process.exitCode = 1;
} finally {
  await browser?.close();
  await new Promise(done => server.close(done));
}
