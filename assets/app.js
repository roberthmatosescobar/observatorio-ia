/* Observatorio de IA · Roberth Matos Escobar */
(() => {
  'use strict';

  const AXES = {
    regulacion: 'Regulación y normas',
    gobierno: 'Gobierno, riesgo y ética',
    empresas: 'IA en empresas y gestión',
    herramientas: 'Herramientas y modelos',
    latam: 'Perú y Latinoamérica'
  };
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

  // ---------- utilidades ----------
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const fmtDate = (iso, opts) => iso ? new Date(iso).toLocaleDateString('es-PE', opts || { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'America/Lima' }) : '';
  const fmtTime = (iso) => new Date(iso).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit', timeZone: 'America/Lima' });
  function ago(iso) {
    if (!iso) return '';
    const h = (Date.now() - new Date(iso).getTime()) / 36e5;
    if (h < 1) return 'hace minutos';
    if (h < 24) return `hace ${Math.round(h)} h`;
    const d = Math.round(h / 24);
    return d === 1 ? 'ayer' : `hace ${d} días`;
  }
  function daysFrom(dateStr) {
    const d = (Date.now() - new Date(dateStr + 'T12:00:00-05:00').getTime()) / 864e5;
    return Math.round(d);
  }
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => { t.hidden = true; }, 2400);
  }
  async function getJSON(path) {
    const r = await fetch(path + '?v=' + Math.floor(Date.now() / 6e5), { cache: 'no-cache' });
    if (!r.ok) throw new Error(path + ' ' + r.status);
    return r.json();
  }
  const ICON = {
    save: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h12v17l-6-4-6 4z"/></svg>',
    idea: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.6 10.8c.6.5 1 1.2 1.1 2h5c.1-.8.5-1.5 1.1-2A6 6 0 0 0 12 3Z"/></svg>',
    read: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4.5 4.5L19 7"/></svg>',
    out: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4h6v6M20 4l-9 9M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/></svg>',
    copy: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="9" width="11" height="11" rx="2"/><path d="M5 15V5a1 1 0 0 1 1-1h10"/></svg>'
  };

  // ---------- tarjeta de noticia ----------
  function story(it, opts = {}) {
    const axis = it.axes?.[0] || 'empresas';
    const isSaved = !!saved[it.id];
    const isRead = read.has(it.id);
    const also = (it.also || []).slice(0, 3).map((a) => `<a href="${esc(a.u)}" target="_blank" rel="noopener">${esc(a.f)}</a>`).join(', ');
    const areas = (it.areas || []).map((a) => `<span class="pill">${esc(a)}</span>`).join('');
    return `<article class="story${isRead ? ' is-read' : ''}" data-id="${esc(it.id)}">
      <div class="story__labels">
        <span class="axis" style="--axis-color:var(--ax-${axis})">${esc(AXES[axis] || axis)}</span>
        <span class="pill">${esc(TYPES[it.type] || 'Noticia')}</span>
        <span class="pill">${esc(REGIONS[it.region] || 'Mundo')}</span>
        ${opts.areas !== false ? areas : ''}
      </div>
      <h3 class="story__title"><a href="${esc(it.u)}" target="_blank" rel="noopener" data-open="${esc(it.id)}">${esc(it.t)}</a></h3>
      ${it.s && opts.extract !== false ? `<p class="story__extract">${esc(it.s)}</p>` : ''}
      ${it.why ? `<div class="why"><b>Por qué importa</b>${esc(it.why)}<small>Síntesis automática a partir del titular y el extracto. Verifica en la fuente.</small></div>` : ''}
      <div class="story__meta">
        <strong>${esc(it.f)}</strong><span>·</span><time datetime="${esc(it.d || '')}">${ago(it.d)}</time>
        ${also ? `<span class="also">· también en ${also}</span>` : ''}
        <span class="story__actions">
          <button class="act" data-act="idea" aria-pressed="${isSaved}" title="Guardar como idea para post" aria-label="Guardar como idea para post">${ICON.idea}</button>
          <button class="act" data-act="read" aria-pressed="${isRead}" title="Marcar como leído" aria-label="Marcar como leído">${ICON.read}</button>
          <a class="act" href="${esc(it.u)}" target="_blank" rel="noopener" title="Ir a la fuente" aria-label="Ir a la fuente">${ICON.out}</a>
        </span>
      </div>
    </article>`;
  }

  function byId(id) {
    const pools = [state.latest?.items || [], ...Object.values(state.archive).map((a) => a.items || [])];
    for (const p of pools) { const f = p.find((x) => x.id === id); if (f) return f; }
    return saved[id] || null;
  }

  // ---------- vistas ----------
  function viewHoy() {
    const items = state.latest.items;
    if (!items.length) return emptyState();
    const recent = items.filter((i) => i.d && (Date.now() - new Date(i.d)) < 3 * 864e5);
    const pool = recent.length >= 5 ? recent : items;
    const [lead, ...rest] = pool;
    const top4 = rest.slice(0, 4);
    const counts = Object.keys(AXES).map((k) => [k, items.filter((i) => i.axes?.includes(k)).length]);
    const max = Math.max(1, ...counts.map((c) => c[1]));
    const reg = Object.fromEntries(Object.keys(REGIONS).map((r) => [r, items.filter((i) => i.region === r).length]));
    const hitos = (state.reg?.peru || []).slice().reverse().slice(0, 4);
    return `<div class="today">
      <section aria-labelledby="hoy-title">
        <p class="kicker" id="hoy-title">Hoy en 5 minutos</p>
        <div class="lead">${story(lead, { areas: true })}</div>
        <div class="grid2">${top4.map((i) => story(i, { extract: false, areas: false })).join('')}</div>
        <p style="margin-top:24px"><a class="btn btn--ghost" href="#/noticias">Ver todas las noticias</a></p>
      </section>
      <aside class="rail" aria-label="Panorama">
        <div class="card">
          <h3>Ley 31814 y su marco</h3>
          <p class="sub">Hitos verificados de la regulación peruana de IA.</p>
          <ul class="timeline">${hitos.map(hitoMini).join('')}</ul>
          <a href="#/regulacion" style="font-size:13px;color:var(--bronze)">Ver la línea completa →</a>
        </div>
        <div class="card">
          <h3>Panorama de la quincena</h3>
          <p class="sub">${items.length} notas relevantes de los últimos 14 días.</p>
          <div class="bars">${counts.map(([k, n]) => `<a class="bar__row" href="#/noticias?axis=${k}" style="--axis-color:var(--ax-${k})"><span>${AXES[k]}</span><span class="bar__n">${n}</span><span class="bar__track"><span class="bar__fill" style="display:block;width:${Math.round(n / max * 100)}%"></span></span></a>`).join('')}</div>
        </div>
        <div class="card">
          <h3>Por región</h3>
          <div class="regions">${Object.entries(REGIONS).map(([k, v]) => `<a href="#/noticias?region=${k}"><b>${reg[k]}</b><span>${v}</span></a>`).join('')}</div>
        </div>
      </aside>
    </div>`;
  }

  function hitoMini(h) {
    const d = daysFrom(h.fecha);
    const when = h.fecha_aprox ? fmtDate(h.fecha + 'T12:00:00-05:00', { month: 'short', year: 'numeric' }) : fmtDate(h.fecha + 'T12:00:00-05:00');
    const rel = d < 0 ? `en ${-d} días` : (h.fecha_aprox ? '' : `hace ${d} días`);
    return `<li><div class="date">${esc(when)}</div><div class="ttl">${esc(h.titulo)}</div><div class="ago">${esc(rel)}</div></li>`;
  }

  function parseQuery() {
    const q = location.hash.split('?')[1] || '';
    return Object.fromEntries(new URLSearchParams(q));
  }

  function viewNoticias() {
    const q = parseQuery();
    const f = state.filters;
    f.axis = q.axis || ''; f.region = q.region || ''; f.type = q.type || '';
    const items = state.latest.items.filter((i) =>
      (!f.axis || i.axes?.includes(f.axis)) && (!f.region || i.region === f.region) && (!f.type || i.type === f.type));
    const sorted = (q.sort === 'fecha') ? items.slice().sort((a, b) => (b.d || '').localeCompare(a.d || '')) : items;
    const chips = (key, dict) => `<button class="chip" data-f="${key}" data-v="" aria-pressed="${!f[key]}">Todos</button>` +
      Object.entries(dict).map(([k, v]) => `<button class="chip" data-f="${key}" data-v="${k}" aria-pressed="${f[key] === k}">${v}</button>`).join('');
    return `<p class="kicker">Noticias</p>
      <h1 class="section-title">Todo lo relevante, ordenado por importancia</h1>
      <p class="section-sub">Primero lo que más pesa para quien dirige: normas, estudios y casos del Perú y la región. Filtra por eje, región o tipo.</p>
      <div class="filters" role="group" aria-label="Filtros">
        <div class="filters__row"><span class="filters__label">Eje</span>${chips('axis', AXES)}</div>
        <div class="filters__row"><span class="filters__label">Región</span>${chips('region', REGIONS)}</div>
        <div class="filters__row"><span class="filters__label">Tipo</span>${chips('type', TYPES)}</div>
      </div>
      <div class="toolbar"><p class="count" style="margin:0">${sorted.length} notas</p>
        <select id="sortSel" aria-label="Ordenar"><option value="">Por relevancia</option><option value="fecha" ${q.sort === 'fecha' ? 'selected' : ''}>Más recientes</option></select></div>
      <div class="list">${sorted.length ? sorted.map((i) => story(i)).join('') : '<div class="empty"><b>Nada con esos filtros</b>Prueba con otra combinación.</div>'}</div>`;
  }

  function viewRegulacion() {
    const hitos = state.reg?.peru || [];
    const regItems = state.latest.items.filter((i) => i.axes?.includes('regulacion')).slice(0, 25);
    return `<p class="kicker">Regulación</p>
      <h1 class="section-title">El marco de la IA en el Perú y el mundo</h1>
      <p class="section-sub">A la izquierda, los hitos verificados de la regulación peruana, cada uno con su fuente. A la derecha, lo último en normas y regulación de IA en el Perú, la región y el mundo.</p>
      <div class="reg">
        <section aria-label="Hitos del Perú">
          <ul class="timeline">${hitos.map((h) => {
            const when = h.fecha_aprox ? fmtDate(h.fecha + 'T12:00:00-05:00', { month: 'long', year: 'numeric' }) : fmtDate(h.fecha + 'T12:00:00-05:00', { day: 'numeric', month: 'long', year: 'numeric' });
            return `<li><div class="date">${esc(when)} · ${esc(h.tipo)}</div><div class="ttl">${esc(h.titulo)}</div><p>${esc(h.detalle)}</p><a href="${esc(h.url)}" target="_blank" rel="noopener">Fuente: ${esc(h.fuente)} →</a></li>`;
          }).join('')}</ul>
          <p class="count">Hitos revisados al ${esc(fmtDate((state.reg?.revisado || '') + 'T12:00:00-05:00', { day: 'numeric', month: 'long', year: 'numeric' }))}.</p>
        </section>
        <section aria-label="Últimas noticias regulatorias">
          <h2 class="section-title" style="font-size:22px">Lo último en regulación</h2>
          <div class="list">${regItems.map((i) => story(i, { areas: false })).join('') || '<div class="empty">Sin novedades regulatorias en los últimos 14 días.</div>'}</div>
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
      <div class="week">${w.items.map((i) => story(i)).join('')}</div>`;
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
    const monthName = (m) => new Date(m + '-15T12:00:00-05:00').toLocaleDateString('es-PE', { month: 'long', year: 'numeric' });
    return `<p class="kicker">Archivo</p>
      <h1 class="section-title">Todo lo publicado, mes a mes</h1>
      <p class="section-sub">Nada se borra: cada nota queda guardada con su fuente y su fecha.</p>
      <div class="toolbar">
        <select id="monthSel" aria-label="Mes">${state.months.map((m) => `<option value="${m}" ${m === month ? 'selected' : ''}>${monthName(m)}</option>`).join('')}</select>
        <input class="input" id="archQ" type="search" placeholder="Buscar en este mes" value="${esc(q.q || '')}" aria-label="Buscar en el archivo">
      </div>
      <p class="count">${filtered.length} notas${filtered.length > 200 ? ' · se muestran las 200 más recientes; usa el buscador para encontrar el resto' : ''}</p>
      <div class="list">${filtered.slice(0, 200).map((i) => story(i, { areas: false })).join('') || '<div class="empty"><b>Sin resultados</b></div>'}</div>`;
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
      <div class="list">${list.length ? list.map((i) => story(i, { areas: false })).join('') : '<div class="empty"><b>Aún no hay ideas guardadas</b>Toca la bombilla en cualquier noticia para guardarla aquí.</div>'}</div>`;
  }

  function emptyState() {
    return `<div class="empty"><b>La primera edición se está preparando</b>El observatorio se actualiza seis veces al día. Vuelve en unos minutos.</div>`;
  }

  // ---------- enrutador ----------
  const ROUTES = { hoy: viewHoy, noticias: viewNoticias, regulacion: viewRegulacion, semana: viewSemana, archivo: viewArchivo, ideas: viewIdeas };
  async function render() {
    const route = (location.hash.replace(/^#\//, '').split('?')[0]) || 'hoy';
    const fn = ROUTES[route] || viewHoy;
    document.querySelectorAll('.tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.route === route ? 'page' : 'false'));
    main.innerHTML = await fn();
    document.title = (route === 'hoy' ? '' : (document.querySelector(`.tabs a[data-route="${route}"]`)?.firstChild?.textContent.trim() + ' · ')) + 'Observatorio de IA · Roberth Matos Escobar';
    updateIdeasBadge();
  }

  function updateIdeasBadge() {
    const n = Object.keys(saved).length; const b = $('#ideasCount');
    b.hidden = !n; b.textContent = n;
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
    if (open) { read.add(open.dataset.open); store.set('read', [...read].slice(-800)); }
    const chip = e.target.closest('.chip');
    if (chip) { state.filters[chip.dataset.f] = chip.dataset.v; const p = new URLSearchParams(); Object.entries(state.filters).forEach(([k, v]) => v && p.set(k, v)); const target = '#/noticias' + (p.toString() ? '?' + p : ''); if (location.hash === target) render(); else location.hash = target; }
    if (e.target.closest('#copyWeek')) { copy(weekDraft(), 'Borrador copiado'); }
    if (e.target.closest('#copyIdeas')) {
      const txt = Object.values(saved).map((i, n) => `${n + 1}. ${i.t} (${i.f}, ${fmtDate(i.d)})\n   ${i.u}`).join('\n');
      copy('Ideas para LinkedIn\n\n' + txt, 'Lista copiada');
    }
    if (e.target.closest('#clearIdeas') && confirm('¿Vaciar todas tus ideas guardadas?')) { saved = {}; store.set('ideas', saved); render(); }
  });
  document.addEventListener('change', (e) => {
    if (e.target.id === 'sortSel') { const q = parseQuery(); q.sort = e.target.value; Object.entries(state.filters).forEach(([k, v]) => { if (v) q[k] = v; }); const p = new URLSearchParams(Object.entries(q).filter(([, v]) => v)); location.hash = '#/noticias?' + p; }
    if (e.target.id === 'monthSel') location.hash = '#/archivo?m=' + e.target.value;
  });
  let archT;
  document.addEventListener('input', (e) => {
    if (e.target.id === 'archQ') { clearTimeout(archT); archT = setTimeout(() => { const q = parseQuery(); q.q = e.target.value; location.hash = '#/archivo?' + new URLSearchParams(Object.entries(q).filter(([, v]) => v)); }, 400); }
    if (e.target.id === 'searchInput') runSearch(e.target.value);
  });
  async function copy(text, msg) {
    try { await navigator.clipboard.writeText(text); toast(msg); }
    catch (e) { const ta = document.createElement('textarea'); ta.value = text; document.body.appendChild(ta); ta.select(); document.execCommand('copy'); ta.remove(); toast(msg); }
  }

  // ---------- búsqueda ----------
  const search = $('#search'); const sInput = $('#searchInput');
  function openSearch() { search.hidden = false; sInput.value = ''; $('#searchResults').innerHTML = '<p class="count" style="padding-top:10px">Escribe al menos 3 letras. Busca en las notas de los últimos 14 días y en el mes que tengas abierto en el archivo.</p>'; setTimeout(() => sInput.focus(), 10); }
  function closeSearch() { search.hidden = true; }
  function runSearch(q) {
    q = q.trim().toLowerCase(); const out = $('#searchResults');
    if (q.length < 3) return;
    const pool = [...(state.latest?.items || []), ...Object.values(state.archive).flatMap((a) => a.items || [])];
    const seen = new Set(); const res = [];
    for (const i of pool) { if (seen.has(i.id)) continue; seen.add(i.id); if ((i.t + ' ' + (i.s || '') + ' ' + i.f).toLowerCase().includes(q)) res.push(i); if (res.length >= 30) break; }
    out.innerHTML = res.length ? res.map((i) => story(i, { extract: false, areas: false })).join('') : '<div class="empty"><b>Sin resultados</b>Prueba con otra palabra.</div>';
  }
  $('#btnSearch').addEventListener('click', openSearch);
  search.addEventListener('click', (e) => { if (e.target === search) closeSearch(); });
  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); openSearch(); }
    else if (e.key === '/' && !/input|textarea|select/i.test(document.activeElement.tagName)) { e.preventDefault(); openSearch(); }
    else if (e.key === 'Escape' && !search.hidden) closeSearch();
  });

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
    const today = new Date().toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'America/Lima' });
    $('#editionDate').textContent = today.charAt(0).toUpperCase() + today.slice(1);
    if (state.latest.updated) {
      const s = state.status;
      $('#editionMeta').textContent = `Actualizado ${fmtTime(state.latest.updated)} · ${state.latest.count} notas${s ? ` de ${s.sources_ok} fuentes activas` : ''}`;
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
