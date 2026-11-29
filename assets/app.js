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
  const $ = (s, el = document) => el.querySelector(s);
  const main = $('#main');

  const state = { latest: null, week: null, reg: null, status: null, months: [], archive: {}, filters: { axis: '', region: '', type: '' } };

  // ---------- almacenamiento local (seguro) ----------
  const store = {
    get(k, d) { try { const v = localStorage.getItem('obs:' + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('obs:' + k, JSON.stringify(v)); } catch (e) { /* sin almacenamiento */ } }
  };
  let saved = store.get('ideas', {});
  let read = new Set(store.get('read', []));
  let prefs = store.get('prefs', { view: 'detalle', hoyRegion: '' });

  // Última visita: se conserva la de la sesión anterior para marcar lo nuevo
  let lastVisit = null;
  try {
    lastVisit = sessionStorage.getItem('obs:prevVisit');
    if (!lastVisit) {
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
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: TZ });
  const cap = (s) => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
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
    const today = dayKey(new Date().toISOString());
    const yest = dayKey(new Date(Date.now() - 864e5).toISOString());
    if (key === today) return 'Hoy';
    if (key === yest) return 'Ayer';
    return cap(new Date(key + 'T12:00:00-05:00').toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: TZ }));
  }
  function daysFrom(dateStr) {
    return Math.round((Date.now() - new Date(dateStr + 'T12:00:00-05:00').getTime()) / 864e5);
  }
  const isEnglish = (t) => /\b(the|and|with|for|of|to|in|on|is|are|how|why|what|new|its)\b/i.test(t) && !/[áéíóúñ¿¡]/i.test(t);
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }
  async function getJSON(path) {
    const r = await fetch(path + '?v=' + Date.now(), { cache: 'no-store' });
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  }
  const ICON = {
    idea: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2h5c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z"/></svg>',
    read: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>',
    out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>',
    list: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01"/></svg>',
    cards: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4" width="16" height="6" rx="1.5"/><rect x="4" y="14" width="16" height="6" rx="1.5"/></svg>',
    up: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 15 6-6 6 6"/></svg>'
  };

  // ---------- tarjeta de noticia ----------
  // size: 'lead' | 'normal' | 'compact'
  function story(it, size = 'normal') {
    const axis = (it.axes || []).find((a) => a !== 'latam') || it.axes?.[0] || 'empresas';
    const isSaved = !!saved[it.id];
    const isRead = read.has(it.id);
    const others = (it.also || []);
    const meta = [
      `<strong>${esc(it.f)}</strong>`,
      `<time datetime="${esc(it.d || '')}">${ago(it.d)}</time>`,
      esc(TYPES[it.type] || 'Noticia'),
      esc(REGIONS[it.region] || 'Mundo')
    ];
    if (it.trust) meta.splice(1, 0, `<span class="trust${/Oficial|Organismo/.test(it.trust) ? ' trust--official' : ''}" title="Tipo de fuente">${esc(it.trust)}</span>`);
    if (isEnglish(it.t)) meta.push('<span class="lang" title="Nota en inglés">EN</span>');
    const coverage = others.length ? `<details class="coverage"><summary>+${others.length} ${others.length === 1 ? 'medio' : 'medios'}</summary>${others.slice(0, 8).map((a) => `<a href="${esc(a.u)}" target="_blank" rel="noopener">${esc(a.f)}</a>`).join('')}</details>` : '';
    const actions = `<span class="story__actions">
          <button class="act" data-act="idea" aria-pressed="${isSaved}" title="Guardar como idea para post" aria-label="Guardar como idea para post">${ICON.idea}</button>
          <button class="act" data-act="read" aria-pressed="${isRead}" title="Marcar como leído" aria-label="Marcar como leído">${ICON.read}</button>
          <a class="act" href="${esc(it.u)}" target="_blank" rel="noopener" title="Abrir en ${esc(it.f)}" aria-label="Abrir en ${esc(it.f)}">${ICON.out}</a>
        </span>`;
    if (size === 'compact') {
      return `<article class="story story--compact${isRead ? ' is-read' : ''}" data-id="${esc(it.id)}">
        <span class="dot" style="--axis-color:var(--ax-${axis})" title="${esc(AXES[axis])}"></span>
        <div class="story__body">
          <h3 class="story__title">${isNew(it) ? '<span class="new">Nuevo</span>' : ''}<a href="${esc(it.u)}" target="_blank" rel="noopener" data-open="${esc(it.id)}">${esc(it.t)}</a></h3>
          <div class="story__meta">${meta.slice(0, 2).join('<span class="sep">·</span>')}${others.length ? `<span class="sep">·</span><span>+${others.length} medios</span>` : ''}</div>
        </div>
        ${actions}
      </article>`;
    }
    const areas = (it.areas || []).length ? `<p class="affects">Afecta a: ${it.areas.map(esc).join(' · ')}</p>` : '';
    return `<article class="story story--${size}${isRead ? ' is-read' : ''}" data-id="${esc(it.id)}">
      <p class="axis" style="--axis-color:var(--ax-${axis})">${esc(AXES[axis] || axis)}${isNew(it) ? '<span class="new">Nuevo</span>' : ''}</p>
      <h3 class="story__title"><a href="${esc(it.u)}" target="_blank" rel="noopener" data-open="${esc(it.id)}">${esc(it.t)}</a></h3>
      ${it.s && size !== 'mini' ? `<p class="story__extract">${esc(it.s)}</p>` : ''}
      ${it.why ? `<div class="why"><b>Por qué importa</b>${esc(it.why)}<small>Síntesis automática a partir del titular y el extracto. Verifica en la fuente.</small></div>` : ''}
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

  // ---------- vistas ----------
  function regionSwitch(current, route) {
    const opts = [['', 'Todo'], ['PE', 'Perú'], ['LATAM', 'Latam'], ['INT', 'Mundo']];
    return `<div class="seg" role="radiogroup" aria-label="Región">${opts.map(([k, v]) => `<button role="radio" aria-checked="${current === k}" data-seg="${route}" data-v="${k}">${v}</button>`).join('')}</div>`;
  }

  function viewHoy() {
    const all = state.latest.items;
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
    const normas = all.filter((i) => i.type === 'norma' && i.d && (Date.now() - new Date(i.d)) < 7 * 864e5).length;
    const sections = AXES_HOY.map((ax) => {
      const list = items.filter((i) => !used.has(i.id) && ((i.axes || []).find((a) => a !== 'latam') === ax)).slice(0, 4);
      list.forEach((i) => used.add(i.id));
      if (!list.length) return '';
      return `<section class="axis-block" aria-labelledby="ax-${ax}">
        <header class="axis-block__head" style="--axis-color:var(--ax-${ax})"><h2 id="ax-${ax}">${AXES[ax]}</h2><a href="#/noticias?axis=${ax}${reg ? '&region=' + reg : ''}">Ver todo →</a></header>
        <div class="axis-block__list">${list.map((i) => story(i, 'compact')).join('')}</div>
      </section>`;
    }).join('');
    const hitos = (state.reg?.peru || []).slice().reverse().slice(0, 4);
    const counts = Object.keys(AXES).map((k) => [k, all.filter((i) => i.axes?.includes(k)).length]);
    const max = Math.max(1, ...counts.map((c) => c[1]));
    return `<div class="brief">
        <div class="brief__stats">
          <div><b>${last24}</b><span>notas en 24 horas</span></div>
          ${lastVisit ? `<div><b>${nuevos}</b><span>nuevas desde tu última visita</span></div>` : `<div><b>${new Set(all.map((i) => i.f)).size}</b><span>medios distintos</span></div>`}
          <div><b>${normas}</b><span>normas en 7 días</span></div>
        </div>
        ${regionSwitch(reg, 'hoy')}
      </div>
      <div class="today">
        <section aria-labelledby="hoy-title">
          <p class="kicker" id="hoy-title">Lo esencial de hoy</p>
          <div class="lead">${lead ? story(lead, 'lead') : ''}</div>
          <div class="grid2">${top.slice(1).map((i) => story(i, 'normal')).join('')}</div>
          ${sections}
          <p class="more"><a class="btn btn--ghost" href="#/noticias${reg ? '?region=' + reg : ''}">Ver todas las noticias</a></p>
        </section>
        <aside class="rail" aria-label="Panorama">
          <div class="card">
            <h3>Ley 31814 y su marco</h3>
            <p class="sub">Hitos verificados de la regulación peruana de IA.</p>
            <ul class="timeline">${hitos.map(hitoMini).join('')}</ul>
            <a class="card__link" href="#/regulacion">Ver la línea completa →</a>
          </div>
          <div class="card">
            <h3>Panorama de la quincena</h3>
            <p class="sub">${all.length} notas de los últimos 14 días, por eje.</p>
            <div class="bars">${counts.map(([k, n]) => `<a class="bar__row" href="#/noticias?axis=${k}" style="--axis-color:var(--ax-${k})"><span>${AXES[k]}</span><span class="bar__n">${n}</span><span class="bar__track"><span class="bar__fill" style="width:${Math.round(n / max * 100)}%"></span></span></a>`).join('')}</div>
          </div>
          <div class="card card--quiet">
            <h3>Cómo leer este observatorio</h3>
            <ul class="howto">
              <li><b>Lo esencial</b>: las cinco notas con mayor relevancia para la gestión.</li>
              <li><b>Nuevo</b>: publicado después de tu última visita.</li>
              <li><b>+N medios</b>: la misma noticia cubierta por varias fuentes.</li>
              <li>La <b>bombilla</b> guarda la nota en Mis ideas para tus posts.</li>
            </ul>
          </div>
        </aside>
      </div>`;
  }

  function hitoMini(h) {
    const d = daysFrom(h.fecha);
    const when = h.fecha_aprox ? fmtDate(h.fecha + 'T12:00:00-05:00', { month: 'short', year: 'numeric' }) : fmtDate(h.fecha + 'T12:00:00-05:00');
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

  function viewNoticias() {
    const q = parseQuery();
    const f = state.filters;
    f.axis = q.axis || ''; f.region = q.region || ''; f.type = q.type || '';
    const items = state.latest.items.filter((i) =>
      (!f.axis || i.axes?.includes(f.axis)) && (!f.region || i.region === f.region) && (!f.type || i.type === f.type));
    const byDate = q.sort === 'fecha';
    const sorted = byDate ? items.slice().sort((a, b) => (b.d || '').localeCompare(a.d || '')) : items;
    const size = prefs.view === 'compacta' ? 'compact' : 'normal';
    const chips = (key, dict) => `<button class="chip" data-f="${key}" data-v="" aria-pressed="${!f[key]}">Todos</button>` +
      Object.entries(dict).map(([k, v]) => `<button class="chip" data-f="${key}" data-v="${k}" aria-pressed="${f[key] === k}">${v}</button>`).join('');
    const active = [f.axis && AXES[f.axis], f.region && REGIONS[f.region], f.type && TYPES[f.type]].filter(Boolean);
    return `<p class="kicker">Noticias</p>
      <h1 class="section-title">Todo lo relevante, en un solo lugar</h1>
      <p class="section-sub">Ordenado por relevancia para quien dirige. Cambia a "Más recientes" para leerlo por día.</p>
      <details class="filters" ${active.length ? 'open' : ''}>
        <summary>Filtros${active.length ? `: <b>${active.map(esc).join(' · ')}</b>` : ''}</summary>
        <div class="filters__row"><span class="filters__label">Eje</span>${chips('axis', AXES)}</div>
        <div class="filters__row"><span class="filters__label">Región</span>${chips('region', REGIONS)}</div>
        <div class="filters__row"><span class="filters__label">Tipo</span>${chips('type', TYPES)}</div>
      </details>
      <div class="toolbar">
        <p class="count">${sorted.length} notas</p>
        <select id="sortSel" aria-label="Ordenar"><option value="">Por relevancia</option><option value="fecha" ${byDate ? 'selected' : ''}>Más recientes</option></select>
        ${viewToggle()}
      </div>
      ${byDate ? groupedList(sorted, size) : `<div class="list list--${size}">${sorted.length ? sorted.map((i) => story(i, size)).join('') : '<div class="empty"><b>Nada con esos filtros</b>Prueba con otra combinación.</div>'}</div>`}
      <p class="more">¿Buscas algo de hace más de 14 días? <a href="#/archivo">Abre el archivo →</a></p>`;
  }

  function viewRegulacion() {
    const hitos = state.reg?.peru || [];
    const regItems = state.latest.items.filter((i) => i.axes?.includes('regulacion')).slice(0, 25);
    return `<p class="kicker">Regulación</p>
      <h1 class="section-title">El marco de la IA en el Perú y el mundo</h1>
      <p class="section-sub">A la izquierda, los hitos verificados de la regulación peruana, cada uno con su fuente. A la derecha, lo último en normas y regulación de IA.</p>
      <div class="reg">
        <section aria-label="Hitos del Perú">
          <ul class="timeline timeline--big">${hitos.map((h) => {
            const when = h.fecha_aprox ? fmtDate(h.fecha + 'T12:00:00-05:00', { month: 'long', year: 'numeric' }) : fmtDate(h.fecha + 'T12:00:00-05:00', { day: 'numeric', month: 'long', year: 'numeric' });
            return `<li><div class="date">${esc(when)} · ${esc(h.tipo)}</div><div class="ttl">${esc(h.titulo)}</div><p>${esc(h.detalle)}</p><a href="${esc(h.url)}" target="_blank" rel="noopener">Fuente: ${esc(h.fuente)} →</a></li>`;
          }).join('')}</ul>
          <p class="count">Hitos revisados al ${esc(fmtDate((state.reg?.revisado || '') + 'T12:00:00-05:00', { day: 'numeric', month: 'long', year: 'numeric' }))}.</p>
        </section>
        <section aria-label="Últimas noticias regulatorias">
          <h2 class="block-title">Lo último en regulación</h2>
          <div class="list list--compact">${regItems.map((i) => story(i, 'compact')).join('') || '<div class="empty">Sin novedades regulatorias en los últimos 14 días.</div>'}</div>
        </section>
      </div>`;
  }

  function viewSemana() {
    const w = state.week;
    if (!w || !w.items.length) return emptyState();
    return `<p class="kicker">La semana en IA</p>
      <h1 class="section-title">Las tres noticias que un directivo debe conocer</h1>
      <p class="section-sub">Del ${esc(fmtDate(w.from + 'T12:00:00-05:00', { day: 'numeric', month: 'long' }))} al ${esc(fmtDate(w.to + 'T12:00:00-05:00', { day: 'numeric', month: 'long' }))}. Base para tu post de los viernes: agrega tu mirada en una línea por noticia.</p>
      <div class="toolbar"><button class="btn" id="copyWeek">${ICON.copy} Copiar borrador para LinkedIn</button></div>
      <div class="week">${w.items.map((i) => story(i, 'normal')).join('')}</div>`;
  }

  function weekDraft() {
    const w = state.week;
    const lines = ['La semana en IA, lo que un directivo debería saber:', ''];
    w.items.forEach((i, n) => { lines.push(`${n + 1}. ${i.t} (${i.f})`); lines.push('   Mi lectura: [escribe aquí tu mirada en una línea]'); lines.push(''); });
    lines.push('¿Cuál de las tres crees que impacta más en tu organización?');
    lines.push('');
    lines.push('Enlaces para el primer comentario:');
    w.items.forEach((i, n) => lines.push(`${n + 1}. ${i.u}`));
    return lines.join('\n');
  }

  async function viewArchivo() {
    const q = parseQuery();
    const month = q.m || state.months[0];
    if (month && !state.archive[month]) {
      try { state.archive[month] = await getJSON(`data/archive/${month}.json`); } catch (e) { state.archive[month] = { items: [] }; }
    }
    const items = month ? state.archive[month].items : [];
    const term = (q.q || '').toLowerCase();
    const filtered = term ? items.filter((i) => (i.t + ' ' + (i.s || '') + ' ' + i.f).toLowerCase().includes(term)) : items;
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

  function emptyState() {
    return `<div class="empty"><b>La primera edición se está preparando</b>El observatorio se actualiza seis veces al día. Vuelve en unos minutos.</div>`;
  }

  // ---------- enrutador ----------
  const ROUTES = { hoy: viewHoy, noticias: viewNoticias, regulacion: viewRegulacion, semana: viewSemana, archivo: viewArchivo, ideas: viewIdeas };
  const TITLES = { hoy: '', noticias: 'Noticias', regulacion: 'Regulación', semana: 'La semana', archivo: 'Archivo', ideas: 'Mis ideas' };
  async function render() {
    const route = (location.hash.replace(/^#\//, '').split('?')[0]) || 'hoy';
    const fn = ROUTES[route] || viewHoy;
    document.querySelectorAll('[data-route]').forEach((a) => a.setAttribute('aria-current', a.dataset.route === route ? 'page' : 'false'));
    main.innerHTML = await fn();
    document.title = (TITLES[route] ? TITLES[route] + ' · ' : '') + 'Observatorio de IA · Roberth Matos Escobar';
    updateIdeasBadge();
  }

  function updateIdeasBadge() {
    const n = Object.keys(saved).length;
    document.querySelectorAll('[data-ideas-count]').forEach((b) => { b.hidden = !n; b.textContent = n; });
  }

  // ---------- eventos ----------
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
    if (open) { read.add(open.dataset.open); store.set('read', [...read].slice(-800)); open.closest('.story')?.classList.add('is-read'); }
    const chip = e.target.closest('.chip');
    if (chip) {
      state.filters[chip.dataset.f] = chip.dataset.v;
      const q = parseQuery(); const p = new URLSearchParams();
      Object.entries(state.filters).forEach(([k, v]) => v && p.set(k, v)); if (q.sort) p.set('sort', q.sort);
      const target = '#/noticias' + (p.toString() ? '?' + p : '');
      if (location.hash === target) render(); else location.hash = target;
    }
    const seg = e.target.closest('[data-seg]');
    if (seg && seg.dataset.seg === 'hoy') { prefs.hoyRegion = seg.dataset.v; store.set('prefs', prefs); render(); }
    const vt = e.target.closest('[data-view]');
    if (vt) { prefs.view = vt.dataset.view; store.set('prefs', prefs); render(); }
    if (e.target.closest('#copyWeek')) { copy(weekDraft(), 'Borrador copiado'); }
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
  });
  let archT;
  document.addEventListener('input', (e) => {
    if (e.target.id === 'archQ') { clearTimeout(archT); archT = setTimeout(() => { const q = parseQuery(); q.q = e.target.value; location.hash = '#/archivo?' + new URLSearchParams(Object.entries(q).filter(([, v]) => v)); }, 450); }
    if (e.target.id === 'searchInput') runSearch(e.target.value);
  });
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(msg); }
  }

  // ---------- búsqueda ----------
  const search = $('#search'); const sInput = $('#searchInput');
  function openSearch() { search.hidden = false; sInput.value = ''; $('#searchResults').innerHTML = '<p class="count" style="padding-top:12px">Escribe al menos 3 letras. Busca en los últimos 14 días y en el mes abierto del archivo.</p>'; setTimeout(() => sInput.focus(), 10); }
  function closeSearch() { search.hidden = true; }
  function runSearch(q) {
    q = q.trim().toLowerCase(); const out = $('#searchResults');
    if (q.length < 3) return;
    const pool = [...(state.latest?.items || []), ...Object.values(state.archive).flatMap((a) => a.items || [])];
    const seen = new Set(); const res = [];
    for (const i of pool) { if (seen.has(i.id)) continue; seen.add(i.id); if ((i.t + ' ' + (i.s || '') + ' ' + i.f).toLowerCase().includes(q)) res.push(i); if (res.length >= 30) break; }
    out.innerHTML = res.length ? `<div class="list list--compact">${res.map((i) => story(i, 'compact')).join('')}</div>` : '<div class="empty"><b>Sin resultados</b>Prueba con otra palabra.</div>';
  }
  document.querySelectorAll('[data-search]').forEach((b) => b.addEventListener('click', openSearch));
  search.addEventListener('click', (e) => { if (e.target === search) closeSearch(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
    else if (e.key === 'Escape' && !search.hidden) closeSearch();
  });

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
    $('#editionDate').textContent = cap(new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: TZ }));
    if (state.latest.updated) {
      const s = state.status;
      $('#editionMeta').textContent = `Actualizado a las ${fmtTime(state.latest.updated)} · ${state.latest.count} notas${s ? ` de ${s.sources_ok} fuentes` : ''}`;
      if (s) $('#footerStatus').textContent = `Última actualización: ${fmtDate(s.updated)}, ${fmtTime(s.updated)} · Fuentes respondiendo: ${s.sources_ok} de ${s.sources_total}. Se actualiza a las 6, 9, 12, 15, 18 y 21 h (hora de Lima).`;
    } else {
      $('#editionMeta').textContent = 'Primera edición en preparación';
    }
    await render();
    window.addEventListener('hashchange', () => { render(); window.scrollTo({ top: 0 }); });
    if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  boot();
})();
