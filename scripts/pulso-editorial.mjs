import {execFileSync} from 'node:child_process';
import {readFileSync, writeFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const formatLima = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit'
});
const release = /\b(lanza\w*|estrena\w*|presenta\w*|launch\w*|releas\w*|introduc\w*|now available|ya esta disponible|beta|preview)\b/;
const update = /\b(actualiza\w*|mejora\w*|incorpora\w*|update\w*|upgrade\w*|adds|expands|new feature)\b/;
const product = /\b(model\w*|chatgpt|claude|gemini|copilot|notebooklm|perplexity|deepseek|gpt\S*|llama\.cpp|tool\w*|herramienta\w*)\b/;
const areas = ['Legal', 'Finanzas', 'Administración', 'Tecnología'];
const fold = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
const fiscalDay = value => formatLima.format(new Date(value));
const mondayOf = now => {
  const day = new Date(fiscalDay(now) + 'T12:00:00Z');
  day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
  return day.toISOString().slice(0, 10);
};
function sourceUrl(value) {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.href : '';
  } catch {
    return '';
  }
}
function note(item, translations) {
  const title = translations[item.id]?.t || item.t;
  if (!item.id || !title || !item.f || !sourceUrl(item.u)) return null;
  return {id:item.id, title, source:item.f, url:sourceUrl(item.u), date:item.d, original:item.t};
}
function medium(source) {
  const name = fold(source).replace(/^[-\s]+/, '').replace(/\s+/g,' ').trim();
  if (/^(el peruano|el comercio|infobae|el pais)(?:\b|$)/.test(name)) {
    return name.match(/^(el peruano|el comercio|infobae|el pais)/)[0];
  }
  return name;
}
function selectEditorial(pool, limit) {
  const counts = new Map();
  const wellDocumented = ({item,row}) =>
    Number(Boolean(item.s?.trim())) + Number(new URL(row.url).hostname !== 'news.google.com');
  const ordered = [...pool].sort((a,b) => wellDocumented(b) - wellDocumented(a));
  const picked = [];
  for (const {row} of ordered) {
    const key = medium(row.source);
    const count = counts.get(key) || 0;
    if (count >= 2) continue;
    counts.set(key,count+1);
    picked.push(row);
    if (picked.length === limit) break;
  }
  return picked;
}

function sortedNotes(items, translations, now, maxAge) {
  const unique = new Map();
  for (const item of items) {
    if (item.ai_relevant !== true) continue;
    const elapsed = now - Date.parse(item.d);
    if (!(elapsed >= 0 && elapsed < maxAge) || unique.has(item.id)) continue;
    const row = note(item, translations);
    if (row) unique.set(item.id, {item, row});
  }
  const localNorm = item => Number(item.region === 'PE' && item.type === 'norma');
  return [...unique.values()].sort((a,b) => localNorm(b.item) - localNorm(a.item) ||
    (b.item.score || 0) - (a.item.score || 0) || Date.parse(b.row.date) - Date.parse(a.row.date) ||
    a.row.id.localeCompare(b.row.id));
}
export function generate(now, latest, weekly, translations, sources, previous = {}) {
  const current = mondayOf(now);
  const pool = sortedNotes([...(latest.items || []), ...(weekly.items || [])], translations, now, 7 * DAY);
  const highlights = selectEditorial(pool.filter(({row}) => now - Date.parse(row.date) < DAY), 5);
  const primary = new Set(sources.filter(x => /empresa \(fuente primaria\)/i.test(x.trust || '')).map(x => x.id));
  const models = pool.flatMap(({item,row}) => {
    if (!primary.has(item.src) || new URL(row.url).hostname === 'news.google.com') return [];
    const title = fold(row.original + ' ' + row.title);
    if (!product.test(title)) return [];
    const type = release.test(title) ? 'lanzamientos' : update.test(title) ? 'actualizaciones' : null;
    return type ? [{...row,type}] : [];
  });
  const kept = previous.approved && typeof previous.approved === 'object' ? previous.approved : {};
  return {
    version:1, generatedAt:new Date(now).toISOString(), week:current, windowFrom:fiscalDay(now - 7 * DAY),
    windowTo:fiscalDay(now), selection:selectEditorial(pool,10), highlights,
    models:models.sort((a,b) => Date.parse(b.date) - Date.parse(a.date)).slice(0, 30),
    approved:kept, issue:previous.issue?.week === current ? previous.issue : null
  };
}
export function approval(comment, issue, week, owner, now) {
  const created = Date.parse(comment.created_at);
  const edited = Date.parse(comment.updated_at || comment.created_at);
  if (comment.user?.login?.toLowerCase() !== owner.toLowerCase() ||
      comment.author_association !== 'OWNER' || !(created <= edited && edited <= now) ||
      !(created >= Date.parse(issue.created_at)) || mondayOf(edited) !== week) return null;
  const lines = comment.body.replace(/\r\n/g, '\n').trim().split('\n');
  if (lines.shift() !== 'APROBAR ' + week) return null;
  const records = [];
  for (const line of lines) {
    if (!line.trim()) continue;
    const parts = line.split('|').map(x => x.trim());
    const [area,id,review,action] = parts;
    const selected = issue.notes.find(row => row.id === id);
    if (parts.length !== 4 || !areas.includes(area) || !selected ||
        !review || review.length > 600 || !action || action.length > 600 ||
        records.some(row => row.area === area || row.id === id)) return null;
    records.push({...selected, area, review, action});
  }
  if (!records.length) return null;
  records.sort((a,b) => areas.indexOf(a.area) - areas.indexOf(b.area));
  return {week, date:new Date(edited).toISOString(), comment:comment.id, items:records};
}

const read = (path, fallback) => {
  try { return JSON.parse(readFileSync(path, 'utf8')); }
  catch (error) {
    if (error.code !== 'ENOENT' || fallback === undefined) throw error;
    return fallback;
  }
};
function gh(...args) {
  return execFileSync('gh', args, {encoding:'utf8',timeout:20000,maxBuffer:8*1024*1024}).trim();
}
function list(path) {
  return JSON.parse(gh('api','--paginate','--slurp',path)).flat();
}
function issueBody(data) {
  const rows = data.selection.map(row =>
    '- ' + row.id + ' · ' + row.title.replace(/\s+/g,' ') + ' — ' + row.source + ' · ' + fiscalDay(row.date) + ' — <' + row.url + '>');
  return ['<!-- pulso-editorial:' + data.week + ' -->',
    '<!-- pulso-notes:' + Buffer.from(JSON.stringify(data.selection)).toString('base64url') + ' -->',
    'Selección automática para preparar tu análisis. Solo tu comentario con el formato de aprobación autoriza publicarlo. Los issues de este repositorio son públicos.',
    ...rows,
    '', 'Para aprobar desde el celular, comenta con el siguiente formato (una línea por nota y área):',
    '', '    APROBAR ' + data.week,
    ...(data.selection.length ? ['    Legal | ' + data.selection[0].id + ' | Escribe qué revisar | Escribe la acción propuesta'] : []),
    '', 'Puedes usar Legal, Finanzas, Administración y Tecnología. Sustituye ambos textos de ejemplo. La próxima actualización incorpora el comentario.'].join('\n');
}
function review(data, repo, now, relevant) {
  const owner = repo.split('/')[0];
  const title = 'Revisión editorial · Pulso semanal · ' + data.week;
  let issue = data.issue;
  if (!issue && data.selection.length) {
    const marker = '<!-- pulso-editorial:' + data.week + ' -->';
    const issues = list('repos/' + repo + '/issues?state=all&creator=github-actions%5Bbot%5D&per_page=100');
    const known = issues.find(entry => !entry.pull_request && entry.title === title && entry.body?.startsWith(marker));
    if (known) {
      const match = /<!-- pulso-notes:([A-Za-z0-9_-]+) -->/.exec(known.body);
      if (!match) throw new Error('El issue editorial no contiene la selección original.');
      issue = {week:data.week, number:known.number, created_at:known.created_at,
        notes:JSON.parse(Buffer.from(match[1],'base64url').toString('utf8'))};
    } else {
      const url = gh('issue','create','--repo',repo,'--title',title,'--body',issueBody(data));
      const number = Number(new URL(url).pathname.split('/').at(-1));
      if (!Number.isInteger(number) || number <= 0) throw new Error('GitHub no devolvió un número de issue.');
      const created = JSON.parse(gh('api','repos/' + repo + '/issues/' + number));
      issue = {week:data.week, number, created_at:created.created_at, notes:data.selection};
    }
  }
  if (!issue) return;
  // Apply the current admission rule to notes retained from an earlier issue.
  issue = {...issue, notes:[...new Map([...issue.notes.filter(note => relevant.has(note.id)),
    ...data.selection].map(note => [note.id,note])).values()]};
  data.issue = issue;
  const comments = list('repos/' + repo + '/issues/' + issue.number + '/comments?per_page=100');
  const confirmed = comments.map(comment => approval(comment,issue,data.week,owner,now)).filter(Boolean)
    .sort((a,b) => b.date.localeCompare(a.date) || b.comment - a.comment)[0];
  if (confirmed) data.approved[data.week] = confirmed;
  const endpoint = 'repos/' + repo + '/issues/' + issue.number;
  const existing = JSON.parse(gh('api',endpoint));
  const body = issueBody(data);
  if (existing.body?.startsWith('<!-- pulso-editorial:' + data.week + ' -->') && existing.body !== body) {
    gh('api','--method','PATCH',endpoint,'-f','body=' + body);
  }
}
function main() {
  const now = Date.now();
  const path = 'data/pulso-editorial.json';
  const latest = read('data/latest.json');
  const previous = read(path,{});
  const data = generate(now, latest, read('data/week.json',{}),
    read('data/traducciones.json',{}), read('config/sources.json').sources, previous);
  const relevant = new Set(latest.items.filter(item => item.ai_relevant === true).map(item => item.id));
  if (process.env.GH_TOKEN && process.env.GITHUB_REPOSITORY) {
    try { review(data,process.env.GITHUB_REPOSITORY,now,relevant); }
    catch (error) {
      console.warn('::warning::La revisión editorial no respondió. Se publicará la selección automática.');
      console.warn(error.message.split('\n')[0]);
    }
  }
  writeFileSync(path, JSON.stringify(data,null,2) + '\n');
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) main();



