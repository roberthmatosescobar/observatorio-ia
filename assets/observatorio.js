import {edition as editorialEdition, references} from './pulso.js';
  const regions = {
    PE: 'Perú', LATAM: 'América Latina', US: 'Norteamérica', ASIA: 'Asia', EU: 'Europa', AF: 'África', OC: 'Oceanía', WORLD: 'Global'
  };
  const geography = [
    ['PE', /\b(peru|peruvian|peruano\w*|lima)\b/],
    ['LATAM', /\b(latam|latin america|america latina|brasil|brazil|mexico|chile|colombia|argentina|ecuador|uruguay|bolivia|costa rica)\b/],
    ['US', /\b(estados unidos|ee\.?\s*uu|united states|u\.s\.|canada|canadiense|canadian|us-based|washington|white house|silicon valley)\b/],
    ['ASIA', /\b(asia|china|chinese|japon|japan|corea|korea|india|singapur|singapore|taiwan|vietnam|indonesia|malasia|malaysia)\b/],
    ['EU', /\b(europa|europe\w*|ue|eu|united kingdom|reino unido|alemania|germany|francia|france|espana|spain|bruselas|brussels|italia|italy|netherlands)\b/]
    ,['AF', /\b(africa|africanw*|kenya|nigeria|sudafrica|south africa|egipto|egypt|ruanda|rwanda|marruecos|morocco)\b/],
    ['OC', /\b(oceania|australia|australianw*|new zealand|nueva zelanda)\b/]
  ];
  const themes = {
    modelos: 'Modelos', investigacion: 'Investigación', negocios: 'Negocios', regulacion: 'Regulación', riesgos: 'Riesgos e incidentes'
  };
  const release = /\b(lanza\w*|estrena\w*|presenta\w*|launch\w*|releas\w*|introduc\w*|nuevo modelo|new model|now available|ya esta disponible|beta|preview)\b/;
  const products = /\b(model\w*|chatgpt|claude|gemini|copilot|notebooklm|perplexity|deepseek|agente\w*|agent\w*|gpt\S*|api|tool\w*|herramienta\w*)\b/;

  function zone(item, d) {
    const {fold}=d;
    if (item.region === 'PE' || item.region === 'LATAM') return item.region;
    const title = fold(item.t);
    const extract = fold(item.s);
    return (geography.find(([,pattern])=>pattern.test(title)) ||
      geography.find(([,pattern])=>pattern.test(extract)))?.[0] || d.sourceZones?.[item.src] || 'WORLD';
  }

  function topic(item, fold) {
    const title=fold(item.t);
    if (/\b(incidente\w*|breach|fraude|fraud|vulnerabil\w*|riesgo\w*|risk|outage|fallo\w*)\b/.test(title)) return 'riesgos';
    if (item.type==='norma' || item.axes?.[0]==='regulacion') return 'regulacion';
    if (item.type==='estudio') return 'investigacion';
    if (products.test(title) && (item.axes?.includes('herramientas') || release.test(title))) return 'modelos';
    return 'negocios';
  }

  function age(item, d) {
    const time=Date.parse(item.d);
    const ref=Math.max(Date.now(),Date.parse(d.state.latest.updated)||0);
    return Number.isFinite(time) ? (ref-time)/36e5 : Infinity;
  }

  function fresh(d,hours) {
    return d.items.filter(item=> {
      const elapsed=age(item,d);
      return elapsed>=0 && elapsed<=hours;
    })
      .sort((a,b)=>Number(b.region==='PE' && b.type==='norma')-Number(a.region==='PE' && a.type==='norma') ||
        Number(d.isMine(b))-Number(d.isMine(a)) || (b.score||0)-(a.score||0) || Date.parse(b.d)-Date.parse(a.d));
  }

  const safeUrl = value=>/^https?:\/\//i.test(value||'') ? value : '';
  const page = (title,sub)=>`<header class="dash-heading"><div><h1>${title}</h1>${sub?`<p>${sub}</p>`:''}</div></header>`;
  const empty = label=>`<p class="empty">${label}</p>`;
  const action = (label,href)=>`<a class="btn btn--ghost" href="${href}">${label}</a>`;
  const tabs = (base, values, selected, key='vista')=>`<nav class="stage-tabs" aria-label="Filtros">${values.map(([value,label])=>`<a href="${base}${base.includes('?')?'&amp;':'?'}${key}=${value}" aria-current="${value===selected?'page':'false'}">${label}</a>`).join('')}</nav>`;
  const noteLink = (item,d)=>d.esc(d.storyLink(item));
  const primary = (d,item)=>d.editorial?.[item.id]?.title || item.t;
  const hint = (d,item)=>d.editorial?.[item.id]?.impact || d.guide(item)[0] || '';

  function note(item,d) {
    const {esc}=d, editorial=d.editorial?.[item.id];
    const related=(item.also||[]).filter(row=>safeUrl(row.u));
    const independent=related.filter(row=>row.f && row.f!==item.f);
    const sourceKind=/empresa|proveedor/i.test(item.trust||'')?'Anuncio del proveedor':editorial?'Revisión editorial':'Cobertura de fuente';
    const cases=d.stage.cases||[];
    const skills=[['facturas',/\b(factura\w*|invoice\w*|ocr)\b/],['contratos',/\b(contrato\w*|contract\w*|clausula\w*)\b/],['reuniones',/\b(reunion\w*|meeting\w*)\b/]];
    const match=skills.find(([,pattern])=>pattern.test(d.fold(item.t+' '+(item.s||''))))?.[0];
    const practical=cases.find(row=>row.id===match);
    return `<article class="dash-card stage-note">
      <p class="stage-meta">${esc(regions[zone(item,d)])} · ${esc(themes[topic(item,d.fold)])} · ${esc(d.fmtDay(d.dayKey(item.d),{day:'numeric',month:'short'}))} · ${sourceKind}</p>
      <h2><a href="${noteLink(item,d)}">${esc(primary(d,item))}</a></h2>
      ${editorial?.summary?`<p>${esc(editorial.summary)}</p>`:(item.s?`<p class="stage-context">${esc(item.s)}</p>`:'<p class="stage-meta">Sin resumen del medio</p>')}
      ${hint(d,item)?`<p class="stage-context"><strong>Qué revisar</strong> ${esc(hint(d,item))}</p>`:''}
      ${d.readingLinks(item)}
      <p class="stage-meta"><a href="${esc(safeUrl(item.u)||'#')}" target="_blank" rel="noopener noreferrer">${esc(item.f)} ↗</a>${independent.length?` · ${independent.length} coberturas adicionales en la ficha`:''}</p>${saveButton('noticia',primary(d,item),item.u,d)}
      ${practical?`<a class="btn btn--ghost stage-save" href="#/ia-aplicada?caso=${practical.id}">Ver caso práctico</a>`:''}
      ${[...(item.temas||[]),...(item.ent||[])].slice(0,2).map(id=>{const def=[...(d.defs.temas||[]),...(d.defs.entidades||[])].find(row=>row.id===id);return def?followButton('tag:'+id,def.nombre,d):'';}).join('')}
    </article>`;
  }

  function sourceLibrary(d) {
    const referencesByGroup = new Map((d.stage.references || []).map(([id,label,rows]) => [id,[id,label,[...rows]]]));
    for (const [id,label,rows] of references) {
      if (referencesByGroup.has(id)) referencesByGroup.get(id)[2].push(...rows);
      else referencesByGroup.set(id,[id,label,rows]);
    }
    d = {...d,stage:{...d.stage,references:[...referencesByGroup.values()]}};
    const groups=d.stage.references||[];
    const selected=groups.find(([id])=>id===d.query.grupo);
    const query=String(d.query.q||'').trim().slice(0,100);
    const searchTerms=d.fold(query).split(/\s+/).filter(Boolean);
    const onlyFollowed=d.query.seguidas==='1';
    const followed=stored('obs:seguimiento',{});
    const monitored=new Set(d.sources.map(source=>source.id));
    const visible=(selected?[selected]:groups).map(([id,label,rows])=>[id,label,rows.filter(([name,url,detail,sourceId])=>{
      const searchable=d.fold([name,url,detail,label].join(' '));
      return searchTerms.every(term=>searchable.includes(term)) && (!onlyFollowed || (sourceId && Object.hasOwn(followed,'fuente:'+sourceId)));
    })]).filter(([, , rows])=>rows.length);
    const count=visible.reduce((total,[, , rows])=>total+rows.length,0);
    return page('Fuentes y lecturas')+
      `<form class="source-search" data-source-search role="search" aria-label="Buscar en el catálogo de fuentes">
        <label>Buscar fuente<input class="input" type="search" name="q" maxlength="100" value="${d.esc(query)}" placeholder="Ej. Chile, IA en español, MIT"></label>
        <label>Categoría<select class="input" name="grupo"><option value="">Todas las categorías</option>${groups.map(([id,label])=>`<option value="${d.esc(id)}" ${selected?.[0]===id?'selected':''}>${d.esc(label)}</option>`).join('')}</select></label>
        <label class="source-followed"><input type="checkbox" name="seguidas" value="1" ${onlyFollowed?'checked':''}> Solo las que sigo</label>
        <button class="btn" type="submit">Buscar</button>
        ${query||selected||onlyFollowed?'<a href="#/lecturas">Limpiar filtros</a>':''}
      </form><p class="stage-meta" role="status">${count} ${count===1?'fuente':'fuentes'}</p>`+
      (count?visible.map(([,label,rows])=>`<section class="source-section"><h2>${d.esc(label)}</h2><div class="source-library">
        ${rows.map(([name,url,detail,sourceId])=>`<article class="dash-card source-card">
          <h3><a href="${d.esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${d.esc(name)} ↗</a></h3>
          <p>${d.esc(detail)}</p>
          ${monitored.has(sourceId)?followButton('fuente:'+sourceId,name,d):''}
        </article>`).join('')}
      </div></section>`).join(''):empty(onlyFollowed?'No hay fuentes seguidas que coincidan. Revisa los filtros o abre el catálogo para seguir una fuente.':'No encontramos fuentes con esos filtros. Prueba otro término o categoría.'));
  }

  function quickNews(rows,d) {
    return `<ol class="quick-news">${rows.slice(0,5).map(item=>{
      const editorial=d.editorial?.[item.id];
      const impact=editorial?.impact;
      const text=editorial?.summary || item.s;
      const short=text && (text.length<=245?text:text.slice(0,245).replace(/\s+\S*$/,'')+'…');
      return `<li class="dash-card">
        <p class="stage-meta">${d.esc(themes[topic(item,d.fold)])} · ${d.esc(item.f)}
          ${item.trust?.includes('fuente primaria')?' · Anuncio del proveedor':''}</p>
        <h2><a href="${noteLink(item,d)}">${d.esc(primary(d,item))}</a></h2>
        ${short?`<p>${d.esc(short)}</p>`:''}
        ${impact?`<p class="quick-impact"><strong>Por qué importa</strong> ${d.esc(impact)}</p>`:''}
        ${d.readingLinks(item)}
      </li>`;
    }).join('')}</ol>`;
  }

  function news(d) {
    const q=d.query, view=['hoy','semana','visita','siguiendo'].includes(q.vista)?q.vista:'hoy', region=Object.hasOwn(regions,q.region)?q.region:'', category=Object.hasOwn(themes,q.tema)?q.tema:'';
    const followed=stored('obs:seguimiento',{});
    const quick=q.formato==='rapido';
    const expanded=q.lista==='completa';
    const format=quick?'&amp;formato=rapido':'';
    const windowTabs='#/noticias'+[region&&'region='+region,category&&'tema='+category,quick&&'formato=rapido'].filter(Boolean).reduce((url,part)=>url+(url?'&amp;':'?')+part,'');
    const base=fresh(d,view==='hoy'?24:view==='visita'?336:168);
    const rows=base.filter(item=>(view!=='visita'||d.isNew(item)) &&
      (view!=='siguiendo'||d.isMine(item)||Object.keys(followed).some(key=>key.startsWith('fuente:')?key.slice(7)===item.src:key.startsWith('tag:')?[...(item.temas||[]),...(item.ent||[])].includes(key.slice(4)):d.fold(item.t).includes(d.fold(followed[key])))) &&
      (!region||zone(item,d)===region) &&
      (!category||topic(item,d.fold)===category));
    const url=(nextRegion,nextCategory)=>`#/noticias?vista=${view}${nextRegion?`&amp;region=${nextRegion}`:''}${nextCategory?`&amp;tema=${nextCategory}`:''}${format}`;
    const formatUrl=`#/noticias?vista=${view}${region?`&amp;region=${region}`:''}${category?`&amp;tema=${category}`:''}`;
    return page('Noticias clave','Novedades de IA con contexto empresarial y acceso a las fuentes.')+
      `<nav class="stage-tabs" aria-label="Formato de lectura"><a href="${formatUrl}" aria-current="${!quick?'page':'false'}">En detalle</a><a href="${formatUrl}&amp;formato=rapido" aria-current="${quick?'page':'false'}">Lectura rápida</a><a href="#/lecturas">Fuentes y lecturas</a></nav>`+
      tabs(windowTabs,[['hoy','Últimas 24 horas'],['semana','Últimos 7 días'],['visita','Desde mi última visita'],['siguiendo','Siguiendo']],view)+
      `<div class="stage-filter" aria-label="Regiones"><a aria-current="${region?'false':'page'}" href="${url('',category)}">Todas las regiones</a>${Object.entries(regions).map(([id,label])=>`<a aria-current="${region===id?'page':'false'}" href="${url(id,category)}">${label}</a>`).join('')}</div>
      <div class="stage-filter" aria-label="Temas"><a aria-current="${category?'false':'page'}" href="${url(region,'')}">Todos los temas</a>${Object.entries(themes).map(([id,label])=>`<a aria-current="${category===id?'page':'false'}" href="${url(region,id)}">${label}</a>`).join('')}</div>
      <p class="stage-meta">${quick?`${Math.min(rows.length,5)} de `:''}${rows.length} novedades · ${rows.filter(i=>d.editorial?.[i.id]).length} con revisión editorial</p>`+
      (rows.length?(quick?quickNews(rows,d):`<div class="stage-stack">${(expanded?rows:rows.slice(0,10)).map(item=>note(item,d)).join('')}</div>`):empty(view==='visita'&&!d.hasPreviousVisit?'Las novedades aparecerán cuando vuelvas después de una actualización.':'Sin novedades que coincidan con esta selección.'))+
      `<p>${(!quick&&!expanded&&rows.length>10?action('Ver más',formatUrl+'&amp;lista=completa'):'') + ' ' + action('Filtrar todas las noticias','#/noticias?vista=archivo')} ${action('Abrir briefing','#/briefing')}</p>`;
  }

  function radar(d) {
    const pool=fresh(d,168);
    const ordered=Object.entries(regions).filter(([id])=>id!=='WORLD').map(([id,label])=>[id,label,pool.filter(i=>zone(i,d)===id)]).sort((a,b)=>b[2].length-a[2].length);
    return page('Radar global','Novedades de los últimos siete días por lugar del acontecimiento o cobertura regional de la fuente.')+
      `<div class="module-grid">${ordered.map(([id,label,list])=>{
        const last=[...list].sort((a,b)=>Date.parse(b.d)-Date.parse(a.d))[0];
        return `<section class="dash-card"><h2>${label}</h2><p class="stage-meta">${last?`Última novedad · ${d.esc(d.fmtDay(d.dayKey(last.d)))}`:'Sin novedades identificadas'}</p>${list.length?`<ul class="dash-lines">${list.slice(0,3).map(i=>`<li><a href="${noteLink(i,d)}">${d.esc(primary(d,i))}</a><p>${d.esc(i.f)}</p></li>`).join('')}</ul>`:''}<a class="card__link" href="#/noticias?vista=semana&amp;region=${id}">Ver cobertura →</a></section>`;
      }).join('')}</div>`;
  }

  function releases(d) {
    const type=d.query.vista==='actualizaciones'?'actualizaciones':'lanzamientos';
    const {live}=editorialEdition(d);
    const feed=(live?.models || []).filter(row=>row.type===type);
    const {esc}=d;
    const verified=(d.stage.releases||[]).filter(row=>row.type===type);
    return page('Modelos y herramientas','Lanzamientos, cambios de producto y acceso al directorio.')+
      tabs('#/herramientas',[['lanzamientos','Lanzamientos'],['actualizaciones','Actualizaciones'],['directorio','Directorio']],type)+
      `<h2 class="block-title">Catálogo automático</h2><p class="stage-meta">Anuncios recientes enlazados a su fuente primaria.</p>`+
      (feed.length?`<div class="module-grid">${feed.map(row=>`<article class="dash-card"><h3><a href="${esc(row.url)}" target="_blank" rel="noopener noreferrer">${esc(row.title)}</a></h3><p class="stage-meta">${esc(row.source)} · ${esc(d.fmtDay(d.dayKey(row.date)))}</p></article>`).join('')}</div>`:empty('Sin anuncios verificables en esta edición.'))+
      (verified.length?`<details><summary>Ver archivo de lanzamientos revisados</summary><div class="module-grid">${verified.map(row=>`<article class="dash-card stage-note"><p class="stage-meta">Anuncio del proveedor · ${d.esc(d.fmtDay(row.date))}</p><h2>${d.esc(row.name)}</h2><p>${d.esc(row.summary)}</p><p><strong>Para qué sirve</strong> ${d.esc(row.use)}</p><p><strong>Estado</strong> ${d.esc(row.status)}</p><p><strong>Precio</strong> ${d.esc(row.price||'Por confirmar')} · <strong>Perú</strong> ${d.esc(row.peru||'Por confirmar')}</p>${row.history?.length?`<details><summary>Evolución del lanzamiento</summary><ol>${row.history.map(([day,detail,url])=>`<li>${d.esc(d.fmtDay(day))} · <a href="${d.esc(safeUrl(url))}" target="_blank" rel="noopener noreferrer">${d.esc(detail)} ↗</a></li>`).join('')}</ol></details>`:''}<p class="stage-meta">Revisado el ${d.esc(d.fmtDay(row.checked))} · <a href="${d.esc(safeUrl(row.url))}" target="_blank" rel="noopener noreferrer">Anuncio original ↗</a></p>${row.caseId?`<a class="card__link" href="#/ia-aplicada?caso=${row.caseId}">Ver caso práctico →</a>`:''}${saveButton('herramienta',row.name,row.url,d)}${followButton('tool:'+row.name,row.name,d)}</article>`).join('')}</div></details>`:'');
  }

  function cases(d) {
    const areas=['Legal','Finanzas','Administración','Tecnología'];
    return page('IA aplicada a la empresa','Flujos para probar con datos de ejemplo y revisión humana.')+
      '<nav class="stage-tabs apply-start" aria-label="Recursos para aplicar IA"><a href="#/herramientas?vista=directorio">Buscar herramientas</a><a href="#/automatizacion">Ver automatizaciones</a><a href="#/comparador">Comparar modelos</a></nav>'+ 
      areas.map(area=>{
        const matching=(d.stage.cases||[]).filter(row=>row.area===area && (!d.query.caso||row.id===d.query.caso));
        return matching.length?`<section class="stage-case"><h2>${area}</h2><div class="module-grid">${matching.map(row=>`<article class="dash-card"><h3>${d.esc(row.title)}</h3><p>${d.esc(row.problem)}</p><ol>${row.steps.map(step=>`<li>${d.esc(step)}</li>`).join('')}</ol><p><strong>Herramientas</strong> ${d.esc(row.tools)}</p><p><strong>Control</strong> ${d.esc(row.control)}</p><p><strong>Métrica</strong> ${d.esc(row.metric)}</p></article>`).join('')}</div></section>`:'';
      }).join('')+(d.query.caso?`<p>${action('Ver todos los casos','#/ia-aplicada')}</p>`:'');
  }

  function saveButton(kind,title,url,d) {
    return safeUrl(url)?`<button class="btn btn--ghost stage-save" type="button" data-stage-save="${d.esc(kind)}" data-title="${d.esc(title)}" data-url="${d.esc(url)}">Guardar en Mis ideas</button>`:'';
  }

  function monday(iso,d) {
    const day=new Date(d.dayKey(iso)+'T12:00:00Z');
    day.setUTCDate(day.getUTCDate()-(day.getUTCDay()+6)%7);
    return day.toISOString().slice(0,10);
  }

  function bookCover([title,author,,,,cover], d, featured = false) {
    return `<span class="book-cover"><span class="book-cover__fallback" aria-hidden="true"><b>${d.esc(title)}</b><span>${d.esc(author)}</span></span>
      ${safeUrl(cover)?`<img src="${d.esc(cover)}" alt="" loading="${featured?'eager':'lazy'}" decoding="async">`:''}</span>`;
  }

  function books(d) {
    const now=monday(new Date().toISOString(),d), lists=d.stage.books||[];
    const chosen=lists.find(item=>item.week===d.query.semana&&item.week<=now) || lists.find(item=>item.week===now) ||
      [...lists].reverse().find(item=>item.week<=now);
    if(!chosen?.titles?.length) return page('El libro de la semana')+empty('La primera selección está en preparación.');
    const [featured,...others]=chosen.titles;
    const [title,author,description,,url]=featured;
    const {esc}=d;
    const resource=link=>safeUrl(link)?`<a href="${esc(link)}" target="_blank" rel="noopener noreferrer">Consultar el libro ↗</a>`:'';
    return page('El libro de la semana',chosen.week===now?`Semana del ${esc(d.fmtDay(chosen.week))}`:`Selección del ${esc(d.fmtDay(chosen.week))}`)+
      `<div class="stage-filter">${lists.filter(i=>i.week<=now).map(i=>`<a aria-current="${i.week===chosen.week?'page':'false'}" href="#/libros?semana=${i.week}">${esc(d.fmtDay(i.week,{day:'numeric',month:'short'}))}</a>`).join('')}</div>
      <article class="dash-card book-featured">
        ${bookCover(featured,d,true)}
        <div><h2>${esc(title)}</h2><p class="stage-meta">${esc(author)}</p><p>${esc(description)}</p>
        <div class="book-actions">${resource(url)}${saveButton('libro',title,url,d)}</div></div>
      </article>
      ${others.length?`<section class="book-library"><h2>Otras lecturas de la semana</h2>
        <div class="book-shelf">${others.map(book=>{
          const [name,writer,summary,application,link]=book;
          return `<details class="book-entry"><summary aria-label="Ver ficha de ${esc(name)}">${bookCover(book,d)}</summary>
            <div class="book-entry__details"><h3>${esc(name)}</h3><p class="stage-meta">${esc(writer)}</p><p>${esc(summary)}</p>
            <p><strong>Para aplicar</strong> ${esc(application)}</p><div class="book-actions">${resource(link)}${saveButton('libro',name,link,d)}</div></div>
          </details>`;
        }).join('')}</div></section>`:''}`;
  }

  function podcasts(d) {
    const {query:q}=d, list=d.stage.podcasts||[];
    const shown=list.filter(row=>(!q.region||row.region===q.region)&&(!q.idioma||row.language===q.idioma)&&(!q.enfoque||row.focus===q.enfoque));
    return page('Podcasts y YouTube','Voces y episodios para profundizar en IA desde distintas regiones.')+
      `<form class="stage-filter" data-stage-podcasts><label>Región <select name="region"><option value="">Todas</option>${Object.entries(regions).filter(([id])=>id!=='WORLD').map(([id,label])=>`<option value="${id}" ${q.region===id?'selected':''}>${label}</option>`).join('')}</select></label><label>Idioma <select name="idioma"><option value="">Todos</option>${[...new Set(list.map(i=>i.language))].map(i=>`<option value="${d.esc(i)}" ${q.idioma===i?'selected':''}>${d.esc(i)}</option>`).join('')}</select></label><label>Enfoque <select name="enfoque"><option value="">Todos</option>${[...new Set(list.map(i=>i.focus))].map(i=>`<option value="${d.esc(i)}" ${q.enfoque===i?'selected':''}>${d.esc(i)}</option>`).join('')}</select></label><button class="btn btn--ghost">Filtrar</button></form>`+
      (shown.length?`<div class="module-grid">${shown.map(row=>`<article class="dash-card"><p class="stage-meta">${regions[row.region]} · ${d.esc(row.language)} · ${d.esc(row.focus)}</p><h2>${d.esc(row.name)}</h2><p>${d.esc(row.description)}</p><p class="stage-filter">${[['Podcast',row.podcast],['YouTube',row.youtube]].filter(([,url])=>safeUrl(url)).map(([label,url])=>`<a href="${d.esc(url)}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('')}</p>${saveButton('fuente',row.name,row.podcast||row.youtube,d)}</article>`).join('')}</div>`:empty('Sin resultados para estos filtros.'));
  }

  function readIdeas() {
    try{const rows=JSON.parse(localStorage.getItem('obs:lectura')||'[]');return Array.isArray(rows)?rows:[];}catch{return [];}
  }
  function stored(key,fallback) {
    try{return JSON.parse(localStorage.getItem(key)||'null') || fallback;}catch{return fallback;}
  }
  function followButton(key,label,d) {
    const follows=Object.hasOwn(stored('obs:seguimiento',{}),key);
    return `<button type="button" class="btn btn--ghost stage-save" data-stage-follow="${d.esc(key)}" data-label="${d.esc(label)}" aria-pressed="${follows}">${follows?'Siguiendo':'Seguir'} ${d.esc(label)}</button>`;
  }
  function ideas(d) {
    const rows=readIdeas();
    return '<h2 class="block-title">Mi lectura para LinkedIn</h2><p>Guarda tu punto de vista junto a la fuente.</p>'+
      (rows.length?`<div class="stage-stack">${rows.map((row,index)=>`<article class="dash-card"><p class="stage-meta">${d.esc(row.kind)}</p><h2>${d.esc(row.title)}</h2><p><a href="${d.esc(safeUrl(row.url))}" target="_blank" rel="noopener noreferrer">Fuente ↗</a></p><form data-stage-idea="${index}" class="stage-idea">${[['learned','Qué aprendí'],['apply','Cómo lo aplicaría'],['verify','Qué falta comprobar']].map(([id,label])=>`<label>${label}<textarea name="${id}" rows="2" maxlength="2500">${d.esc(row[id]||'')}</textarea></label>`).join('')}<button class="btn btn--ghost">Guardar mi lectura</button><span role="status"></span></form></article>`).join('')}</div>`:empty('Guarda una noticia, herramienta, libro o podcast para escribir tu lectura.'));
  }

  function more() {
    const groups=[
      ['Ponerme al día',[['Lectura rápida','noticias-clave?formato=rapido'],['Radar global','radar'],['Boletín','boletin'],['Briefing ejecutivo','briefing']]],
      ['Tomar decisiones',[['Pulso semanal','pulso-semanal'],['Regulación','regulacion'],['Plazos de IA en Perú','regulacion?tab=fechas'],['Mercado','mercado'],['Tendencias','tendencias'],['Informes','informe']]],
      ['Aplicar IA en mi trabajo',[['Casos prácticos','ia-aplicada'],['Modelos y lanzamientos','herramientas'],['Directorio de herramientas','herramientas?vista=directorio'],['Comparador de modelos','comparador'],['Automatización','automatizacion'],['CAENE Intelligence','caene'],['Beneficios educativos','beneficios']]],
      ['Profundizar y guardar',[['Fuentes y lecturas','lecturas'],['Librero semanal','libros'],['Podcasts y YouTube','podcasts'],['Investigación','estudios'],['Archivo','archivo'],['Glosario','glosario'],['Ideas para LinkedIn','ideas']]],
      ['Personalizar mi lectura',[['Temas y empresas que sigo','temas'],['Alertas en el celular','alertas'],['Preferencias','preferencias'],['Método y fuentes','metodo']]]
    ];
    return page('Explorar')+`<div class="module-grid stage-more">${groups.map(([title,links])=>`<section class="dash-card"><h2>${title}</h2><ul>${links.map(([label,path])=>`<li><a href="#/${path}">${label}</a></li>`).join('')}</ul></section>`).join('')}</div>`;
  }

  function home(d, coverage, icon) {
    const {esc,state}=d;
    const freshItems=fresh(d,24);
    const edition=editorialEdition(d);
    const detected=edition.live?.models?.filter(row=>row.type==='lanzamientos') || [];
    const generated=edition.live?.highlights || [];
    const reviewedById=new Map((edition.current?.items||[]).map(row=>[row.id,row]));
    const now=d.today();
    const warning=d.deadlines.filter(item=>item.jur==='Perú' && item.fecha>=now &&
      Date.parse(item.fecha)-Date.parse(now)<=30*864e5).sort((a,b)=>a.fecha.localeCompare(b.fecha))[0];
    const week=fresh(d,168);
    const regional=Object.entries(regions).filter(([id])=>id!=='WORLD').map(([id,label])=>
      [id,label,week.filter(item=>zone(item,d)===id).length]).sort((a,b)=>b[2]-a[2]);
    const greatest=Math.max(1,...regional.map(([, ,count])=>count));
    const sourceCount=new Set(state.latest.items.map(item=>item.src).filter(Boolean)).size;
    const latest=generated.filter(row=>Date.now()-Date.parse(row.date)<24*36e5);
    const reviewed=latest.filter(row=>reviewedById.has(row.id)).length;
    const status=state.status;
    const stats=[
      ['Notas en 24 horas',freshItems.length,'news','cyan'],
      ['Fuentes que respondieron',status?.sources_total != null ? `${status.sources_ok}/${status.sources_total}`:'—','archive','mint'],
      ['Fuentes con notas',sourceCount,'grid','violet'],
      ['Destacadas con revisión',latest.length?`${reviewed}/${latest.length}`:'—','case','amber']
    ];
    const updated=state.latest.updated?`Actualizado ${esc(d.fmtDay(d.dayKey(state.latest.updated)))} · ${esc(d.fmtTime(state.latest.updated))} (Lima)`:'Primera edición en preparación';
    return `<div class="console-home">
      <header class="console-heading"><div><h1>Panorama ejecutivo</h1><p>${updated}</p></div><div class="console-heading__actions">${action('Lectura rápida','#/noticias?formato=rapido')}${action('Pulso semanal','#/pulso-semanal')}</div></header>
      ${warning?`<aside class="stage-warning"><strong>Calendario regulatorio</strong><p><a href="#/regulacion?tab=fechas&amp;plazo=${encodeURIComponent(d.eventKey(warning))}">${esc(warning.titulo)}</a> · ${esc(d.fmtDay(warning.fecha))}</p></aside>`:''}
      <div class="console-grid">
        <section class="dash-card console-news"><h2>${icon('news')} Noticias clave</h2><p class="dash-sub">Selección automática · Últimas 24 horas</p>
          ${latest.length?`<ol class="console-news__list">${latest.map(row=>{const review=reviewedById.get(row.id);const item=d.items.find(i=>i.id===row.id);return `<li><div><p class="stage-meta">${esc(row.source)} · ${esc(d.fmtDay(d.dayKey(row.date)))}</p><a href="${item?noteLink(item,d):esc(row.url)}">${esc(row.title)}</a>${review?`<p class="console-news__impact"><strong>Qué revisar</strong> ${esc(review.review)}</p>`:''}</div></li>`;}).join('')}</ol>`:empty('Sin destacadas verificables de las últimas 24 horas. Consulta la selección semanal.')}
          <a class="card__link" href="#/noticias">Todas las noticias clave →</a></section>
        <div class="console-priorities">
          <section class="dash-card"><h2>${icon('tool')} Nuevos modelos y herramientas</h2>
          ${detected.length?`<ul class="dash-lines">${detected.slice(0,3).map(row=>`<li><a href="${esc(row.url)}" target="_blank" rel="noopener noreferrer">${esc(row.title)}</a><p>${esc(row.source)} · ${esc(d.fmtDay(d.dayKey(row.date)))}</p></li>`).join('')}</ul>`:empty('Sin anuncios recientes de fuentes primarias.')}
          <a class="card__link" href="#/herramientas">Explorar lanzamientos →</a></section>
          <section class="dash-card"><h2>${icon('case')} IA aplicada a la empresa</h2><p>Casos de Legal, Finanzas, Administración y Tecnología.</p><a class="card__link" href="#/ia-aplicada">Ver casos prácticos →</a></section>
        </div>
        <section class="dash-kpis console-kpis" aria-label="Indicadores de la última edición">${stats.map(([label,value,glyph,color])=>`<div class="dash-kpi" style="--kpi-color:var(--intel-${color})"><span class="dash-kpi__icon">${icon(glyph)}</span><span>${label}</span><b>${value}</b></div>`).join('')}</section>
        <section class="dash-card console-distribution"><h2>${icon('chart')} Distribución de cobertura</h2><p class="dash-sub">Notas de la edición por eje principal</p>${coverage.distribution}</section>
        <section class="dash-card console-radar"><h2>${icon('trend')} Radar global</h2><p class="dash-sub">Notas identificadas en los últimos siete días</p>
          <ul class="console-region-list">${regional.map(([id,label,count])=>`<li><a href="#/noticias?vista=semana&amp;region=${id}"><span>${label}</span><b>${count}</b><i aria-hidden="true" style="--region-fill:${count/greatest*100}%"></i></a></li>`).join('')}</ul><a class="card__link" href="#/radar">Abrir Radar global →</a></section>
        ${coverage.activity}
        <section class="dash-card console-research"><h2>${icon('book')} Para profundizar</h2><ul><li><a href="#/libros">El libro de la semana</a></li><li><a href="#/podcasts?enfoque=Empresa">Podcasts sobre IA en empresas</a></li><li><a href="#/regulacion?tab=fechas">Calendario regulatorio de IA en Perú</a></li><li><a href="#/ideas">Mi lectura para LinkedIn</a></li></ul></section>
      </div>
    </div>`;
  }

  function openSave(kind,title,url) {
    if(!safeUrl(url))return;
    const rows=readIdeas();
    if(!rows.some(row=>row.url===url)){rows.unshift({kind,title,url});localStorage.setItem('obs:lectura',JSON.stringify(rows));}
  }

  function bind(host) {
    host.addEventListener('error', event => {
      if (event.target.matches?.('.book-cover img')) event.target.hidden = true;
    }, true);
    host.addEventListener('click',event=>{
      const follow=event.target.closest('[data-stage-follow]');
      if(follow){
        const state=stored('obs:seguimiento',{}), key=follow.dataset.stageFollow, label=follow.dataset.label;
        const next=!Object.hasOwn(state,key);
        if(next)state[key]=label;else delete state[key];
        try{
          localStorage.setItem('obs:seguimiento',JSON.stringify(state));
          host.querySelectorAll('[data-stage-follow]').forEach(button=>{if(button.dataset.stageFollow===key){button.setAttribute('aria-pressed',String(next));button.textContent=(next?'Siguiendo ':'Seguir ')+label;}});
        }catch{follow.textContent='No se pudo guardar el seguimiento';}
      }
      const button=event.target.closest('[data-stage-save]');
      if(button){
        try{openSave(button.dataset.stageSave,button.dataset.title,button.dataset.url);button.textContent='Guardado en Mis ideas';}
        catch{button.textContent='No se pudo guardar';}
      }
    });
    host.addEventListener('submit',event=>{
      const form=event.target;
      if(form.matches('[data-source-search]')){
        event.preventDefault();
        const params=new URLSearchParams([...new FormData(form)].map(([key,value])=>[key,value.trim()]).filter(([,value])=>value));
        location.hash='#/lecturas'+(params.size?'?'+params:'');
        return;
      }
      if(form.matches('[data-stage-idea]')){
        event.preventDefault();
        const rows=readIdeas(), row=rows[Number(form.dataset.stageIdea)];
        if(!row)return;
        try{Object.assign(row,Object.fromEntries(new FormData(form)));localStorage.setItem('obs:lectura',JSON.stringify(rows));form.querySelector('[role=status]').textContent='Lectura guardada.';}
        catch{form.querySelector('[role=status]').textContent='No se pudo guardar la lectura.';}
      }
      if(form.matches('[data-stage-podcasts]')){
        event.preventDefault();
        const query=new URLSearchParams([...new FormData(form)].filter(([,value])=>value));
        location.hash='#/podcasts'+(query.size?'?'+query:'');
      }
    });
  }

  function alerts(d) {
    const config=d.alertConfig||{}, base=config.ntfy_topic;
    const heading=page('Alertas en el celular','Elige los temas que quieres recibir en ntfy.');
    if(!/^[-_a-zA-Z0-9]{1,64}$/.test(base||'')) return heading+empty('La suscripción por tema no está disponible en esta edición.');
    const channels=[{id:'',nombre:'Alertas generales'},...(config.temas_notificacion||[])];
    return heading+`<p class="stage-context">En la app ntfy del iPhone, toca el botón de añadir y pega el nombre del tema. Si te suscribes al canal general y a uno temático, el mismo aviso puede llegar por ambos.</p><div class="module-grid">${channels.map(row=>{
      const topic=row.id?`${base}-${row.id}`:base;
      return `<article class="dash-card"><h2>${d.esc(row.nombre)}</h2><p><code>${d.esc(topic)}</code></p><a href="https://ntfy.sh/${encodeURIComponent(topic)}" target="_blank" rel="noopener noreferrer">Ver canal en ntfy ↗</a></article>`;
    }).join('')}</div><p class="stage-meta">Los seguimientos guardados en Noticias son de este navegador. Las alertas del teléfono dependen de los canales a los que te suscribas.</p>`;
  }

export {news, sourceLibrary, radar, cases, books, podcasts, ideas, more, alerts, home, releases, bind, tabs, openSave};
