/* Observatorio de IA · Roberth Matos Escobar */
(() => {
  'use strict';

  const AXES = {
    regulacion: 'Regulación y políticas públicas',
    gobierno: 'Gobierno, riesgo y ética',
    empresas: 'IA en empresas y gestión',
    herramientas: 'Tecnología y modelos',
    latam: 'Perú y Latinoamérica'
  };
  const AXES_HOY = ['regulacion', 'empresas', 'gobierno', 'latam', 'herramientas'];
  const REGIONS = { PE: 'Perú', LATAM: 'Latinoamérica', INT: 'Mundo' };
  const TYPES = { norma: 'Norma', estudio: 'Estudio', caso: 'Caso', noticia: 'Noticia' };
  const AREAS = { legal: 'Legal', finanzas: 'Finanzas', administracion: 'Administración', tecnologia: 'Tecnología' };
  const LAUNCH = '2026-11-28';
  const SITE = 'https://roberthmatosescobar.github.io/observatorio-ia/';
  const $ = (s, el = document) => el.querySelector(s);
  const main = $('#main');

  const state = { latest: null, week: null, reg: null, status: null, months: [], archive: {}, filters: { axis: '', region: '', type: '', mine: '' } };
  const lazy = {};

  // ---------- almacenamiento local (seguro) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('obs:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('obs:' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };
  let saved = store.get('ideas', {});
  let read = new Set(store.get('read', []));
  let prefs = Object.assign({ view: 'detalle', hoyRegion: '', follow: [], mute: [], muteWords: [] }, store.get('prefs', {}));
  const savePrefs = () => store.set('prefs', prefs);

  let lastVisit = null;
  try {
    lastVisit = sessionStorage.getItem('obs:prevVisit');
    if (lastVisit === null) {
      lastVisit = localStorage.getItem('obs:lastVisit');
      sessionStorage.setItem('obs:prevVisit', lastVisit || '');
    }
    localStorage.setItem('obs:lastVisit', new Date().toISOString());
  } catch (e) { /* sin almacenamiento */ }
  const isNew = (it) => !!(lastVisit && it.d && new Date(it.d) > new Date(lastVisit));

  // ---------- utilidades ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const TZ = 'America/Lima';
  const fmtDate = (iso, opts) => iso ? new Date(iso).toLocaleDateString('es-PE', { timeZone: TZ, ...(opts || { day: 'numeric', month: 'short', year: 'numeric' }) }) : '';
  const fmtDay = (ymd, opts) => fmtDate(ymd + 'T12:00:00-05:00', opts || { day: 'numeric', month: 'long', year: 'numeric' });
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
  const todayYMD = () => new Date().toLocaleDateString('en-CA', { timeZone: TZ });
  function ago(iso) {
    if (!iso) return '';
    const h = (Date.now() - new Date(iso).getTime()) / 36e5;
    if (h < 1) return 'hace minutos';
    if (h < 24) return `hace ${Math.round(h)} h`;
    const d = Math.round(h / 24);
    return d === 1 ? 'ayer' : `hace ${d} días`;
  }
  const dayKey = (iso) => iso ? new Date(iso).toLocaleDateString('en-CA', { timeZone: TZ }) : 'sin-fecha';
  function dayLabel(key) {
    if (key === 'sin-fecha') return 'Sin fecha';
    const today = todayYMD();
    const yest = dayKey(new Date(Date.now() - 864e5).toISOString());
    if (key === today) return 'Hoy';
    if (key === yest) return 'Ayer';
    return cap(fmtDay(key, { weekday: 'long', day: 'numeric', month: 'long' }));
  }
  const daysFrom = (ymd) => Math.round((Date.now() - new Date(ymd + 'T12:00:00-05:00').getTime()) / 864e5);
  const isEnglish = (t) => /\b(the|and|with|for|of|to|in|on|is|are|how|why|what|new|its)\b/i.test(t) && !/[áéíóúñ¿¡]/i.test(t);
  const fold = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const mainAxis = (it) => (it.axes || []).find((a) => a !== 'latam') || it.axes?.[0] || 'empresas';
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2600);
  }
  async function getJSON(path) {
    const r = await fetch(path + '?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  }
  async function need(key, path, fallback) {
    if (!(key in lazy)) { try { lazy[key] = await getJSON(path); } catch (e) { lazy[key] = fallback; } }
    return lazy[key];
  }
  function spanishItems(items) {
    return (items || []).map(item => {
      const reviewed = lazy.editorial?.[item.id];
      const translated = lazy.traducciones?.[item.id];
      const title = reviewed?.title || translated?.t || item.t;
      const extract = reviewed?.summary || translated?.s || item.s;
      if (title === item.t && extract === item.s) return item;
      return {...item, t:title, s:extract, t_original:item.t_original || item.t,
        traduccionAutomatica: Boolean(translated && !reviewed)};
    });
  }

  async function loadMonth(m) {
    if (m && !state.archive[m]) { try { const archive = await getJSON(`data/archive/${m}.json`); state.archive[m] = {...archive, items:spanishItems(archive.items)}; } catch (e) { state.archive[m] = { items: [] }; } }
    return state.archive[m] || { items: [] };
  }
  async function allItems() {
    await Promise.all(state.months.map(loadMonth));
    const map = new Map();
    Object.values(state.archive).forEach((a) => (a.items || []).forEach((i) => map.set(i.id, i)));
    (state.latest?.items || []).forEach((i) => map.set(i.id, i));
    return [...map.values()].sort((a, b) => (b.d || '').localeCompare(a.d || ''));
  }
  function download(name, text, type) {
    const blob = new Blob([text], { type });
    const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name;
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
  }
  function toCSV(items) {
    const cols = ['fecha', 'titulo', 'medio', 'tipo_de_fuente', 'eje', 'region', 'tipo', 'areas', 'enlace'];
    const q = (v) => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const rows = items.map((i) => [dayKey(i.d), i.t, i.f, i.trust || '', AXES[mainAxis(i)], REGIONS[i.region] || '', TYPES[i.type] || '', (i.areas || []).join(' / '), i.u].map(q).join(';'));
    return '﻿' + cols.join(';') + '\n' + rows.join('\n');
  }

  // ---------- preferencias: seguir y silenciar ----------
  function isMuted(it) {
    if (prefs.mute.length && [...(it.temas || []), ...(it.ent || [])].some((x) => prefs.mute.includes(x))) return true;
    if (prefs.muteWords.length) { const n = fold(it.t + ' ' + (it.s || '')); if (prefs.muteWords.some((w) => w && n.includes(fold(w)))) return true; }
    return false;
  }
  const isMine = (it) => prefs.follow.length && [...(it.temas || []), ...(it.ent || [])].some((x) => prefs.follow.includes(x));
  const visible = (items) => items.filter((i) => !isMuted(i));

  // ---------- íconos ----------
  const P = (d) => `<svg viewBox="0 0 24 24" aria-hidden="true">${d}</svg>`;
  const ICON = {
    idea: P('<path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2h5c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z"/>'),
    read: P('<path d="m5 12 4.5 4.5L19 7"/>'),
    out: P('<path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>'),
    copy: P('<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/>'),
    list: P('<path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/>'),
    cards: P('<rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/>'),
    play: P('<path d="M8 5v14l11-7z"/>'),
    stop: P('<rect x="7" y="7" width="10" height="10" rx="1.5"/>'),
    cal: P('<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M4 10h16M9 3v4M15 3v4"/>'),
    print: P('<path d="M7 9V4h10v5M7 17H5a1 1 0 0 1-1-1v-6a1 1 0 0 1 1-1h14a1 1 0 0 1 1 1v6a1 1 0 0 1-1 1h-2M7 14h10v6H7z"/>'),
    down: P('<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>'),
    share: P('<circle cx="6" cy="12" r="2.5"/><circle cx="18" cy="6" r="2.5"/><circle cx="18" cy="18" r="2.5"/><path d="m8.2 10.8 7.6-3.6M8.2 13.2l7.6 3.6"/>'),
    present: P('<rect x="3" y="4" width="18" height="12" rx="1.5"/><path d="M12 16v4M8 20h8"/>'),
    close: P('<path d="M6 6l12 12M18 6 6 18"/>'),
    left: P('<path d="m15 6-6 6 6 6"/>'),
    right: P('<path d="m9 6 6 6-6 6"/>'),
    rss: P('<path d="M5 19h.01M5 12a7 7 0 0 1 7 7M5 5a14 14 0 0 1 14 14"/>'),
    bell: P('<path d="M6 16V11a6 6 0 1 1 12 0v5l1.5 2h-15zM10 20h4"/>'),
    plus: P('<path d="M12 5v14M5 12h14"/>'),
    mute: P('<path d="M4 4l16 16M9 9H5v6h4l5 4V14M14 5v3"/>')
  };
  const AXIS_ICON = {
    regulacion: P('<path d="M12 4v16M7 20h10M5 8h14M7 8l-2.5 6h5zM17 8l-2.5 6h5z"/>'),
    gobierno: P('<path d="M12 3l7 3v6c0 4.2-2.9 7.3-7 9-4.1-1.7-7-4.8-7-9V6z"/><path d="m9 12 2 2 4-4"/>'),
    empresas: P('<rect x="4" y="8" width="16" height="12" rx="1.5"/><path d="M9 8V5h6v3M4 13h16"/>'),
    herramientas: P('<rect x="7" y="7" width="10" height="10" rx="1.5"/><path d="M10 3v4M14 3v4M10 17v4M14 17v4M3 10h4M3 14h4M17 10h4M17 14h4"/>'),
    latam: P('<path d="M12 21s-6-5.6-6-11a6 6 0 0 1 12 0c0 5.4-6 11-6 11z"/><circle cx="12" cy="10" r="2.2"/>')
  };
  const AREA_ICON = {
    legal: AXIS_ICON.regulacion, finanzas: P('<path d="M4 19h16M6 16V10M10 16V6M14 16v-4M18 16V8"/>'),
    administracion: P('<circle cx="9" cy="8" r="3"/><path d="M3 19a6 6 0 0 1 12 0M16 11a3 3 0 1 0 0-6M21 19a5 5 0 0 0-4-4.9"/>'),
    tecnologia: AXIS_ICON.herramientas
  };

  function readingAccess(it) {
    const config = lazy.lectura || {};
    try {
      const url = new URL(it.u);
      const host = url.hostname.replace(/^www\./, '');
      const entry = config.articulos?.[host + url.pathname.replace(/\/$/, '')];
      const notice = entry?.suscripcion ? 'Requiere suscripción' :
        config.pueden_requerir_suscripcion?.some(domain => host === domain || host.endsWith('.' + domain)) ? 'Puede requerir suscripción' : '';
      return {notice,open:entry?.abierto};
    } catch { return {}; }
  }

  function readingLinks(it, showOriginal = false) {
    const {notice,open} = readingAccess(it);
    if (!notice && !open) return '';
    const lookup = 'https://www.google.com/search?' + new URLSearchParams({q:`"${it.t}" versión completa autor`});
    return `<div class="reading-access">
      ${open ? `<a class="btn" href="${esc(open.url)}" target="_blank" rel="noopener noreferrer">${esc(open.nombre)}</a>` : '<span class="stage-meta">Sin versión abierta verificada</span>'}
      ${notice ? `<span class="stage-meta">${esc(it.f)} · ${notice}</span>` : ''}
      ${showOriginal ? `<a class="btn btn--ghost" href="${esc(it.u)}" target="_blank" rel="noopener noreferrer">${ICON.out} Ver publicación original</a>` : ''}
      ${showOriginal && !open ? `<a class="btn btn--ghost" href="${esc(lookup)}" target="_blank" rel="noopener noreferrer">Buscar versión abierta</a>` : ''}
    </div>`;
  }

  // ---------- tarjeta de noticia ----------
  function story(it, size = 'normal') {
    const axis = mainAxis(it);
    const isSaved = !!saved[it.id];
    const isRead = read.has(it.id);
    const others = (it.also || []);
    const {notice,open} = readingAccess(it);


    const missingSummary = !it.s ? '<span>Sin resumen del medio</span>' : '';
    const meta = [
      `<strong>${esc(it.f)}</strong>`,
      `<time datetime="${esc(it.d || '')}">${ago(it.d)}</time>`,
      esc(TYPES[it.type] || 'Noticia'),
      esc(REGIONS[it.region] || 'Mundo')
    ];
    if (notice) meta.splice(1, 0, '<span>' + notice + '</span>');
    if (it.trust) meta.splice(1, 0, `<span class="trust${/Oficial|Organismo/.test(it.trust) ? ' trust--official' : ''}" title="Tipo de fuente">${esc(it.trust)}</span>`);
    if (isEnglish(it.t)) meta.push('<span class="lang" title="Nota en inglés">EN</span>');
    const coverage = others.length ? `<details class="coverage"><summary>+${others.length} ${others.length === 1 ? 'medio' : 'medios'}</summary>${others.slice(0, 8).map((a) => `<a href="${esc(a.u)}" target="_blank" rel="noopener">${esc(a.f)}</a>`).join('')}</details>` : '';
    const actions = `<span class="story__actions">
          <button class="act" data-act="idea" aria-pressed="${isSaved}" title="Guardar como idea para post" aria-label="Guardar como idea para post">${ICON.idea}</button>
          <button class="act" data-act="read" aria-pressed="${isRead}" title="Marcar como leído" aria-label="Marcar como leído">${ICON.read}</button>
          <a class="act" href="${esc(open?.url || it.u)}" target="_blank" rel="noopener" title="${esc(open?.nombre || notice || 'Abrir en ' + it.f)}" aria-label="${esc(open?.nombre || notice || 'Abrir en ' + it.f)}">${ICON.out}</a>
        </span>`;
    const title = `<a href="${esc(it.u)}" target="_blank" rel="noopener" data-open="${esc(it.id)}" title="Ver la ficha de la nota">${esc(it.t)}</a>`;
    if (size === 'compact') {
      return `<article class="story story--compact${isRead ? ' is-read' : ''}" data-id="${esc(it.id)}">
        <span class="dot" style="--axis-color:var(--ax-${axis})" title="${esc(AXES[axis])}"></span>
        <div class="story__body">
          <h3 class="story__title">${isNew(it) ? '<span class="new">Nuevo</span>' : ''}${title}</h3>
          <div class="story__meta">${meta.slice(0, 2).join('<span class="sep">·</span>')}${others.length ? `<span class="sep">·</span><span>+${others.length} medios</span>` : ''}${missingSummary ? '<span class="sep">·</span>' + missingSummary : ''}</div>
        </div>
        ${actions}
      </article>`;
    }
    const areas = (it.areas || []).length ? `<p class="affects">Afecta a: ${it.areas.map(esc).join(' · ')}</p>` : '';
    return `<article class="story story--${size}${isRead ? ' is-read' : ''}" data-id="${esc(it.id)}">
      <p class="axis" style="--axis-color:var(--ax-${axis})">${AXIS_ICON[axis]}${esc(AXES[axis] || axis)}${isNew(it) ? '<span class="new">Nuevo</span>' : ''}</p>
      <h3 class="story__title">${title}</h3>
      ${it.s ? `<p class="story__extract">${esc(it.s)}</p>` : '<p class="note">Sin resumen del medio</p>'}
      ${areas}
      <div class="story__foot">
        <div class="story__meta">${meta.join('<span class="sep">·</span>')}</div>
        ${actions}
      </div>
      ${coverage}
    </article>`;
  }

  function byId(id) {
    const pools = [state.latest?.items || [], ...Object.values(state.archive).map((a) => a.items || [])];
    for (const p of pools) { const f = p.find((x) => x.id === id); if (f) return f; }
    return saved[id] || null;
  }

  // ---------- ficha de la nota (formato en 4 partes) ----------
  function nextPeruDate() {
    const f = (lazy.intel?.fechas || []).filter((x) => x.jur === 'Perú' && x.fecha >= todayYMD());
    return f[0];
  }
  function guide(it) {
    const g = [];
    const ax = it.axes || [];
    if (ax.includes('regulacion') && it.region === 'PE') {
      const n = nextPeruDate();
      g.push(n ? `Confirma si tu empresa usa IA en un sector con plazo del Reglamento de la Ley 31814. El próximo vence el ${fmtDay(n.fecha)} (${n.titulo.replace('Plazo de adecuación: ', '')}).` : 'Confirma con Legal si esta norma cambia las obligaciones de tu empresa.');
    } else if (ax.includes('regulacion')) g.push('Si operas, vendes o tienes proveedores en ese mercado, pide a Legal revisar si esta norma te alcanza.');
    if (ax.includes('gobierno')) g.push('Revisa si tus controles cubren este riesgo: política de uso de IA, supervisión humana y respuesta a incidentes.');
    if (ax.includes('empresas')) g.push('Contrástala con tu hoja de ruta de IA: ¿hay un caso, una cifra o un competidor que sirva de referencia?');
    if (ax.includes('herramientas')) g.push('Evalúa si cambia el costo o la capacidad de las herramientas que ya usan tus equipos antes de sumar otra.');
    if (it.type === 'estudio') g.push('Antes de citar la cifra, revisa en la fuente la metodología, la muestra y el país del estudio.');
    (it.areas || []).slice(0, 2).forEach((a) => g.push(`Compártela con el responsable de ${a}.`));
    return g.slice(0, 4);
  }
  function related(it, pool) {
    const keys = new Set([...(it.temas || []), ...(it.ent || [])]);
    if (!keys.size) return [];
    return pool.filter((x) => x.id !== it.id && [...(x.temas || []), ...(x.ent || [])].some((k) => keys.has(k)))
      .map((x) => [x, [...(x.temas || []), ...(x.ent || [])].filter((k) => keys.has(k)).length + (x.score || 0) / 20])
      .sort((a, b) => b[1] - a[1]).slice(0, 4).map((x) => x[0]);
  }
  function tagLinks(it) {
    const defs = lazy.temas || { temas: [], entidades: [] };
    const t = (it.temas || []).map((id) => defs.temas.find((x) => x.id === id)).filter(Boolean).map((x) => `<a class="tag" href="#/tema/${x.id}">${esc(x.nombre)}</a>`);
    const e = (it.ent || []).map((id) => defs.entidades.find((x) => x.id === id)).filter(Boolean).map((x) => `<a class="tag tag--ent" href="#/tema/${x.id}">${esc(x.nombre)}</a>`);
    return [...t, ...e].join('');
  }
  async function openFicha(id) {
    const it = byId(id); if (!it) return;
    const hash = location.hash;
    await Promise.all([need('intel', 'data/inteligencia.json', {}), need('temas', 'config/temas.json', { temas: [], entidades: [] })]);
    if (location.hash !== hash) return;
    read.add(id); store.set('read', [...read].slice(-800));
    document.querySelectorAll(`.story[data-id="${CSS.escape(id)}"]`).forEach((c) => c.classList.add('is-read'));
    const axis = mainAxis(it);
    const rel = related(it, state.latest.items);
    const others = it.also || [];
    const editorial = lazy.editorial?.[id];
    const el = $('#ficha');
    el.innerHTML = `<div class="sheet__panel" role="dialog" aria-modal="true" aria-labelledby="fichaTitle" data-id="${esc(it.id)}">
      <button class="iconbtn sheet__close" data-close-ficha aria-label="Cerrar">${ICON.close}</button>
      <p class="axis" style="--axis-color:var(--ax-${axis})">${AXIS_ICON[axis]}${esc(AXES[axis])}</p>
      <h2 class="sheet__title" id="fichaTitle">${esc(editorial?.title || it.t)}</h2>
      <p class="story__meta"><strong>${esc(it.f)}</strong>${it.trust ? `<span class="sep">·</span><span class="trust${/Oficial|Organismo/.test(it.trust) ? ' trust--official' : ''}">${esc(it.trust)}</span>` : ''}<span class="sep">·</span>${esc(fmtDate(it.d, { day: 'numeric', month: 'long', year: 'numeric' }))}<span class="sep">·</span>${esc(TYPES[it.type] || 'Noticia')}<span class="sep">·</span>${esc(REGIONS[it.region] || 'Mundo')}</p>
      ${it.traduccionAutomatica ? `<p class="stage-meta">Traducción automática del título y del extracto disponible.</p>` : ''}
      ${it.t_original && it.t_original !== it.t ? `<details class="part"><summary>Título original</summary><p>${esc(it.t_original)}</p></details>` : ''}
      ${readingLinks(it,true)}
      ${editorial && dashboard ? dashboard.readingBody(it, {...dashboardHelpers, editorial:lazy.editorial}) :
        `<section class="part"><h3>Qué pasó</h3>${it.s ? `<p>${esc(it.s)}</p><p class="note">Extracto publicado por ${esc(it.f)}.</p>` : `<p class="note">Sin resumen del medio. Puedes abrir la publicación original.</p>`}</section>
        <section class="part"><h3>Qué revisar en tu organización</h3><ul class="checks">${guide(it).map((g) => `<li>${esc(g)}</li>`).join('')}</ul><p class="note">Guía de revisión por tema.</p></section>`}
      <section class="part"><h3><span>3</span>Quién más lo cubre</h3>${others.length ? `<ul class="plain">${others.slice(0, 8).map((a) => `<li><a href="${esc(a.u)}" target="_blank" rel="noopener">${esc(a.f)}</a></li>`).join('')}</ul>` : '<p class="note">Por ahora, solo este medio entre las fuentes del observatorio.</p>'}</section>
      <section class="part"><h3><span>4</span>Contexto</h3>${tagLinks(it) ? `<div class="tags">${tagLinks(it)}</div>` : ''}${rel.length ? `<div class="list list--compact">${rel.map((r) => story(r, 'compact')).join('')}</div>` : '<p class="note">Sin notas relacionadas en los últimos 14 días.</p>'}</section>
      <div class="sheet__actions">
        ${readingAccess(it).notice || readingAccess(it).open ? '' : `<a class="btn" href="${esc(it.u)}" target="_blank" rel="noopener">${ICON.out} Leer en ${esc(it.f)}</a>`}
        <button class="btn btn--ghost" data-ficha-act="idea">${ICON.idea} ${saved[it.id] ? 'En Mis ideas' : 'Guardar idea'}</button>
        <button class="btn btn--ghost" data-ficha-act="draft">${ICON.copy} Copiar borrador</button>
        <a class="btn btn--ghost" href="https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(it.u)}" target="_blank" rel="noopener">${ICON.share} Compartir en LinkedIn</a>
      </div>
    </div>`;
    el.hidden = false; document.body.classList.add('noscroll');
    setTimeout(() => $('.sheet__close', el)?.focus(), 20);
  }
  function closeFicha() { const el = $('#ficha'); if (!el.hidden) { el.hidden = true; el.innerHTML = ''; document.body.classList.remove('noscroll'); } }
  const postDraft = (it) => `${it.t}\n\nMi lectura: [tu mirada en una o dos líneas]\n\nFuente: ${it.f} (enlace en el primer comentario)\n${it.u}`;

  // ---------- vistas ----------
  function regionSwitch(current, route) {
    const opts = [['', 'Todo'], ['PE', 'Perú'], ['LATAM', 'Latam'], ['INT', 'Mundo']];
    return `<div class="seg" role="radiogroup" aria-label="Región">${opts.map(([k, v]) => `<button role="radio" aria-checked="${current === k}" data-seg="${route}" data-v="${k}">${v}</button>`).join('')}</div>`;
  }
  function edition() {
    const n = Math.max(1, Math.floor((new Date(todayYMD()) - new Date(LAUNCH)) / 864e5) + 1);
    const h = state.latest?.updated ? Number(new Date(state.latest.updated).toLocaleString('en-US', { hour: 'numeric', hour12: false, timeZone: TZ })) : 8;
    const slot = h < 10 ? 'de la mañana' : h < 14 ? 'del mediodía' : h < 19 ? 'de la tarde' : 'de la noche';
    return `Edición ${slot} · N.º ${n}`;
  }

  function pickExecutive(items, deadlines) {
    const recent = items.filter((item) => item.d && Date.now() - new Date(item.d) <= 72 * 36e5 && new Date(item.d) <= Date.now());
    const regulation = (item) => item.region === 'PE' && item.type === 'norma';
    const signals = [...recent].sort((a, b) => Number(regulation(b)) - Number(regulation(a)) || (b.score || 0) - (a.score || 0) || b.d.localeCompare(a.d)).slice(0, 3);
    const peruDeadlines = deadlines.filter((item) => item.jur === 'Perú' && item.fecha >= todayYMD());
    return { signals, deadline: peruDeadlines.sort((a, b) => a.fecha.localeCompare(b.fecha))[0] };
  }

  function viewExecutive(items, deadlines) {
    const { signals, deadline } = pickExecutive(items, deadlines);
    return `<section class="executive" aria-labelledby="executive-title">
      <header><h1 id="executive-title">Observatorio de IA 2.0</h1><p class="executive__subtitle">Executive Intelligence</p></header>
      <div class="executive__columns">
        <div><h2>Qué merece tu atención</h2>
        ${signals.length ? `<ul class="executive__signals">${signals.map((item) => `<li>
          <p class="note">${esc(item.f)} · ${esc(REGIONS[item.region] || 'Mundo')} · ${esc(ago(item.d))}</p>
          <a href="${esc(storyLink(item))}">${esc(item.t)}</a>
          <p>${esc(guide(item)[0] || 'Abre la ficha para revisar la fuente y su contexto.')}</p>
        </li>`).join('')}</ul>` : '<p>Sin señales recientes para esta selección.</p>'}</div>
        <div class="executive__deadline"><h2>Próximo plazo en Perú</h2>
        ${deadline ? `<p class="executive__date">${esc(fmtDay(deadline.fecha))}</p>
          <a href="#/regulacion?tab=fechas&amp;plazo=${encodeURIComponent(eventKey(deadline))}">${esc(deadline.titulo)}</a>
          ${deadline.revision ? `<p>${esc(deadline.revision)}</p>` : ''}` : '<p>Consulta el calendario regulatorio.</p>'}
        <p><a class="card__link" href="#/regulacion?tab=fechas">Ver fechas clave →</a></p></div>
      </div>
    </section>`;
  }

  function storyLink(it) {
    const base = it.axes?.includes('regulacion') ? 'regulacion' : 'noticias';
    return `#/${base}?${new URLSearchParams({ ficha: it.id, mes: dayKey(it.d).slice(0, 7) })}`;
  }

  function viewHoy() {
    const all = visible(state.latest.items);
    if (!all.length) return emptyState();
    const reg = prefs.hoyRegion || '';
    const items = reg ? all.filter((i) => i.region === reg) : all;
    const recent = items.filter((i) => i.d && (Date.now() - new Date(i.d)) < 3 * 864e5);
    const pool = recent.length >= 5 ? recent : items;
    const top = pool.slice(0, 5);
    const used = new Set(top.map((i) => i.id));
    const lead = top[0];
    const last24 = all.filter((i) => i.d && (Date.now() - new Date(i.d)) < 864e5).length;
    const nuevos = all.filter(isNew).length;
    const normas = all.filter((i) => i.axes?.includes('regulacion') && i.d && (Date.now() - new Date(i.d)) < 7 * 864e5).length;
    const mine = prefs.follow.length ? items.filter((i) => !used.has(i.id) && isMine(i)).slice(0, 4) : [];
    mine.forEach((i) => used.add(i.id));
    const sections = AXES_HOY.map((ax) => {
      const list = items.filter((i) => !used.has(i.id) && mainAxis(i) === ax).slice(0, 4);
      list.forEach((i) => used.add(i.id));
      if (!list.length) return '';
      return `<section class="axis-block" aria-labelledby="ax-${ax}">
        <header class="axis-block__head" style="--axis-color:var(--ax-${ax})"><h2 id="ax-${ax}">${AXIS_ICON[ax]}${AXES[ax]}</h2><a href="#/noticias?axis=${ax}${reg ? '&region=' + reg : ''}">Ver todo →</a></header>
        <div class="axis-block__list">${list.map((i) => story(i, 'compact')).join('')}</div>
      </section>`;
    }).join('');
    const fechas = (lazy.intel?.fechas || []).filter((f) => f.fecha >= todayYMD()).slice(0, 3);
    const sube = (lazy.trends?.temas_suben || []).filter((t) => t.actual > t.anterior).slice(0, 4);
    const muted = state.latest.items.length - all.length;
    return `${viewExecutive(items, lazy.intel?.fechas || [])}<div class="brief">
        <div class="brief__stats">
          <div><b>${last24}</b><span>notas en 24 horas</span></div>
          ${lastVisit ? `<div><b>${nuevos}</b><span>nuevas desde tu última visita</span></div>` : `<div><b>${new Set(all.map((i) => i.f)).size}</b><span>medios distintos</span></div>`}
          <div><b>${normas}</b><span>sobre regulación en 7 días</span></div>
        </div>
        <div class="brief__tools">
          ${'speechSynthesis' in window ? `<button class="btn btn--ghost btn--sm" id="listen" aria-pressed="false">${ICON.play}<span>Escuchar lo esencial</span></button>` : ''}
          ${regionSwitch(reg, 'hoy')}
        </div>
      </div>
      <div class="today">
        <section aria-labelledby="hoy-title">
          <p class="kicker" id="hoy-title">Lo esencial de hoy</p>
          <div class="lead">${lead ? story(lead, 'lead') : ''}</div>
          <div class="grid2">${top.slice(1).map((i) => story(i, 'normal')).join('')}</div>
          ${mine.length ? `<section class="axis-block axis-block--mine"><header class="axis-block__head"><h2>${ICON.bell}Tus temas</h2><a href="#/noticias?mine=1">Ver todo →</a></header><div class="axis-block__list">${mine.map((i) => story(i, 'compact')).join('')}</div></section>` : ''}
          ${sections}
          <p class="more"><a class="btn btn--ghost" href="#/noticias${reg ? '?region=' + reg : ''}">Ver todas las noticias</a></p>
          ${muted ? `<p class="count">${muted} notas ocultas por tus temas silenciados. <a href="#/temas">Ajustar</a></p>` : ''}
        </section>
        <aside class="rail" aria-label="Panorama">
          ${fechas.length ? `<div class="card">
            <h3>Fechas clave</h3>
            <p class="sub">Plazos regulatorios verificados, con su fuente.</p>
            <ul class="timeline">${fechas.map((f) => `<li><div class="date">${esc(fmtDay(f.fecha, { day: 'numeric', month: 'short', year: 'numeric' }))} · ${esc(f.jur)}</div><div class="ttl">${esc(f.titulo)}</div><div class="ago">en ${-daysFrom(f.fecha)} días</div></li>`).join('')}</ul>
            <a class="card__link" href="#/regulacion?tab=fechas">Ver todas y añadir a tu calendario →</a>
          </div>` : ''}
          ${sube.length ? `<div class="card">
            <h3>Lo que más sube</h3>
            <p class="sub">Temas con más notas que la semana anterior.</p>
            <ul class="movers">${sube.map((t) => `<li><a href="#/tema/${t.id}">${esc(t.nombre)}</a><span class="delta">+${t.actual - t.anterior}</span></li>`).join('')}</ul>
            <a class="card__link" href="#/tendencias">Ver tendencias →</a>
          </div>` : ''}
          <div class="card">
            <h3>Ley 31814 y su marco</h3>
            <p class="sub">Hitos verificados de la regulación peruana de IA.</p>
            <ul class="timeline">${(state.reg?.peru || []).slice().reverse().slice(0, 3).map(hitoMini).join('')}</ul>
            <a class="card__link" href="#/regulacion">Ver la línea completa →</a>
          </div>
          <div class="card card--quiet">
            <h3>Cómo leer este observatorio</h3>
            <ul class="howto">
              <li>Toca un <b>titular</b> para ver su ficha: qué pasó, qué revisar y contexto.</li>
              <li><b>Nuevo</b>: publicado después de tu última visita.</li>
              <li>La <b>bombilla</b> guarda la nota en Mis ideas para tus posts.</li>
              <li>En <a href="#/temas">Temas</a> eliges qué seguir y qué silenciar.</li>
            </ul>
          </div>
        </aside>
      </div>`;
  }

  function hitoMini(h) {
    const d = daysFrom(h.fecha);
    const when = h.fecha_aprox ? fmtDay(h.fecha, { month: 'short', year: 'numeric' }) : fmtDay(h.fecha, { day: 'numeric', month: 'short', year: 'numeric' });
    const rel = d < 0 ? `en ${-d} días` : (h.fecha_aprox ? '' : `hace ${d} días`);
    return `<li><div class="date">${esc(when)}</div><div class="ttl">${esc(h.titulo)}</div>${rel ? `<div class="ago">${esc(rel)}</div>` : ''}</li>`;
  }

  function parseQuery() {
    const q = location.hash.split('?')[1] || '';
    return Object.fromEntries(new URLSearchParams(q));
  }

  function groupedList(items, size) {
    if (!items.length) return '<div class="empty"><b>Nada con esos filtros</b>Prueba con otra combinación.</div>';
    let out = ''; let cur = null;
    for (const i of items) {
      const k = dayKey(i.d);
      if (k !== cur) { if (cur !== null) out += '</div>'; cur = k; out += `<h2 class="day">${esc(dayLabel(k))}</h2><div class="list list--${size}">`; }
      out += story(i, size);
    }
    return out + '</div>';
  }

  function viewToggle() {
    const v = prefs.view;
    return `<div class="seg seg--icons" role="radiogroup" aria-label="Vista">
      <button role="radio" aria-checked="${v === 'detalle'}" data-view="detalle" title="Vista detallada">${ICON.cards}<span>Detalle</span></button>
      <button role="radio" aria-checked="${v === 'compacta'}" data-view="compacta" title="Vista compacta">${ICON.list}<span>Compacta</span></button>
    </div>`;
  }

  function filteredNoticias() {
    const q = parseQuery();
    const f = state.filters;
    f.axis = q.axis || ''; f.region = q.region || ''; f.type = q.type || ''; f.mine = q.mine || '';
    const items = visible(state.latest.items).filter((i) =>
      (!f.axis || i.axes?.includes(f.axis)) && (!f.region || i.region === f.region) && (!f.type || i.type === f.type) && (!f.mine || isMine(i)));
    return q.sort === 'fecha' ? items.slice().sort((a, b) => (b.d || '').localeCompare(a.d || '')) : items;
  }
  function viewNoticias() {
    const q = parseQuery();
    const f = state.filters;
    const sorted = filteredNoticias();
    const byDate = q.sort === 'fecha';
    const size = prefs.view === 'compacta' ? 'compact' : 'normal';
    const chips = (key, dict) => `<button class="chip" data-f="${key}" data-v="" aria-pressed="${!f[key]}">Todos</button>` +
      Object.entries(dict).map(([k, v]) => `<button class="chip" data-f="${key}" data-v="${k}" aria-pressed="${f[key] === k}">${v}</button>`).join('');
    const active = [f.mine && 'Mis temas', f.axis && AXES[f.axis], f.region && REGIONS[f.region], f.type && TYPES[f.type]].filter(Boolean);
    return `<p class="kicker">Noticias</p>
      <h1 class="section-title">Todo lo relevante, en un solo lugar</h1>
      <p class="section-sub">Ordenado por relevancia para quien dirige. Cambia a "Más recientes" para leerlo por día.</p>
      <details class="filters" ${active.length ? 'open' : ''}>
        <summary>Filtros${active.length ? `: <b>${active.map(esc).join(' · ')}</b>` : ''}</summary>
        ${prefs.follow.length ? `<div class="filters__row"><span class="filters__label">Mis temas</span><button class="chip" data-f="mine" data-v="" aria-pressed="${!f.mine}">Todo</button><button class="chip" data-f="mine" data-v="1" aria-pressed="${!!f.mine}">Solo lo que sigo</button></div>` : ''}
        <div class="filters__row"><span class="filters__label">Eje</span>${chips('axis', AXES)}</div>
        <div class="filters__row"><span class="filters__label">Región</span>${chips('region', REGIONS)}</div>
        <div class="filters__row"><span class="filters__label">Tipo</span>${chips('type', TYPES)}</div>
      </details>
      <div class="toolbar">
        <p class="count">${sorted.length} notas</p>
        <button class="btn btn--ghost btn--sm" id="csvNews" title="Descargar esta lista para Excel">${ICON.down}<span>Excel (CSV)</span></button>
        <select id="sortSel" aria-label="Ordenar"><option value="">Por relevancia</option><option value="fecha" ${byDate ? 'selected' : ''}>Más recientes</option></select>
        ${viewToggle()}
      </div>
      ${byDate ? groupedList(sorted, size) : `<div class="list list--${size}">${sorted.length ? sorted.map((i) => story(i, size)).join('') : '<div class="empty"><b>Nada con esos filtros</b>Prueba con otra combinación.</div>'}</div>`}
      <p class="more">¿Buscas algo de hace más de 14 días? <a href="#/archivo">Abre el archivo →</a></p>`;
  }

  function eventKey(f) {
    return f.id || [f.fecha, f.jur, f.titulo, f.url].join('|');
  }

  function eventStatus(f) {
    return f.fecha < todayYMD() ? 'Plazo vencido' : f.fecha === todayYMD() ? 'Vence hoy' : 'Próximo plazo';
  }

  function regulatoryDetails(item) {
    return `${item.afecta ? `<p><strong>A quién afecta</strong> ${esc(item.afecta)}</p>` : ''}
      ${item.revision ? `<p><strong>Qué revisar</strong> ${esc(item.revision)}</p>` : ''}`;
  }

  async function viewRegulacion() {
    const intel = await need('intel', 'data/inteligencia.json', { fechas: [], paises: [] });
    const requestedTab = parseQuery().tab;
    const tab = ['mundo', 'fechas'].includes(requestedTab) ? requestedTab : 'peru';
    const tabs = [['peru', 'Perú'], ['mundo', 'Comparativo por país'], ['fechas', 'Fechas clave']];
    const head = `<h1 class="section-title">El marco de la IA en el Perú y el mundo</h1>
      <p class="section-sub">Hitos, estado por país y plazos, cada dato con su fuente. Revisado al ${esc(fmtDay(intel.revisado || state.reg?.revisado || todayYMD()))}.</p>
      <nav class="seg seg--tabs" aria-label="Vistas de regulación">${tabs.map(([k, v]) => `<a href="#/regulacion?tab=${k}" aria-current="${tab === k ? 'page' : 'false'}">${v}</a>`).join('')}</nav>`;
    if (tab === 'mundo') {
      return head + `<div class="tracker">${intel.paises.map((p) => `<article class="card country">
          <header><h3>${esc(p.pais)}</h3><span class="status status--${p.nivel}">${esc(p.estado)}</span></header>
          <div class="meter" role="img" aria-label="Madurez regulatoria ${p.nivel} de 5">${[1, 2, 3, 4, 5].map((n) => `<i class="${n <= p.nivel ? 'on' : ''}"></i>`).join('')}</div>
          <p><b>Marco:</b> ${esc(p.marco)}</p><p>${esc(p.situacion)}</p>
          <p class="next"><b>Próximo hito:</b> ${esc(p.proximo)}</p>
          <a class="card__link" href="${esc(p.url)}" target="_blank" rel="noopener">Fuente: ${esc(p.fuente)} →</a>
        </article>`).join('')}</div>
        <p class="count">La barra resume, de 1 a 5, cuánto avanzó cada marco: 1 proyectos sin aprobar, 5 ley vigente y aplicándose. Es una lectura del observatorio, no un índice oficial.</p>`;
    }
    if (tab === 'fechas') {
      const fut = intel.fechas.filter((f) => f.fecha >= todayYMD());
      const past = intel.fechas.filter((f) => f.fecha < todayYMD());
      const row = (f, done) => `<li id="plazo-${esc(eventKey(f))}" tabindex="-1" class="${done ? 'done' : ''}">
        <div class="date">${esc(fmtDay(f.fecha))} · ${esc(f.jur)} · ${eventStatus(f)}</div>
        <div class="ttl">${esc(f.titulo)}</div><p>${esc(f.detalle)}</p>${regulatoryDetails(f)}
        <span class="row-actions"><a href="${esc(f.url)}" target="_blank" rel="noopener">Fuente: ${esc(f.fuente)} →</a>${done ? '' : `<button class="linkbtn" data-ics="${esc(eventKey(f))}">${ICON.cal} Añadir a mi calendario</button>`}</span>
      </li>`;
      return head + `${fut.length ? `<div class="toolbar"><button class="btn" data-ics="all">${ICON.cal} Añadir todas a mi calendario</button></div>` : ''}
        <ul class="timeline timeline--big">${fut.map((f) => row(f, false)).join('')}${past.map((f) => row(f, true)).join('')}</ul>
        <p class="count">El archivo de calendario (.ics) funciona con Outlook, Google Calendar y Apple Calendar.</p>`;
    }
    const hitos = state.reg?.peru || [];
    const regItems = visible(state.latest.items).filter((i) => i.axes?.includes('regulacion')).slice(0, 25);
    return head + `<div class="reg">
        <section aria-label="Hitos del Perú">
          <ul class="timeline timeline--big">${hitos.map((h) => {
            const when = h.fecha_aprox ? fmtDay(h.fecha, { month: 'long', year: 'numeric' }) : fmtDay(h.fecha);
            return `<li><div class="date">${esc(when)} · ${esc(h.estado || h.tipo)}</div><div class="ttl">${esc(h.titulo)}</div><p>${esc(h.detalle)}</p>${regulatoryDetails(h)}<a href="${esc(h.url)}" target="_blank" rel="noopener">Fuente: ${esc(h.fuente)} →</a></li>`;
          }).join('')}</ul>
        </section>
        <section aria-label="Últimas noticias regulatorias">
          <h2 class="block-title">Lo último en regulación</h2>
          <div class="list list--compact">${regItems.map((i) => story(i, 'compact')).join('') || '<div class="empty">Sin novedades regulatorias en los últimos 14 días.</div>'}</div>
        </section>
      </div>`;
  }

  function icsFor(list) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
    const ev = list.map((f) => {
      const d = f.fecha.replace(/-/g, '');
      const next = new Date(f.fecha + 'T12:00:00Z'); next.setUTCDate(next.getUTCDate() + 1);
      const icsText = (s) => s.replace(/[\\,;]/g, (m) => '\\' + m).replace(/\r?\n/g, '\\n');
      return ['BEGIN:VEVENT', `UID:${encodeURIComponent(eventKey(f))}@observatorio-ia`, `DTSTAMP:${stamp}`,
        `DTSTART;VALUE=DATE:${d}`, `DTEND;VALUE=DATE:${next.toISOString().slice(0, 10).replace(/-/g, '')}`,
        `SUMMARY:${icsText(f.jur + ': ' + f.titulo)}`, `DESCRIPTION:${icsText(f.detalle + ' Fuente: ' + f.fuente + ' ' + f.url)}`,
        'BEGIN:VALARM', 'TRIGGER:-P14D', 'ACTION:DISPLAY', `DESCRIPTION:${icsText(f.titulo)}`, 'END:VALARM', 'END:VEVENT'].join('\r\n');
    });
    const calendar = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Observatorio de IA//Roberth Matos Escobar//ES', 'CALSCALE:GREGORIAN', ...ev, 'END:VCALENDAR', ''].join('\r\n');
    const utf8 = new TextEncoder();
    return calendar.split('\r\n').map((line) => {
      let folded = ''; let length = 0;
      for (const character of line) {
        const size = utf8.encode(character).length;
        if (length + size > 75) { folded += '\r\n '; length = 1; }
        folded += character;
        length += size;
      }
      return folded;
    }).join('\r\n');
  }

  // ---------- tendencias ----------
  function spark(vals, w = 90, h = 26) {
    const max = Math.max(1, ...vals); const step = w / Math.max(1, vals.length - 1);
    const pts = vals.map((v, i) => `${(i * step).toFixed(1)},${(h - 2 - (v / max) * (h - 4)).toFixed(1)}`).join(' ');
    return `<svg class="spark" viewBox="0 0 ${w} ${h}" aria-hidden="true"><polyline points="${pts}"/></svg>`;
  }
  async function viewTendencias() {
    const [tr, intel] = await Promise.all([need('trends', 'data/trends.json', null), need('intel', 'data/inteligencia.json', { indicadores: [] })]);
    if (!tr) return emptyState();
    const firstIdx = tr.semanas.findIndex((w, i) => tr.total[i] > 0);
    const weeks = tr.semanas.slice(Math.max(0, firstIdx));
    const off = tr.semanas.length - weeks.length;
    const reliable = new Date(tr.desde + 'T12:00:00-05:00'); reliable.setDate(reliable.getDate() + 21);
    const young = Date.now() < reliable.getTime();
    const wlabel = (w) => fmtDay(w, { day: 'numeric', month: 'short' });
    const axesRows = Object.keys(AXES).map((a) => {
      const s = tr.ejes[a]; const cur = s[s.length - 1]; const prev = s[s.length - 2];
      return { a, cur, prev };
    });
    const maxA = Math.max(1, ...axesRows.flatMap((r) => [r.cur, r.prev]));
    const maxT = Math.max(1, ...tr.total);
    const ents = Object.entries(tr.conteo_entidades).filter(([, n]) => n > 0).sort((a, b) => b[1] - a[1]).slice(0, 10);
    const defs = await need('temas', 'config/temas.json', { temas: [], entidades: [] });
    const eName = (id) => defs.entidades.find((e) => e.id === id)?.nombre || id;
    const maxE = Math.max(1, ...ents.map((e) => e[1]));
    return `<p class="kicker">Tendencias</p>
      <h1 class="section-title">Hacia dónde se mueve la conversación</h1>
      <p class="section-sub">Cuántas notas publica cada semana el conjunto de fuentes del observatorio, por eje, tema y protagonista.</p>
      ${young ? `<p class="notice">El observatorio reúne datos desde el ${esc(fmtDay(tr.desde))}. Las comparaciones semanales serán plenamente comparables desde el ${esc(fmtDate(reliable.toISOString(), { day: 'numeric', month: 'long' }))}; antes de esa fecha, parte del aumento refleja la incorporación de fuentes.</p>` : ''}
      <div class="trend-grid">
        <section class="card">
          <h3>Notas por semana</h3><p class="sub">Semanas de lunes a domingo, hora de Lima.</p>
          <div class="cols">${weeks.map((w, i) => { const v = tr.total[i + off]; return `<div class="col"><span class="col__n">${v}</span><span class="col__bar" style="height:${Math.round(v / maxT * 100)}%"></span><span class="col__l">${esc(wlabel(w))}</span></div>`; }).join('')}</div>
        </section>
        <section class="card">
          <h3>Esta semana frente a la anterior</h3><p class="sub">Por eje temático. Barra clara: semana anterior.</p>
          <div class="pairs">${axesRows.map((r) => `<div class="pair" style="--axis-color:var(--ax-${r.a})"><span class="pair__l">${AXIS_ICON[r.a]}${esc(AXES[r.a])}</span><span class="pair__bars"><i class="prev" style="width:${r.prev / maxA * 100}%"></i><i class="cur" style="width:${r.cur / maxA * 100}%"></i></span><span class="pair__n">${r.cur} <small>(${r.prev})</small></span></div>`).join('')}</div>
        </section>
        <section class="card">
          <h3>Temas que suben</h3><p class="sub">Notas esta semana, cambio frente a la anterior y evolución.</p>
          <ul class="movers movers--big">${tr.temas_suben.map((t) => `<li><a href="#/tema/${t.id}">${esc(t.nombre)}</a>${spark(t.serie.slice(off))}<span class="delta ${t.actual < t.anterior ? 'down' : ''}">${t.actual - t.anterior >= 0 ? '+' : ''}${t.actual - t.anterior}</span><span class="pair__n">${t.actual}</span></li>`).join('')}</ul>
        </section>
        <section class="card">
          <h3>Quiénes protagonizan</h3><p class="sub">Empresas, gobiernos y organismos más mencionados en todo el archivo.</p>
          <div class="bars">${ents.map(([id, n]) => `<a class="bar__row" href="#/tema/${id}"><span>${esc(eName(id))}</span><span class="bar__n">${n}</span><span class="bar__track"><span class="bar__fill" style="width:${Math.round(n / maxE * 100)}%"></span></span></a>`).join('')}</div>
        </section>
        <section class="card card--wide">
          <h3>Punto ciego: lo que el mundo discute y el Perú casi no</h3><p class="sub">Últimos 30 días. Notas internacionales frente a notas sobre el Perú en cada tema. Una brecha grande es una oportunidad para tu contenido o una alerta para tu gestión.</p>
          <div class="blind">${tr.punto_ciego.map((b) => { const m = Math.max(b.mundo, 1); return `<a class="blind__row" href="#/tema/${b.id}"><span class="blind__l">${esc(b.nombre)}</span><span class="blind__bars"><i class="w" style="width:100%"></i><i class="p" style="width:${Math.round(b.peru / m * 100)}%"></i></span><span class="blind__n">${b.mundo} mundo · ${b.peru} Perú</span></a>`; }).join('')}</div>
        </section>
        <section class="card card--wide">
          <h3>Indicadores oficiales</h3><p class="sub">Mediciones publicadas por organismos y centros de estudio, con su fuente.</p>
          <div class="kpis">${(intel.indicadores || []).map((k) => `<div class="kpi"><b>${esc(k.valor)}</b><span class="kpi__u">${esc(k.unidad)}</span><span class="kpi__n">${esc(k.nombre)}</span><span class="kpi__d">${esc(k.detalle)}</span><a href="${esc(k.url)}" target="_blank" rel="noopener">${esc(k.fuente)} →</a></div>`).join('')}</div>
        </section>
      </div>`;
  }

  // ---------- temas y entidades ----------
  async function viewTemas() {
    const [defs, tr] = await Promise.all([need('temas', 'config/temas.json', { temas: [], entidades: [] }), need('trends', 'data/trends.json', { conteo_temas: {}, conteo_entidades: {} })]);
    const card = (x, n) => {
      const f = prefs.follow.includes(x.id); const m = prefs.mute.includes(x.id);
      return `<div class="topic${f ? ' is-follow' : ''}${m ? ' is-mute' : ''}"><a href="#/tema/${x.id}"><b>${esc(x.nombre)}</b><span>${n || 0} notas</span></a>
        <span class="topic__acts"><button class="chip chip--sm" data-follow="${x.id}" aria-pressed="${f}">${f ? 'Siguiendo' : 'Seguir'}</button><button class="chip chip--sm chip--quiet" data-mute="${x.id}" aria-pressed="${m}" title="Ocultar estas notas">${m ? 'Silenciado' : 'Silenciar'}</button></span></div>`;
    };
    return `<p class="kicker">Temas</p>
      <h1 class="section-title">Sigue lo que te importa, silencia lo que no</h1>
      <p class="section-sub">Lo que sigas aparece primero en Hoy y como filtro en Noticias. Lo que silencies se oculta. Se guarda solo en este navegador.</p>
      <h2 class="block-title">Temas</h2>
      <div class="topics">${defs.temas.map((t) => card(t, tr.conteo_temas?.[t.id])).join('')}</div>
      <h2 class="block-title">Empresas, gobiernos y organismos</h2>
      <div class="topics">${defs.entidades.map((e) => card(e, tr.conteo_entidades?.[e.id])).join('')}</div>
      <h2 class="block-title">Palabras silenciadas</h2>
      <p class="count">Oculta notas que contengan estas palabras, separadas por coma. Ejemplo: fútbol, criptomonedas.</p>
      <div class="toolbar"><input class="input" id="muteWords" value="${esc(prefs.muteWords.join(', '))}" placeholder="palabra, otra palabra" aria-label="Palabras silenciadas"><button class="btn" id="saveMute">Guardar</button></div>`;
  }
  async function viewTema(id) {
    const defs = await need('temas', 'config/temas.json', { temas: [], entidades: [] });
    const x = defs.temas.find((t) => t.id === id) || defs.entidades.find((t) => t.id === id);
    if (!x) return '<div class="empty"><b>Tema no encontrado</b><a href="#/temas">Ver todos los temas</a></div>';
    const isEnt = !!defs.entidades.find((t) => t.id === id);
    const items = (await allItems()).filter((i) => (i.temas || []).includes(id) || (i.ent || []).includes(id));
    const f = prefs.follow.includes(id);
    const regs = { PE: 0, LATAM: 0, INT: 0 }; items.forEach((i) => { regs[i.region] = (regs[i.region] || 0) + 1; });
    return `<p class="kicker"><a href="#/temas">Temas</a> · ${isEnt ? 'Protagonista' : 'Tema'}</p>
      <h1 class="section-title">${esc(x.nombre)}</h1>
      <p class="section-sub">${items.length} notas en el archivo · ${regs.PE} sobre Perú · ${regs.LATAM} sobre Latinoamérica · ${regs.INT} del mundo.</p>
      <div class="toolbar"><button class="btn${f ? '' : ' btn--ghost'}" data-follow="${id}" aria-pressed="${f}">${ICON.bell}${f ? 'Siguiendo' : 'Seguir este tema'}</button>
      <button class="btn btn--ghost" id="csvTema" data-tema="${id}">${ICON.down}<span>Excel (CSV)</span></button></div>
      ${groupedList(items.slice(0, 150), 'compact')}`;
  }

  // ---------- tu área ----------
  async function viewArea(id) {
    const areas = await need('areas', 'data/areas.json', {});
    id = AREAS[id] ? id : 'legal';
    const a = areas[id]; const name = AREAS[id];
    const items = visible(state.latest.items).filter((i) => (i.areas || []).includes(name));
    const studies = (await allItems()).filter((i) => i.type === 'estudio' && (i.areas || []).includes(name)).slice(0, 6);
    return `<p class="kicker">IA para tu área</p>
      <div class="seg seg--tabs" role="tablist">${Object.entries(AREAS).map(([k, v]) => `<a role="tab" href="#/area/${k}" aria-selected="${k === id}">${AREA_ICON[k]}${v}</a>`).join('')}</div>
      <h1 class="section-title">${esc(name)}</h1>
      <p class="section-sub">${esc(a?.intro || '')}</p>
      <div class="area-grid">
        <section class="card"><h3>Qué vigilar</h3><ul class="checks">${(a?.vigilar || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ul></section>
        <section class="card"><h3>Preguntas para tu comité</h3><ol class="qs">${(a?.preguntas || []).map((x) => `<li>${esc(x)}</li>`).join('')}</ol></section>
      </div>
      <p class="count">Guía del observatorio para orientar la lectura. No sustituye la asesoría profesional.</p>
      <h2 class="block-title">Lo último para ${esc(name)} <span class="count">${items.length} notas en 14 días</span></h2>
      <div class="list list--normal">${items.slice(0, 12).map((i) => story(i, 'normal')).join('') || '<div class="empty">Sin notas en los últimos 14 días.</div>'}</div>
      ${studies.length ? `<h2 class="block-title">Estudios y cifras</h2><div class="list list--compact">${studies.map((i) => story(i, 'compact')).join('')}</div><p class="more"><a href="#/estudios?area=${id}">Ver todos los estudios →</a></p>` : ''}`;
  }
  async function viewEstudios() {
    const q = parseQuery(); const area = AREAS[q.area] || '';
    const items = (await allItems()).filter((i) => i.type === 'estudio' && (!area || (i.areas || []).includes(area)));
    return `<p class="kicker">Biblioteca</p>
      <h1 class="section-title">Estudios, encuestas e índices sobre IA</h1>
      <p class="section-sub">Toda nota que presenta una cifra, un informe o un ranking queda aquí, con su fuente. Útil para tus posts de los jueves.</p>
      <div class="filters__row"><a class="chip" href="#/estudios" aria-pressed="${!area}">Todas las áreas</a>${Object.entries(AREAS).map(([k, v]) => `<a class="chip" href="#/estudios?area=${k}" aria-pressed="${area === v}">${v}</a>`).join('')}</div>
      <p class="count">${items.length} estudios</p>
      ${groupedList(items.slice(0, 200), 'compact')}`;
  }
  async function viewGlosario() {
    const g = await need('glos', 'data/glosario.json', []);
    return `<p class="kicker">Glosario ejecutivo</p>
      <h1 class="section-title">La IA explicada para quien decide</h1>
      <p class="section-sub">${g.length} términos, en lenguaje de directorio y con su implicancia práctica.</p>
      <div class="toolbar"><input class="input" id="glosQ" type="search" placeholder="Buscar un término" aria-label="Buscar en el glosario"></div>
      <dl class="glossary">${g.map((x) => `<div data-g="${esc(fold(x.termino + ' ' + x.definicion))}"><dt>${esc(x.termino)}</dt><dd>${esc(x.definicion)}</dd></div>`).join('')}</dl>`;
  }

  // ---------- la semana y modo presentación ----------
  function viewSemana() {
    const w = state.week;
    if (!w || !w.items.length) return emptyState();
    return `<p class="kicker">La semana en IA</p>
      <h1 class="section-title">Las tres noticias que un directivo debe conocer</h1>
      <p class="section-sub">Del ${esc(fmtDay(w.from, { day: 'numeric', month: 'long' }))} al ${esc(fmtDay(w.to, { day: 'numeric', month: 'long' }))}. Base para tu post de los viernes: agrega tu mirada en una línea por noticia.</p>
      <div class="toolbar"><button class="btn" id="copyWeek">${ICON.copy} Copiar borrador para LinkedIn</button><button class="btn btn--ghost" id="presentBtn">${ICON.present} Presentar en reunión</button></div>
      <div class="week">${w.items.map((i) => story(i, 'normal')).join('')}</div>`;
  }
  function weekDraft() {
    const w = state.week;
    const lines = ['La semana en IA, lo que un directivo debería saber:', ''];
    w.items.forEach((i, n) => { lines.push(`${n + 1}. ${i.t} (${i.f})`); lines.push('   Mi lectura: [escribe aquí tu mirada en una línea]'); lines.push(''); });
    lines.push('¿Cuál de las tres crees que impacta más en tu organización?');
    lines.push(''); lines.push('Enlaces para el primer comentario:');
    w.items.forEach((i, n) => lines.push(`${n + 1}. ${i.u}`));
    return lines.join('\n');
  }
  let slideIdx = 0; let slides = [];
  function openPresent(items, title, sub) {
    slides = [
      `<div class="slide slide--cover"><span class="brand__mark">RM</span><p class="kicker">${esc(title)}</p><h2>${esc(sub)}</h2><p>Roberth Matos Escobar · Observatorio de IA</p></div>`,
      ...items.map((i, n) => { const a = mainAxis(i); return `<div class="slide"><p class="axis" style="--axis-color:var(--ax-${a})">${AXIS_ICON[a]}${esc(AXES[a])}</p><span class="slide__n">${n + 1}/${items.length}</span><h2>${esc(i.t)}</h2>${i.s ? `<p class="slide__s">${esc(i.s)}</p>` : ''}<p class="slide__f">${esc(i.f)} · ${esc(fmtDate(i.d, { day: 'numeric', month: 'long' }))}</p></div>`; }),
      `<div class="slide slide--cover"><p class="kicker">Para conversar</p><h2>¿Cuál de estas noticias impacta más en nuestra organización y qué haremos al respecto?</h2><p>${esc(SITE.replace('https://', ''))}</p></div>`
    ];
    slideIdx = 0; renderSlide();
    const el = $('#present'); el.hidden = false; document.body.classList.add('noscroll');
    try { el.requestFullscreen?.(); } catch (e) { /* opcional */ }
  }
  function renderSlide() {
    const el = $('#presentStage');
    $('#presentStage').innerHTML = slides[slideIdx];
    $('#presentCount').textContent = `${slideIdx + 1} / ${slides.length}`;
    el.focus();
  }
  function closePresent() {
    const el = $('#present'); if (el.hidden) return;
    el.hidden = true; document.body.classList.remove('noscroll');
    if (document.fullscreenElement) document.exitFullscreen?.();
  }

  // ---------- informe mensual para directorio ----------
  async function viewInforme() {
    const q = parseQuery();
    const month = q.m || state.months[0] || todayYMD().slice(0, 7);
    const arch = await loadMonth(month);
    const map = new Map(); (arch.items || []).forEach((i) => map.set(i.id, i));
    (state.latest?.items || []).filter((i) => (i.d || '').slice(0, 7) === month).forEach((i) => map.set(i.id, i));
    const items = [...map.values()];
    const [intel, defs] = await Promise.all([need('intel', 'data/inteligencia.json', { fechas: [], indicadores: [] }), need('temas', 'config/temas.json', { temas: [], entidades: [] })]);
    const monthName = (m) => cap(new Date(m + '-15T12:00:00-05:00').toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }));
    const count = (fn) => items.filter(fn).length;
    const axes = Object.keys(AXES).map((a) => [a, count((i) => mainAxis(i) === a)]);
    const maxA = Math.max(1, ...axes.map((x) => x[1]));
    const top = items.slice().sort((a, b) => (b.score || 0) - (a.score || 0));
    const seen = new Set(); const topD = [];
    for (const i of top) { const a = mainAxis(i); if ((seen.has(a) && topD.length < 5) || topD.length >= 8) continue; seen.add(a); topD.push(i); }
    for (const i of top) { if (topD.length >= 8) break; if (!topD.includes(i)) topD.push(i); }
    const temas = defs.temas.map((t) => [t.nombre, count((i) => (i.temas || []).includes(t.id))]).filter((x) => x[1]).sort((a, b) => b[1] - a[1]).slice(0, 6);
    const normasPE = items.filter((i) => i.type === 'norma' && i.region === 'PE');
    const fechas = intel.fechas.filter((f) => f.fecha >= todayYMD()).slice(0, 4);
    return `<div class="noprint">
        <p class="kicker">Informe mensual</p>
        <div class="toolbar">
          <select id="infMonth" aria-label="Mes">${(state.months.length ? state.months : [month]).map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select>
          <button class="btn" id="printBtn">${ICON.print} Imprimir o guardar PDF</button>
          <button class="btn btn--ghost" id="csvMonth" data-m="${month}">${ICON.down}<span>Datos del mes (CSV)</span></button>
        </div>
        <p class="count">Formato listo para enviar al directorio o al comité de gestión. Al imprimir, elige "Guardar como PDF".</p>
      </div>
      <article class="report">
        <header class="report__head"><span class="brand__mark">RM</span><div><p class="kicker">Informe para directorio · Inteligencia artificial</p><h1>${esc(monthName(month))}</h1><p>Preparado por Roberth Matos Escobar · Observatorio de IA · Emitido el ${esc(fmtDay(todayYMD()))}</p></div></header>
        <section class="report__kpis">
          <div><b>${items.length}</b><span>notas analizadas</span></div>
          <div><b>${new Set(items.map((i) => i.f)).size}</b><span>medios y fuentes</span></div>
          <div><b>${count((i) => i.region === 'PE')}</b><span>sobre el Perú</span></div>
          <div><b>${normasPE.length}</b><span>normas peruanas</span></div>
          <div><b>${count((i) => i.type === 'estudio')}</b><span>estudios y cifras</span></div>
        </section>
        <section><h2>1. Lo más relevante del mes</h2><ol class="report__list">${topD.map((i) => `<li><b>${esc(i.t)}</b><span>${esc(AXES[mainAxis(i)])} · ${esc(i.f)} · ${esc(fmtDate(i.d, { day: 'numeric', month: 'short' }))}</span>${i.s ? `<p>${esc(i.s)}</p>` : ''}</li>`).join('')}</ol></section>
        <section class="report__two">
          <div><h2>2. Dónde estuvo la conversación</h2><div class="bars">${axes.map(([a, n]) => `<div class="bar__row" style="--axis-color:var(--ax-${a})"><span>${esc(AXES[a])}</span><span class="bar__n">${n}</span><span class="bar__track"><span class="bar__fill" style="width:${Math.round(n / maxA * 100)}%"></span></span></div>`).join('')}</div></div>
          <div><h2>3. Temas más presentes</h2><ul class="report__tags">${temas.map(([t, n]) => `<li>${esc(t)} <b>${n}</b></li>`).join('')}</ul></div>
        </section>
        <section><h2>4. Normas peruanas del mes</h2>${normasPE.length ? `<ul class="report__list report__list--plain">${normasPE.slice(0, 8).map((i) => `<li><b>${esc(i.t)}</b><span>${esc(i.f)} · ${esc(fmtDate(i.d, { day: 'numeric', month: 'short' }))}</span></li>`).join('')}</ul>` : '<p>No se registraron normas peruanas sobre IA en el período.</p>'}</section>
        <section class="report__two">
          <div><h2>5. Próximas fechas clave</h2><ul class="report__list report__list--plain">${fechas.map((f) => `<li><b>${esc(fmtDay(f.fecha))} · ${esc(f.jur)}</b><span>${esc(f.titulo)}</span></li>`).join('')}</ul></div>
          <div><h2>6. Indicadores</h2><ul class="report__list report__list--plain">${(intel.indicadores || []).map((k) => `<li><b>${esc(k.valor)} ${esc(k.unidad)}</b><span>${esc(k.nombre)}. ${esc(k.detalle)} Fuente: ${esc(k.fuente)}.</span></li>`).join('')}</ul></div>
        </section>
        <section><h2>7. Preguntas para el directorio</h2><ol class="qs"><li>¿Qué sistemas de IA usa hoy la organización y quién responde por cada uno?</li><li>¿En qué tramo del Reglamento de la Ley 31814 está nuestro sector y qué falta para cumplir?</li><li>¿Qué iniciativa de IA debería pasar de piloto a escala este trimestre, y con qué indicador de retorno?</li></ol></section>
        <footer class="report__foot">Fuentes: ${new Set(items.map((i) => i.f)).size} medios, organismos y entidades oficiales reunidos automáticamente. Cada nota conserva el enlace a su fuente en el observatorio: ${esc(SITE)}</footer>
      </article>`;
  }

  async function viewArchivo() {
    const q = parseQuery();
    const month = q.m || state.months[0];
    const arch = month ? await loadMonth(month) : { items: [] };
    const items = visible(arch.items || []);
    const term = fold(q.q || '');
    const filtered = term ? items.filter((i) => fold(i.t + ' ' + (i.s || '') + ' ' + i.f).includes(term)) : items;
    const monthName = (m) => cap(new Date(m + '-15T12:00:00-05:00').toLocaleDateString('es-PE', { month: 'long', year: 'numeric' }));
    const shown = filtered.slice(0, 200);
    return `<p class="kicker">Archivo</p>
      <h1 class="section-title">Todo lo publicado, mes a mes</h1>
      <p class="section-sub">Nada se borra: cada nota queda guardada con su fuente y su fecha.</p>
      <div class="toolbar">
        <select id="monthSel" aria-label="Mes">${state.months.map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select>
        <input class="input" id="archQ" type="search" placeholder="Buscar en este mes" value="${esc(q.q || '')}" aria-label="Buscar en el archivo">
      </div>
      <p class="count">${filtered.length} notas${filtered.length > 200 ? ' · se muestran las 200 más recientes; usa el buscador para encontrar el resto' : ''}</p>
      ${shown.length ? groupedList(shown, 'compact') : '<div class="empty"><b>Sin resultados</b></div>'}`;
  }

  function viewIdeas() {
    const list = Object.values(saved).sort((a, b) => (b._savedAt || 0) - (a._savedAt || 0));
    return `<p class="kicker">Mis ideas</p>
      <h1 class="section-title">Tu banco de temas para LinkedIn</h1>
      <p class="section-sub">Lo que marcaste con la bombilla. Se guarda en este navegador. Cópialo cuando prepares tus posts de martes, jueves o viernes.</p>
      <div class="toolbar">
        <button class="btn" id="copyIdeas" ${list.length ? '' : 'disabled'}>${ICON.copy} Copiar la lista</button>
        <button class="btn btn--ghost" id="clearIdeas" ${list.length ? '' : 'disabled'}>Vaciar</button>
      </div>
      <div class="list list--normal">${list.length ? list.map((i) => story(i, 'normal')).join('') : '<div class="empty"><b>Aún no hay ideas guardadas</b>Toca la bombilla en cualquier noticia para guardarla aquí.</div>'}</div>`;
  }

  async function viewMetodo() {
    const [srcCfg, alert] = await Promise.all([need('sources', 'config/sources.json', { sources: [] }), need('alertas', 'config/alertas.json', {})]);
    const st = state.status || { sources: [] };
    const okMap = Object.fromEntries((st.sources || []).map((s) => [s.id, s]));
    const q = st.calidad || {};
    const exclusions = st.exclusiones;
    const trustOf = (s) => s.trust || 'Según el medio';
    return `<p class="kicker">Cómo funciona</p>
      <h1 class="section-title">Método, fuentes y calidad</h1>
      <p class="section-sub">Transparencia total sobre de dónde sale cada nota y cómo se ordena.</p>
      <div class="area-grid">
        <section class="card"><h3>El método</h3><ul class="checks">
          <li>Seis ediciones al día (6, 9, 12, 15, 18 y 21 h de Lima) reúnen notas de ${(srcCfg.sources || []).length} fuentes: canales oficiales, organismos, prensa de negocios y análisis.</li>
          <li>Solo entran notas cuyo titular o extracto trata de inteligencia artificial. Se descartan avisos, convocatorias y temas ajenos.</li>
          <li>Cada nota se clasifica por eje, región, tipo (norma, estudio, caso, noticia) y área de gestión afectada.</li>
          <li>La relevancia combina tipo de fuente, tipo de nota, cercanía al Perú, áreas afectadas y antigüedad. Las notas repetidas en varios medios se agrupan.</li>
          <li>Las notas de alta relevancia, Perú o regulación tienen 14 días de vigencia. Las de menor relevancia que solo llegan por Google News duran siete días. Las que tienen enlace directo conservan la ventana general de 14 días.</li>
          <li>Si el medio no ofrece un extracto disponible, la ficha muestra «Sin resumen del medio».</li>
          <li>Los enlaces del agregador se sustituyen si un índice público del mismo medio confirma el titular y la fecha. En los medios con índices adicionales hacemos hasta tres reintentos en las ediciones siguientes.</li>
          <li>Los plazos, el comparativo por país y los indicadores se verifican a mano, cada uno con su fuente.</li>
        </ul></section>
        <section class="card"><h3>Calidad de la última edición</h3>
          <div class="kpis kpis--small">
            <div class="kpi"><b>${st.sources_ok ?? '—'}/${st.sources_total ?? '—'}</b><span class="kpi__n">fuentes respondiendo</span></div>
            <div class="kpi"><b>${q.con_extracto_pct ?? '—'}%</b><span class="kpi__n">notas con extracto</span></div>
            <div class="kpi"><b>${q.enlace_directo_pct ?? '—'}%</b><span class="kpi__n">con enlace directo al medio</span></div>
            <div class="kpi"><b>${q.con_tipo_pct ?? '—'}%</b><span class="kpi__n">normas, estudios o casos</span></div>
          </div>
          ${exclusions ? `<h4>Admisión y agrupación</h4><ul class="checks">
          <li>Excluidas por falta de resumen o por el porcentaje de enlaces: ${exclusions.por_calidad_de_ficha}.</li>
          ${exclusions.vigencia_7_dias_agregador != null ? `<li>Vencidas a los siete días por baja relevancia y cobertura solo de Google News: ${exclusions.vigencia_7_dias_agregador}, ${exclusions.vigencia_7_dias_peru} del Perú.</li>` : ''}
          <li>Fuera de vigencia: ${exclusions.fuera_de_ventana}. Sin relevancia: ${exclusions.sin_relevancia}. Sin titular o URL: ${exclusions.sin_titular_o_enlace}.</li>
          <li>De fuentes retiradas: ${exclusions.fuente_retirada}. Agrupadas como cobertura de otra nota: ${exclusions.agrupadas_como_cobertura}.</li>
          <li>En índices web, ${exclusions.no_consultadas_por_limite_de_indice} enlaces quedaron fuera de la muestra de ocho por canal y ${exclusions.indice_sin_metadatos_publicables} páginas consultadas no aportaron metadatos publicables.</li>
          <li>Enlaces recuperados en esta actualización: ${q.enlaces_recuperados_en_corrida ?? 0}.</li>
          </ul>` : ''}
          <p class="note">Las fichas indican si el medio puede pedir suscripción y muestran la versión abierta verificada cuando está disponible.</p>
        </section>
        <section class="card"><h3>Recíbelo sin entrar</h3>
          <p><b>Canal RSS propio.</b> Agrégalo a Feedly, Outlook o tu lector favorito.</p>
          <p><a class="btn btn--ghost btn--sm" href="feed.xml" target="_blank" rel="noopener">${ICON.rss}<span>feed.xml</span></a> <button class="btn btn--ghost btn--sm" id="copyFeed">${ICON.copy}<span>Copiar enlace</span></button></p>
          ${alert.ntfy_topic ? `<p><b>Alertas en el celular, gratis.</b> Instala la app ntfy (Android o iPhone), toca "Suscribirse a un tema" y escribe <code>${esc(alert.ntfy_topic)}</code>. Recibirás solo normas peruanas sobre IA y las notas de máxima relevancia, como máximo tres por edición.</p>
          <p><a class="btn btn--ghost btn--sm" href="https://ntfy.sh/${esc(alert.ntfy_topic)}" target="_blank" rel="noopener">${ICON.bell}<span>Ver alertas en la web</span></a></p>` : ''}
        </section>
        <section class="card"><h3>Uso responsable</h3><ul class="checks">
          <li>El observatorio conserva el artículo original y enlaza a su versión completa de acceso abierto cuando puede verificarla.</li>
          <li>Las guías de "Qué revisar" y por área orientan la lectura; no son asesoría legal ni financiera.</li>
          <li>Tus temas, ideas y lecturas se guardan solo en tu navegador. No hay cuentas ni rastreo.</li>
        </ul></section>
      </div>
      <h2 class="block-title">Las fuentes</h2>
      <div class="table-wrap"><table class="table"><thead><tr><th>Fuente</th><th>Tipo</th><th>Región</th><th>Canal</th><th>Estado</th></tr></thead><tbody>
        ${(srcCfg.sources || []).map((s) => { const o = okMap[s.id]; return `<tr><td>${s.homepage ? `<a href="${esc(s.homepage)}" target="_blank" rel="noopener">${esc(s.name)}</a>` : esc(s.name)}</td><td>${esc(trustOf(s))}</td><td>${esc(REGIONS[s.region] || s.region)}</td><td>${s.kind === 'rss' ? 'Directo' : s.kind === 'gn' ? 'Búsqueda' : 'Oficial'}</td><td>${o ? (o.ok ? '<span class="ok">Responde</span>' : '<span class="ko">Sin respuesta</span>') : '—'}</td></tr>`; }).join('')}
      </tbody></table></div>`;
  }

  function viewMas() {
    const n = Object.keys(saved).length;
    const c = (href, ic, t, d) => `<a class="card hub" href="${href}">${ic}<b>${t}</b><span>${d}</span></a>`;
    return `<p class="kicker">Más</p>
      <h1 class="section-title">Todo el observatorio</h1>
      <div class="hubs">
        ${c('#/temas', ICON.bell, 'Temas', 'Sigue o silencia temas y empresas')}
        ${c('#/area/legal', AREA_ICON.legal, 'Tu área', 'Legal, Finanzas, Administración y Tecnología')}
        ${c('#/estudios', AREA_ICON.finanzas, 'Estudios', 'Cifras, encuestas e índices con su fuente')}
        ${c('#/glosario', ICON.list, 'Glosario ejecutivo', 'La IA en lenguaje de directorio')}
        ${c('#/informe', ICON.print, 'Informe mensual', 'Listo para imprimir o enviar en PDF')}
        ${c('#/ideas', ICON.idea, `Mis ideas${n ? ` (${n})` : ''}`, 'Tu banco de temas para LinkedIn')}
        ${c('#/archivo', ICON.cards, 'Archivo', 'Todo lo publicado, mes a mes')}
        ${c('#/metodo', ICON.read, 'Cómo funciona', 'Método, fuentes, RSS y alertas')}
      </div>`;
  }

  function emptyState() {
    return `<div class="empty"><b>La primera edición se está preparando</b>El observatorio se actualiza seis veces al día. Vuelve en unos minutos.</div>`;
  }

  // ---------- enrutador ----------

  const dashboard = window.ObservatorioDashboard;
  const etapa = window.ObservatorioEtapa;
  const dashboardRoutes = new Set(['hoy', 'briefing', 'boletin', 'herramientas', 'comparador', 'mercado', 'asistente', 'preferencias', 'automatizacion', 'beneficios', 'caene']);
  const dashboardHelpers = {
    esc, fold, fmtDay, fmtTime, dayKey, storyLink, readingLinks, eventKey, guide, allItems, isMine, isEnglish, today: todayYMD,
    exportPrefs() {
      const payload = { version: 1, prefs, ideas: saved, read: [...read] };
      download('observatorio-ia-preferencias.json', JSON.stringify(payload, null, 2), 'application/json');
    },
    importPrefs(data) {
      if (data?.version !== 1 || !data.prefs || !data.ideas || !Array.isArray(data.read)) throw new Error('Formato no válido');
      const strings = value => Array.isArray(value) ? value.filter(s => typeof s === 'string' && s.length <= 250).slice(0, 800) : [];
      const p = data.prefs;
      for (const key of ['follow', 'mute', 'muteWords']) prefs[key] = strings(p[key]);
      if (['detalle', 'compacta'].includes(p.view)) prefs.view = p.view;
      if (['', 'PE', 'LATAM', 'INT'].includes(p.hoyRegion)) prefs.hoyRegion = p.hoyRegion;
      const url = value => typeof value === 'string' && /^https?:\/\//i.test(value);
      const valid = Object.entries(data.ideas).filter(([id, item]) =>
        /^[a-f0-9]{12}$/.test(id) && item?.id === id && typeof item.t === 'string' && typeof item.f === 'string' &&
        url(item.u) && (item.d == null || Number.isFinite(Date.parse(item.d))));
      for (const [id, item] of valid) {
        const axes = strings(item.axes).filter(axis => Object.hasOwn(AXES, axis));
        const also = Array.isArray(item.also) ? item.also.filter(link => link && typeof link.f === 'string' && url(link.u)).slice(0, 8) : [];
        saved[id] = { ...item, s: typeof item.s === 'string' ? item.s : '', axes, also,
          areas: strings(item.areas), temas: strings(item.temas), ent: strings(item.ent) };
      }
      read = new Set([...read, ...strings(data.read)].slice(-800));
      savePrefs();
      store.set('ideas', saved);
      store.set('read', [...read]);
      updateIdeasBadge();
    }
  };
  function viewDashboard(route) {
    const context = {
      ...dashboardHelpers,
      state,
      items: visible(state.latest.items),
      defs: lazy.temas || {},
      trends: lazy.trends,
      editorial: lazy.editorial,
      pulso: lazy.pulso,
      alertConfig: lazy.alertConfig,
      sources: lazy.sourceConfig?.sources || [],
      sourceZones: Object.fromEntries((lazy.sourceConfig?.sources||[]).filter(source=>source.radar).map(source=>[source.id,source.radar])),
      deadlines: lazy.intel?.fechas || [],
      stage: lazy.etapa || {},
      query: parseQuery(),
      isNew,
      hasPreviousVisit: Boolean(lastVisit)
    };
    if (etapa && route === 'hoy') return etapa.home(context, dashboard.editionCoverage(context),dashboard.icon);
    if (etapa && route === 'herramientas') {
      if (context.query.vista !== 'directorio') return etapa.releases(context);
      return etapa.tabs('#/herramientas',[['lanzamientos','Lanzamientos'],['actualizaciones','Actualizaciones'],['directorio','Directorio']],'directorio') + dashboard.render(route, context);
    }
    return etapa && Object.hasOwn(etapa.routes, route) ? etapa.routes[route](context) : dashboard.render(route, context);
  }

  const ROUTES = {
    hoy: viewHoy, edicion: viewHoy, noticias: viewNoticias, regulacion: viewRegulacion, tendencias: viewTendencias, semana: viewSemana,
    archivo: viewArchivo, ideas: viewIdeas, 'ideas-original': viewIdeas, temas: viewTemas, tema: viewTema, area: viewArea, estudios: viewEstudios,
    glosario: viewGlosario, informe: viewInforme, metodo: viewMetodo, mas: viewMas
  };
  const TITLES = { 'pulso-semanal': 'Análisis semanal', lecturas: 'Fuentes y lecturas', hoy: '', noticias: 'Noticias', regulacion: 'Regulación', tendencias: 'Tendencias', semana: 'La semana', archivo: 'Archivo', ideas: 'Mis ideas', temas: 'Temas', tema: 'Tema', area: 'Tu área', estudios: 'Estudios', glosario: 'Glosario', informe: 'Informe mensual', metodo: 'Cómo funciona', mas: 'Explorar' };
  const NAV_OF = { tema: 'temas', estudios: 'mas', glosario: 'mas', archivo: 'mas', ideas: 'mas', metodo: 'mas' };
  async function openLinkedContent(query, hash) {
    if (query.ficha) {
      if (!byId(query.ficha) && /^\d{4}-\d{2}$/.test(query.mes || '')) await loadMonth(query.mes);
      if (location.hash !== hash) return;
      if (byId(query.ficha)) await openFicha(query.ficha);
      else toast('Esta ficha ya no está disponible. Puedes buscar el titular en el archivo.');
    }
    if (query.plazo && location.hash === hash) {
      const card = document.getElementById(`plazo-${query.plazo}`);
      card?.focus({ preventScroll: true });
      card?.scrollIntoView({ block: 'center' });
    }
  }

  async function render() {
    const hash = location.hash;
    const path = location.hash.replace(/^#\//, '').split('?')[0] || 'hoy';
    const [route, arg] = path.split('/');
    const isDashboard = dashboard && (dashboardRoutes.has(route) || (etapa && Object.hasOwn(etapa.routes,route)));
    const fn = isDashboard ? () => viewDashboard(route) : ROUTES[route] || viewHoy;
    stopListening();
    const nav = NAV_OF[route] || route;
    document.querySelectorAll('[data-route]').forEach((a) => a.setAttribute('aria-current', a.dataset.route === nav || a.dataset.route === route ? 'page' : 'false'));
    document.querySelectorAll('[data-dash-route]').forEach(a => a.setAttribute('aria-current', a.dataset.dashRoute === route || (route === 'edicion' && a.dataset.dashRoute === 'hoy') ? 'page' : 'false'));
    const mobileGroups = {hoy:['hoy','edicion'], 'noticias-clave':['noticias-clave','noticias','briefing','radar','boletin'], 'pulso-semanal':['pulso-semanal','semana'], 'ia-aplicada':['ia-aplicada','herramientas','automatizacion','comparador','caene','beneficios']};
    const mobileRoute = Object.keys(mobileGroups).find(group => mobileGroups[group].includes(route)) || 'mas';
    document.querySelectorAll('[data-stage-nav]').forEach(a => a.setAttribute('aria-current',a.dataset.stageNav===mobileRoute?'page':'false'));
    const html = await fn(arg ? decodeURIComponent(arg) : undefined);
    if (location.hash !== hash) return;
    main.innerHTML = html;
    document.title = (TITLES[route] ? TITLES[route] + ' · ' : '') + 'Pulso IA · Inteligencia empresarial';
    updateIdeasBadge();
    await openLinkedContent(parseQuery(), hash);
  }
  function updateIdeasBadge() {
    const n = Object.keys(saved).length;
    document.querySelectorAll('[data-ideas-count]').forEach((b) => { b.hidden = !n; b.textContent = n; });
  }

  // ---------- escuchar lo esencial ----------
  let speaking = false;
  function stopListening() { if (speaking && 'speechSynthesis' in window) { speechSynthesis.cancel(); } speaking = false; }
  function listen(btn) {
    if (speaking) { stopListening(); btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = `${ICON.play}<span>Escuchar lo esencial</span>`; return; }
    const reg = prefs.hoyRegion || '';
    const items = visible(state.latest.items).filter((i) => !reg || i.region === reg).slice(0, 5);
    const parts = [`Observatorio de IA. ${edition().replace('N.º', 'número')}. Lo esencial de hoy.`];
    items.forEach((i, n) => { parts.push(`${n + 1}. ${i.t}. Fuente: ${i.f}.${i.s && !isEnglish(i.t) ? ' ' + i.s : ''}`); });
    parts.push('Eso es todo por ahora.');
    const voices = speechSynthesis.getVoices();
    const v = voices.find((x) => /es[-_](PE|419|MX|US)/i.test(x.lang)) || voices.find((x) => /^es/i.test(x.lang));
    speechSynthesis.cancel();
    parts.forEach((p, k) => {
      const u = new SpeechSynthesisUtterance(p); u.lang = v?.lang || 'es-PE'; if (v) u.voice = v; u.rate = 1;
      if (k === parts.length - 1) u.onend = () => { speaking = false; btn.setAttribute('aria-pressed', 'false'); btn.innerHTML = `${ICON.play}<span>Escuchar lo esencial</span>`; };
      speechSynthesis.speak(u);
    });
    speaking = true; btn.setAttribute('aria-pressed', 'true'); btn.innerHTML = `${ICON.stop}<span>Detener</span>`;
  }

  // ---------- eventos ----------
  function toggleIn(arr, id) { const k = arr.indexOf(id); if (k >= 0) arr.splice(k, 1); else arr.push(id); }
  document.addEventListener('click', async (e) => {
    const act = e.target.closest('[data-act]');
    if (act) {
      const card = act.closest('.story'); const id = card?.dataset.id; const it = byId(id);
      if (act.dataset.act === 'idea' && it) {
        if (saved[id]) { delete saved[id]; toast('Quitada de tus ideas'); }
        else { saved[id] = { ...it, _savedAt: Date.now() }; toast('Guardada en Mis ideas'); }
        store.set('ideas', saved); act.setAttribute('aria-pressed', !!saved[id]); updateIdeasBadge();
      }
      if (act.dataset.act === 'read') {
        if (read.has(id)) read.delete(id); else read.add(id);
        store.set('read', [...read].slice(-800)); act.setAttribute('aria-pressed', read.has(id)); card.classList.toggle('is-read', read.has(id));
      }
      return;
    }
    const open = e.target.closest('[data-open]');
    if (open) {
      if (e.ctrlKey || e.metaKey || e.shiftKey || e.button === 1) { read.add(open.dataset.open); store.set('read', [...read].slice(-800)); return; }
      e.preventDefault(); closeFicha(); openFicha(open.dataset.open); return;
    }
    if (e.target.closest('[data-close-ficha]') || e.target.id === 'ficha') { closeFicha(); return; }
    const fa = e.target.closest('[data-ficha-act]');
    if (fa) {
      const it = byId(fa.closest('[data-id]').dataset.id);
      if (fa.dataset.fichaAct === 'idea') {
        if (etapa && !saved[it.id]) {
          try { etapa.openSave('noticia',it.t,it.u); } catch (e) { /* almacenamiento deshabilitado */ }
        }
        if (saved[it.id]) delete saved[it.id]; else saved[it.id] = { ...it, _savedAt: Date.now() };
        store.set('ideas', saved); updateIdeasBadge(); fa.innerHTML = `${ICON.idea} ${saved[it.id] ? 'En Mis ideas' : 'Guardar idea'}`;
        toast(saved[it.id] ? 'Guardada en Mis ideas' : 'Quitada de tus ideas');
      }
      if (fa.dataset.fichaAct === 'draft') copy(postDraft(it), 'Borrador copiado');
      return;
    }
    const chip = e.target.closest('button.chip[data-f]');
    if (chip) {
      state.filters[chip.dataset.f] = chip.dataset.v;
      const q = parseQuery(); const p = new URLSearchParams();
      Object.entries(state.filters).forEach(([k, v]) => v && p.set(k, v)); if (q.sort) p.set('sort', q.sort);
      const target = '#/noticias' + (p.toString() ? '?' + p : '');
      if (location.hash === target) render(); else location.hash = target;
    }
    const fol = e.target.closest('[data-follow]');
    if (fol) { const id = fol.dataset.follow; toggleIn(prefs.follow, id); prefs.mute = prefs.mute.filter((x) => x !== id); savePrefs(); toast(prefs.follow.includes(id) ? 'Siguiendo: aparecerá primero en Hoy' : 'Dejaste de seguirlo'); render(); return; }
    const mut = e.target.closest('[data-mute]');
    if (mut) { const id = mut.dataset.mute; toggleIn(prefs.mute, id); prefs.follow = prefs.follow.filter((x) => x !== id); savePrefs(); toast(prefs.mute.includes(id) ? 'Silenciado: esas notas se ocultarán' : 'Ya no está silenciado'); render(); return; }
    if (e.target.closest('#saveMute')) { prefs.muteWords = $('#muteWords').value.split(',').map((s) => s.trim()).filter(Boolean); savePrefs(); toast('Palabras guardadas'); }
    const seg = e.target.closest('[data-seg]');
    if (seg && seg.dataset.seg === 'hoy') { prefs.hoyRegion = seg.dataset.v; savePrefs(); render(); }
    const vt = e.target.closest('[data-view]');
    if (vt) { prefs.view = vt.dataset.view; savePrefs(); render(); }
    const ics = e.target.closest('[data-ics]');
    if (ics) {
      const f = (lazy.intel?.fechas || []).filter((x) => x.fecha >= todayYMD() && (ics.dataset.ics === 'all' || eventKey(x) === ics.dataset.ics));
      if (!f.length) return;
      download(ics.dataset.ics === 'all' ? 'fechas-clave-ia.ics' : `plazo-ia-${f[0].id || f[0].fecha}.ics`, icsFor(f), 'text/calendar;charset=utf-8');
      toast('Abre el archivo para añadirlo a tu calendario');
    }
    if (e.target.closest('#listen')) listen(e.target.closest('#listen'));
    if (e.target.closest('#copyWeek')) copy(weekDraft(), 'Borrador copiado');
    if (e.target.closest("#presentBtn") && state.week) openPresent(state.week.items, 'La semana en IA', `Del ${fmtDay(state.week.from, { day: 'numeric', month: 'long' })} al ${fmtDay(state.week.to, { day: 'numeric', month: 'long' })}`);
    if (e.target.closest('[data-slide]')) { const d = Number(e.target.closest('[data-slide]').dataset.slide); slideIdx = Math.min(slides.length - 1, Math.max(0, slideIdx + d)); renderSlide(); }
    if (e.target.closest('[data-close-present]')) closePresent();
    if (e.target.closest('#printBtn')) window.print();
    if (e.target.closest('#csvNews')) download(`observatorio-ia-noticias-${todayYMD()}.csv`, toCSV(filteredNoticias()), 'text/csv;charset=utf-8');
    if (e.target.closest('#csvMonth')) { const m = e.target.closest('#csvMonth').dataset.m; const a = await loadMonth(m); download(`observatorio-ia-${m}.csv`, toCSV(a.items || []), 'text/csv;charset=utf-8'); }
    if (e.target.closest('#csvTema')) { const id = e.target.closest('#csvTema').dataset.tema; const it = (await allItems()).filter((i) => (i.temas || []).includes(id) || (i.ent || []).includes(id)); download(`observatorio-ia-${id}.csv`, toCSV(it), 'text/csv;charset=utf-8'); }
    if (e.target.closest('#copyFeed')) copy(new URL('feed.xml', location.href).href, 'Enlace del RSS copiado');
    if (e.target.closest('#copyIdeas')) {
      const txt = Object.values(saved).map((i, n) => `${n + 1}. ${i.t} (${i.f}, ${fmtDate(i.d)})\n   ${i.u}`).join('\n');
      copy('Ideas para LinkedIn\n\n' + txt, 'Lista copiada');
    }
    if (e.target.closest('#clearIdeas') && confirm('¿Vaciar todas tus ideas guardadas?')) { saved = {}; store.set('ideas', saved); render(); }
    if (e.target.closest('#toTop')) window.scrollTo({ top: 0, behavior: 'smooth' });
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sortSel') {
      const p = new URLSearchParams(); Object.entries(state.filters).forEach(([k, v]) => v && p.set(k, v)); if (e.target.value) p.set('sort', e.target.value);
      location.hash = '#/noticias' + (p.toString() ? '?' + p : '');
    }
    if (e.target.id === 'monthSel') location.hash = '#/archivo?m=' + e.target.value;
    if (e.target.id === 'infMonth') location.hash = '#/informe?m=' + e.target.value;
  });
  let archT;
  document.addEventListener('input', (e) => {
    if (e.target.id === 'archQ') { clearTimeout(archT); archT = setTimeout(() => { const q = parseQuery(); q.q = e.target.value; location.hash = '#/archivo?' + new URLSearchParams(Object.entries(q).filter(([, v]) => v)); }, 450); }
    if (e.target.id === 'searchInput') runSearch(e.target.value);
    if (e.target.id === 'glosQ') { const t = fold(e.target.value); document.querySelectorAll('.glossary [data-g]').forEach((d) => { d.hidden = !!t && !d.dataset.g.includes(t); }); }
  });
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(msg); }
  }

  // ---------- búsqueda ----------
  const search = $('#search'); const sInput = $('#searchInput');
  function openSearch() { search.hidden = false; sInput.value = ''; $('#searchResults').innerHTML = '<p class="count" style="padding-top:12px">Escribe al menos 3 letras. Busca en las noticias, el archivo y el glosario.</p>'; setTimeout(() => sInput.focus(), 10); allItems(); need('glos', 'data/glosario.json', []); }
  function closeSearch() { search.hidden = true; }
  function runSearch(q) {
    q = fold(q.trim()); const out = $('#searchResults');
    if (q.length < 3) return;
    const pool = [...(state.latest?.items || []), ...Object.values(state.archive).flatMap((a) => a.items || [])];
    const seen = new Set(); const res = [];
    for (const i of pool) { if (seen.has(i.id)) continue; seen.add(i.id); if (fold(i.t + ' ' + (i.s || '') + ' ' + i.f).includes(q)) res.push(i); if (res.length >= 30) break; }
    const g = (lazy.glos || []).filter((x) => fold(x.termino).includes(q)).slice(0, 3);
    out.innerHTML = (g.length ? `<dl class="glossary glossary--mini">${g.map((x) => `<div><dt>${esc(x.termino)}</dt><dd>${esc(x.definicion)}</dd></div>`).join('')}</dl>` : '') +
      (res.length ? `<div class="list list--compact">${res.map((i) => story(i, 'compact')).join('')}</div>` : (g.length ? '' : '<div class="empty"><b>Sin resultados</b>Prueba con otra palabra.</div>'));
  }
  document.querySelectorAll('[data-search]').forEach((b) => b.addEventListener('click', openSearch));
  search.addEventListener('click', (e) => { if (e.target === search) closeSearch(); if (e.target.closest('[data-open]')) closeSearch(); });
  document.addEventListener('keydown', (e) => {
    const pres = !$('#present').hidden;
    if (pres) {
      if (['ArrowRight', 'PageDown', ' '].includes(e.key)) { e.preventDefault(); slideIdx = Math.min(slides.length - 1, slideIdx + 1); renderSlide(); }
      else if (['ArrowLeft', 'PageUp'].includes(e.key)) { e.preventDefault(); slideIdx = Math.max(0, slideIdx - 1); renderSlide(); }
      else if (e.key === 'Escape') closePresent();
      return;
    }
    if (e.key === 'Escape' && !$('#ficha').hidden) { closeFicha(); return; }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !document.activeElement.matches('input, textarea, select, [contenteditable]')) { e.preventDefault(); openSearch(); }
    else if (e.key === 'Escape' && !search.hidden) closeSearch();
  });
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && !$('#present').hidden) closePresent(); });

  // ---------- volver arriba ----------
  const toTop = $('#toTop');
  window.addEventListener('scroll', () => { toTop.hidden = window.scrollY < 900; }, { passive: true });

  // ---------- tema ----------
  $('#btnTheme').addEventListener('click', () => {
    const cur = document.documentElement.dataset.theme || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
    const next = cur === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; try { localStorage.setItem('obs:theme', next); } catch (e) { /* */ }
  });

  // ---------- arranque ----------
  async function boot() {
    try {
      const [latest, week, reg, status, months] = await Promise.all([
        getJSON('data/latest.json'), getJSON('data/week.json').catch(() => null), getJSON('data/regulacion.json').catch(() => null),
        getJSON('data/status.json').catch(() => null), getJSON('data/months.json').catch(() => ({ months: [] }))
      ]);
      Object.assign(state, { latest, week, reg, status, months: months.months || [] });
    } catch (e) {
      state.latest = { items: [], updated: null };
    }
    await Promise.all([need('intel', 'data/inteligencia.json', { fechas: [], paises: [], indicadores: [] }), need('trends', 'data/trends.json', null), need('temas', 'config/temas.json', { temas: [], entidades: [] }), need('pulso','data/pulso-editorial.json',{})]);
    await Promise.all([need('etapa','data/observatorio.json',{}),need('sourceConfig','config/sources.json',{}),need('alertConfig','config/alertas.json',{}),need('lectura','config/lectura.json',{}),need('traducciones','data/traducciones.json',{})]);
    state.latest.items = spanishItems(state.latest.items);
    if (state.week) state.week.items = spanishItems(state.week.items);
    $('#editionDate').textContent = cap(new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }));
    if (state.latest.updated) {
      const s = state.status;
      $('#editionMeta').textContent = `${edition()} · Actualizado a las ${fmtTime(state.latest.updated)} · ${state.latest.count} notas${s ? ` de ${s.sources_ok} fuentes` : ''}`;
      if (s) {
        const updated = Number.isFinite(Date.parse(s.updated)) ? s.updated : state.latest.updated;
        $('#footerStatus').textContent = `Última actualización: ${fmtDate(updated)}, ${fmtTime(updated)} · Fuentes respondiendo: ${s.sources_ok} de ${s.sources_total}. Se actualiza a las 6, 9, 12, 15, 18 y 21 h (hora de Lima).`;
      }
    } else {
      $('#editionMeta').textContent = 'Primera edición en preparación';
    }
    await render();
    window.addEventListener('hashchange', () => { closeFicha(); render(); window.scrollTo({ top: 0 }); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  if (dashboard && $('#intel-nav')) {
    dashboard.mount($('#intel-nav'));
    dashboard.bind(main, dashboardHelpers);
    etapa?.bind(main);
  }
  boot();
})();
