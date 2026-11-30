/* Dashboard del Observatorio de IA */
(function dashboardModule() {
  'use strict';
  const groups = [
    ['Actualidad', [['hoy','Inicio','grid'],['noticias-clave','Noticias','news'],['pulso-semanal','Semana','book'],['radar','Radar global','chart']]],
    ['Trabajo', [['ia-aplicada','Aplicar','case'],['herramientas','Herramientas','tool'],['regulacion','Regulación','legal']]],
    ['Biblioteca', [['lecturas','Fuentes y lecturas','book'],['libros','Librero','book'],['ideas','Mis ideas','archive'],['mas','Explorar todo','grid']]]
  ];
  const paths = {
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    news:'M5 4h15v16H5zM8 8h9M8 12h9M8 16h5M2 7v13h3',
    tool:'M3 8 6 4h12l3 4-3 4H6zM4 16h16M6 20h12',
    legal:'M12 3v18M8 21h8M4 7h16M4 7l-3 7h6zM20 7l-3 7h6z',
    chart:'M3 21V3m0 18h18M7 17v-4m5 4V9m5 8V5',
    trend:'m2 18 7-7 4 4 8-9m-6 0h6v6',
    book:'M12 6c-3-3-7-3-10-2v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 2v14',
    case:'M3 7h18v13H3zM8 7V4h8v3M3 12h18',
    archive:'M3 4h18v5H3zM5 9v11h14V9m-10 4h6'
  };
  const captions = {
    empresas:['Empresas','#/noticias?axis=empresas'],regulacion:['Regulación','#/noticias?axis=regulacion'],
    herramientas:['Herramientas','#/noticias?axis=herramientas'],gobierno:['Gobierno y riesgo','#/noticias?axis=gobierno'],
    latam:['Latinoamérica','#/noticias?axis=latam']
  };
  const seriesColors = {
    empresas:'var(--intel-cyan)', regulacion:'var(--intel-violet)', herramientas:'var(--intel-mint)',
    gobierno:'var(--intel-amber)', latam:'var(--intel-blue)'
  };
  const catalog = [
    ['ChatGPT','Asistentes','Consultas y borradores','Gratis · Plus USD 20/mes','https://help.openai.com/es-419/articles/6950777-what-is-chatgpt-plus'],
    ['Claude','Asistentes','Lectura y redacción','Plan gratuito · planes pagos','https://claude.com/pricing'],
    ['Gemini','Asistentes','Conversación y productividad','Plan gratuito · precios por país','https://one.google.com/about/google-ai-plans/'],
    ['Microsoft Copilot','Productividad','Consultas y asistencia en Microsoft 365','Copilot gratuito · planes corporativos pagos','https://www.microsoft.com/en-us/copilot'],
    ['NotebookLM','Investigación','Consultas basadas en documentos','Modalidad gratuita con límites','https://notebooklm.google/plans'],
    ['Hugging Face','Investigación','Modelos, conjuntos de datos y demos','Acceso público · cómputo según plan','https://huggingface.co/pricing']
  ];
  const models = [
    ['GPT-5 mini',0.25,2,'https://developers.openai.com/api/docs/models/gpt-5-mini','https://artificialanalysis.ai/models/comparisons/gpt-5-mini-minimal-vs-gemini-2-5-flash-reasoning'],
    ['Gemini 2.5 Flash',0.30,2.50,'https://ai.google.dev/gemini-api/docs/pricing?hl=es','https://artificialanalysis.ai/models/comparisons/gpt-5-mini-minimal-vs-gemini-2-5-flash-reasoning'],
    ['Claude Haiku 4.5',1,5,'https://platform.claude.com/docs/en/about-claude/pricing','https://artificialanalysis.ai/models/comparisons/claude-4-5-haiku-reasoning-vs-gpt-5-mini-minimal']
  ];
  const benefits = [
    ['GitHub Student Developer Pack','Estudiantes elegibles con condición verificable. Las ofertas dependen del proveedor.','https://education.github.com/pack'],
    ['Microsoft 365 Educación','Acceso según la elegibilidad de la institución y el correo educativo.','https://www.microsoft.com/en/education/students'],
    ['Canva para Educación','Beneficio sujeto al tipo de institución y perfil educativo. Consulta las condiciones antes de solicitarlo.','https://www.canva.com/education/']
  ];
  const workflows = [
    ['Legal','Seguimiento de cambios normativos',['Registrar el enlace oficial y la fecha.','Clasificar el alcance y responsable.','Revisar el texto con Legal antes de comunicar una obligación.'],'Matriz de norma, área, responsable y fecha.'],
    ['Finanzas','Revisión de comprobantes',['Tomar comprobantes de una carpeta autorizada.','Extraer importe, moneda, fecha y proveedor a una hoja de revisión.','Validar discrepancias antes de registrar el comprobante.'],'Listado con observaciones y enlace al original.'],
    ['Administración','Seguimiento de compromisos de reunión',['Usar las notas aprobadas de la reunión.','Convertir cada acuerdo en una tarea con fecha y responsable.','Confirmar responsables y vencimientos antes de compartir.'],'Lista de tareas lista para revisión.'],
    ['Tecnología','Inventario de herramientas de IA',['Registrar sistemas, responsables y uso previsto.','Documentar permisos, datos tratados y proveedor.','Priorizar la revisión de los sistemas con acceso a datos sensibles.'],'Inventario revisable y lista de controles.']
  ];
  const opportunities = [
    ['CAENE Data','Seguir los estudios verificables sobre adopción de IA y preparar una lectura semanal para jóvenes y empresas.','investigación'],
    ['Red Universitaria CAENE','Cruzar los beneficios educativos publicados con los perfiles elegibles de cada universidad.','educación'],
    ['FRAD y ELE','Identificar casos empresariales y tendencias que puedan convertirse en preguntas para paneles.','empresas']
  ];
  const dollars = n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4}).format(n);
  const whole = n=>Number(n).toLocaleString('es-PE');
  const icon = name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const heading = (title, note='', aside='')=>`<header class="dash-heading"><div class="dash-lead"><h1>${title}</h1>${note?`<p>${note}</p>`:''}</div>${aside?`<span class="dash-stamp">${aside}</span>`:''}</header>`;
  const source = (url,label='Fuente oficial')=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;

  function mount(host) {
    host.innerHTML = `<details${matchMedia('(min-width:901px)').matches?' open':''}><summary>Menú del Observatorio</summary><div class="nav-groups">${groups.map(([title,entries])=>`<section><h2>${title}</h2>${entries.map(([id,label,icon])=>`<a href="#/${id}" data-dash-route="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[icon]}"/></svg>${label}</a>`).join('')}</section>`).join('')}</div></details>`;
    host.addEventListener('click', event => {
      if (event.target.closest('a') && matchMedia('(max-width:900px)').matches) host.querySelector('details').open = false;
    });
    const viewport = matchMedia('(min-width:901px)');
    viewport.addEventListener('change', event => { host.querySelector('details').open = event.matches; });
  }

  function editorialReading(item, d) {
    const curated = d.editorial?.[item.id];
    if (curated) return curated;
    const extract = (item.s || '').trim();
    const first = extract.split(/(?<=[.!?])\s+/u)[0];
    const spanish = extract && /\b(de|del|las|los|una|para|según|que)\b/iu.test(extract) && !d.isEnglish(extract);
    const passage = extract ? extract.split(/\s+/).slice(0,18).join(' ') : '';
    const direct = item.u && !/^https?:\/\/news\.google\.com\//i.test(item.u);
    return {
      title: item.t,
      summary: spanish && first.length <= 280 ? first : '',
      impact: d.guide(item)[0] || '',
      evidence: [{label:item.f,url:item.u,passage:direct?passage:'',direct}],
      fallback: true
    };
  }

  function evidenceList(reading, esc) {
    return `<ul class="brief-evidence">${reading.evidence.map(entry=>{
      if(!/^https?:\/\//i.test(entry.url||'')) return '';
      const url = entry.passage ? entry.url.split('#')[0]+'#:~:text='+encodeURIComponent(entry.passage).replace(/-/g,'%2D') : entry.url;
      const label=entry.passage?`Ver pasaje en ${entry.label}`:`Abrir publicación en ${entry.label}`;
      return `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></li>`;
    }).join('')}</ul>`;
  }

  function readingBody(item,d) {
    const {esc}=d;
    const reading=editorialReading(item,d);
    return `<div class="brief-reading">
      <div><h3>${reading.fallback?'Extracto en español':'Síntesis en español'}</h3>
        <p class="brief-extract">${reading.summary?esc(reading.summary):'La ficha aún no cuenta con una síntesis en español verificada.'}</p></div>
      ${reading.impact?`<div><h3>${reading.fallback?'Qué revisar en Perú · guía por tema':'Impacto para empresas en Perú'}</h3><p>${esc(reading.impact)}</p></div>`:''}
      <div><h3>Evidencia</h3>${evidenceList(reading,esc)}</div>
    </div>`;
  }

  function selectBrief(items, editionDay, d) {
    const dayItems = items.filter(item=>item.d && d.dayKey(item.d)===editionDay &&
      !/\b(navidad|regal[oa]s?|romantic[oa]s?|pareja|p[aá]nico por la ia)\b/iu.test(item.t));
    const peruvianRule = item=>Number(item.region==='PE' && item.type==='norma');
    return dayItems.sort((a,b)=>peruvianRule(b)-peruvianRule(a)||Number(d.isMine(b))-Number(d.isMine(a))||(b.score||0)-(a.score||0)||Date.parse(b.d)-Date.parse(a.d)).slice(0,10);
  }

  function coveragePanel(counts,total) {
    if (!total) return '<p>La cobertura se mostrará con la primera edición.</p>';
    let start = 0;
    const colors = counts.filter(([,n])=>n>0).map(([key,n])=>{
      const end=start+n/total*100;
      const stop=`${seriesColors[key]} ${start}% ${end}%`;
      start=end;
      return stop;
    });
    const ring = `<div class="dash-ring" aria-hidden="true" style="--ring-palette:conic-gradient(${colors.join(',')})"><div><strong>${whole(total)}</strong><span>notas</span></div></div>`;
    const list = `<ul class="dash-bars">${counts.map(([key,n])=>{
      const percent=n/total*100;
      return `<li><a href="${captions[key][1]}" style="--series-color:${seriesColors[key]}"><span class="dash-row"><span><i aria-hidden="true"></i>${captions[key][0]}</span><b>${percent.toLocaleString('es-PE',{maximumFractionDigits:1})}%</b></span></a></li>`;
    }).join('')}</ul>`;
    return `<div class="dash-coverage">${ring}${list}</div>`;
  }

  function activityPanel(d) {
    const trend=d.trends;
    const weeks=(trend?.semanas||[]).map((day,index)=>({day,count:trend.total?.[index]}))
      .filter(w=>Number.isFinite(w.count)).slice(-5);
    while(weeks.length && weeks[0].count===0 && weeks[0].day<trend.desde) weeks.shift();
    const max=Math.max(1,...weeks.map(w=>w.count));
    return `<section class="dash-card dash-activity"><h2>${icon('trend')} Pulso de cobertura</h2><p class="dash-sub">Notas registradas por semana · la semana actual puede estar en curso.</p>
      ${weeks.length?`<ol class="dash-week">${weeks.map(w=>`<li><span class="dash-week__number">${whole(w.count)}</span><span class="dash-week__track" aria-hidden="true"><i style="--bar-fill:${100*w.count/max}%"></i></span><time datetime="${w.day}">${d.esc(d.fmtDay(w.day,{day:'numeric',month:'short'}))}</time></li>`).join('')}</ol>`:'<p>El pulso aparecerá cuando se publique el historial.</p>'}
      <a class="card__link" href="#/tendencias">Explorar tendencias →</a></section>`;
  }

  function editionCoverage(d) {
    const coverage = Object.fromEntries(Object.keys(captions).map(key=>[key,0]));
    for (const item of d.state.latest.items || []) {
      const category = item.axes?.[0];
      if (category in coverage) coverage[category] += 1;
    }
    const total = Object.values(coverage).reduce((a,b)=>a+b,0);
    const counts = Object.entries(coverage).sort((a,b)=>b[1]-a[1]);
    return {total, distribution:coveragePanel(counts,total), activity:activityPanel(d)};
  }

  function overview(d) {
    const {items, state, defs, deadlines, esc} = d;
    const {total,distribution,activity}=editionCoverage(d);
    const status = state.status || {};
    const pending = deadlines.filter(item=>item.jur==='Perú'&&item.fecha>=d.today()).sort((a,b)=>a.fecha.localeCompare(b.fecha))[0];
    const editionDay = state.latest.updated ? d.dayKey(state.latest.updated) : d.today();
    const brief = selectBrief(items, editionDay, d);
    const kpis = [
      ['Fuentes activas',status.sources_total != null ? `${status.sources_ok}/${status.sources_total}` : '—','archive','cyan'],
      ['Actualizaciones programadas','6/día','trend','mint'],
      ['Temas',defs.temas?.length??'—','grid','violet'],
      ['Entidades',defs.entidades?.length??'—','case','amber']
    ];
    const stamp = state.latest.updated ? `${esc(d.fmtDay(editionDay))} · ${esc(d.fmtTime(state.latest.updated))}` : 'Primera edición en preparación';
    return heading('Panorama ejecutivo','',stamp)+
      `<div class="dash-quick" aria-label="Accesos rápidos"><a class="btn dash-primary" href="#/briefing">Leer briefing</a><a class="btn btn--ghost" href="#/regulacion?tab=fechas">Ver plazos en Perú</a><a class="btn btn--ghost" href="#/ideas">Mis ideas</a></div>`+
      `<section class="dash-kpis" aria-label="Indicadores de la última edición">${kpis.map(([label,val,glyph,color])=>`<div class="dash-kpi" style="--kpi-color:var(--intel-${color})"><span class="dash-kpi__icon">${icon(glyph)}</span><span>${label}</span><b>${val}</b></div>`).join('')}</section>
      <div class="dash-grid">
      <div class="dash-column">
        <section class="dash-card dash-brief"><h2>${icon('news')} Briefing ejecutivo</h2><p class="dash-sub">Noticias prioritarias de la edición · ${brief.length} seleccionadas</p>
          ${brief.length?`<ul class="dash-lines">${brief.slice(0,3).map(item=>{const reading=editorialReading(item,d);return `<li><a href="${esc(d.storyLink(item))}">${esc(reading.title)}</a><p>${esc(reading.summary||item.f)}</p></li>`;}).join('')}</ul>`:'<p>Aún no hay notas para esta edición.</p>'}
          <a class="card__link" href="#/briefing">Abrir briefing →</a></section>
        <div class="dash-side"><section class="dash-card"><h2>${icon('legal')} Próximo plazo en Perú</h2>${pending?`<p class="dash-tag">${esc(d.fmtDay(pending.fecha))}</p><p><a href="#/regulacion?tab=fechas&amp;plazo=${encodeURIComponent(d.eventKey(pending))}">${esc(pending.titulo)}</a></p><p>${esc(pending.revision||pending.detalle)}</p>`:'<p>Consulta el calendario regulatorio.</p>'}<a class="card__link" href="#/regulacion?tab=fechas">Ver fechas clave →</a></section>
        <section class="dash-card"><h2>${icon('book')} Preparar contenido</h2><ul class="dash-actions"><li><a href="#/estudios">Estudios para el jueves</a></li><li><a href="#/semana">Comentario del viernes</a></li><li><a href="#/ideas">Banco de ideas</a></li></ul><a class="card__link" href="#/edicion">Ver la edición completa →</a></section></div>
      </div>
      <div class="dash-column">
        <section class="dash-card dash-coverage-panel"><h2>${icon('chart')} Distribución de cobertura</h2><p class="dash-sub">${whole(total)} notas clasificadas por eje principal.</p>
          ${distribution}</section>
        ${activity}
      </div>
      </div>`;
  }

  function briefing(d, bulletin=false) {
    const {esc, state}=d;
    const day=state.latest.updated?d.dayKey(state.latest.updated):d.today();
    const items=selectBrief(d.items,day,d);
    const list=items.map(item=>{const reading=editorialReading(item,d);return `<li><article class="dash-card"><header><span>${esc(item.f)}</span><time datetime="${esc(item.d)}">${esc(d.fmtTime(item.d))}</time>${!reading.fallback?'<span class="brief-reviewed">Revisada</span>':''}</header><h2><a href="${esc(d.storyLink(item))}">${esc(reading.title)}</a></h2>
      ${readingBody(item,d)}
      ${reading.fallback && window.Translator && d.isEnglish(item.t+' '+(item.s||'')) ? `<button type="button" class="btn btn--ghost btn--sm" data-dash-translate data-original="${esc(item.s||'')}">Traducir texto de la fuente</button><p class="dash-translation" role="status" hidden></p>` : ''}
      </article></li>`;}).join('');
    return heading(bulletin?'Boletín diario':'Briefing ejecutivo',`${esc(d.fmtDay(day))} · ${items.length} ${items.length===1?'noticia prioritaria':'noticias prioritarias'}`)+
      (bulletin?'<div class="module-tools"><a class="btn" href="boletin.xml" target="_blank" rel="noopener">Suscribirse por RSS</a><a class="btn btn--ghost" href="feed.xml" target="_blank" rel="noopener">RSS de todas las noticias</a></div>':'')+
      (list?`<ol class="brief-items">${list}</ol>`:'<div class="empty">La edición aún no tiene noticias seleccionadas.</div>');
  }

  function tools() {
    const tasks=[...new Set(catalog.map(([,type])=>type))];
    return heading('Herramientas','Busca por tarea y revisa los planes en la fuente oficial.')+
      `<div class="module-tools"><input class="input" type="search" id="dash-tools-q" aria-label="Buscar herramientas" placeholder="Buscar herramientas"><label>Categoría <select id="dash-tools-type"><option value="">Todas</option>${tasks.map(type=>`<option>${type}</option>`).join('')}</select></label><a class="btn btn--ghost" href="#/lecturas?grupo=directorios">Explorar más directorios</a></div>
      <div class="module-grid" id="dash-tools-list">${catalog.map(([name,type,use,price,url])=>`<article class="dash-card tool-directory-card" data-type="${type}"><span class="dash-tag">${type}</span><h2>${name}</h2><p>${use}</p><p><b>${price}</b></p><p>${source(url,'Ver planes')}</p></article>`).join('')}</div><p class="count">Revisado el 29 de noviembre de 2026. Impuestos, disponibilidad y límites pueden variar según el país.</p><p id="dash-tools-empty" hidden>Sin resultados.</p>`;
  }

  function comparison() {
    return heading('Comparador de modelos','Tarifa en USD por millón de tokens de texto. El rendimiento depende de la tarea y de la configuración del modelo.')+
      `<section class="dash-card"><div class="dash-table-wrap"><table class="dash-table"><thead><tr><th>Modelo</th><th>Entrada</th><th>Salida</th><th>Rendimiento</th></tr></thead><tbody>${models.map(([name,input,output,price,metrics])=>`<tr><th scope="row">${source(price,name)}</th><td>${dollars(input)}</td><td>${dollars(output)}</td><td>${source(metrics,'Velocidad y pruebas')}</td></tr>`).join('')}</tbody></table></div>
      <p class="count">Tarifas estándar sin caché, verificadas el 29 de noviembre de 2026.</p><p>${source('https://artificialanalysis.ai/methodology/','Metodología de Artificial Analysis')}</p>
      <form id="dash-calc" class="dash-form"><h2>Calcular costo de uso</h2><div class="module-tools"><label>Tokens de entrada <input name="input" type="number" min="0" max="100000000000" value="1000000" required></label><label>Tokens de salida <input name="output" type="number" min="0" max="100000000000" value="100000" required></label><button class="btn">Calcular</button></div><output id="dash-calc-output" aria-live="polite"></output></form></section>`;
  }

  function market(d) {
    const {esc,items}=d;
    const types = [['Inversión',/\b(inversion|inversiones|investment|funding|financiamiento|financiacion|raises|fundraising|ronda)\b/],['Adquisiciones',/\b(adquisicion|adquisiciones|compra|fusion|acquisition|acquires|acquired|merger)\b/],['Startups',/\b(startup|startups|unicornio|unicorns|emprendimiento)\b/]];
    const columns = types.map(([name,pattern])=>{const list=items.filter(item=>pattern.test(d.fold(item.t))).slice(0,8);
      return `<section class="dash-card"><h2>${name}</h2>${list.length?`<ul class="dash-lines">${list.map(item=>`<li><a href="${esc(d.storyLink(item))}">${esc(item.t)}</a><p>${esc(item.f)} · ${esc(d.fmtDay(d.dayKey(item.d)))}</p></li>`).join('')}</ul>`:'<p>Sin coincidencias en la edición.</p>'}</section>`;});
    return heading('Mercado','Inversiones, adquisiciones y startups en las noticias. Cada ficha enlaza a la publicación original.')+`<div class="module-grid">${columns.join('')}</div>`;
  }

  function assistant() {
    return heading('Consultar el archivo','Busca por asunto, entidad o país. Los resultados muestran el extracto y la fuente original.')+
      `<form id="dash-ask" class="dash-form"><label for="dash-question">¿Qué quieres encontrar?</label><div class="module-tools"><input class="input" id="dash-question" type="search" name="question" placeholder="Ej. regulación de IA en Perú" required minlength="3" maxlength="250"><button class="btn">Buscar</button></div></form><div id="dash-answer" class="dash-form-output" aria-live="polite"></div>`;
  }

  function preferences() {
    return heading('Personalización','Elige los temas prioritarios o transfiere tus intereses, lecturas y notas guardadas a otro dispositivo.')+
      `<div class="module-grid"><section class="dash-card"><h2>Temas y entidades</h2><p>Los temas que sigues te ayudan a encontrar lo que importa en Actualidad.</p><a class="card__link" href="#/temas">Gestionar intereses →</a><p><a href="#/ideas">Ver las notas que guardaste</a></p></section>
      <section class="dash-card"><h2>Transferir entre dispositivos</h2><p>Exporta tus preferencias y favoritos como archivo JSON e impórtalo desde el otro dispositivo.</p><div class="module-tools"><button class="btn" id="dash-pref-export">Exportar</button><button class="btn btn--ghost" id="dash-pref-import">Importar</button><input type="file" accept=".json,application/json" id="dash-pref-file" hidden></div><p id="dash-pref-state" role="status"></p></section></div>`;
  }

  function render(route,d) {
    switch(route){
      case 'hoy': return overview(d);
      case 'briefing': return briefing(d);
      case 'boletin': return briefing(d,true);
      case 'herramientas': return tools();
      case 'comparador': return comparison();
      case 'mercado': return market(d);
      case 'asistente': return assistant();
      case 'preferencias': return preferences();
      case 'automatizacion': return heading('Automatización','Flujos de trabajo para aplicar con las herramientas de tu empresa.')+`<div class="module-grid">${workflows.map(([area,title,steps,out])=>`<article class="dash-card dash-flow"><span class="dash-tag">${area}</span><h2>${title}</h2><ol>${steps.map(step=>`<li>${step}</li>`).join('')}</ol><p><b>Entregable</b> ${out}</p></article>`).join('')}</div>`;
      case 'beneficios': return heading('Beneficios educativos','Licencias y programas que puedes consultar con tu institución.')+`<div class="module-grid">${benefits.map(([name,detail,url])=>`<article class="dash-card"><h2>${name}</h2><p>${detail}</p><p>${source(url,'Ver requisitos')}</p></article>`).join('')}</div>`;
      case 'caene': return heading('CAENE Intelligence','Ideas de aplicación y preguntas de trabajo para CAENE a partir de fuentes públicas.')+`<div class="module-grid">${opportunities.map(([name,detail,subject])=>`<article class="dash-card"><h2>${name}</h2><p>${detail}</p><p><a href="#/archivo?q=${encodeURIComponent(subject)}">Consultar el archivo →</a></p></article>`).join('')}</div>`;
      default: return '';
    }
  }

  function bind(host,d) {
    host.addEventListener('input',e=>{
      if(!['dash-tools-q','dash-tools-type'].includes(e.target.id))return;
      const q=d.fold(host.querySelector('#dash-tools-q').value.trim());
      const type=host.querySelector('#dash-tools-type').value;
      const entries=[...host.querySelectorAll('#dash-tools-list article')];
      entries.forEach(entry=>{entry.hidden=(type && entry.dataset.type!==type) || !d.fold(entry.textContent).includes(q);});
      host.querySelector('#dash-tools-empty').hidden=entries.some(entry=>!entry.hidden);
    });
    host.addEventListener('submit',async e=>{
      if(e.target.id==='dash-calc'){
        e.preventDefault();
        const form=new FormData(e.target);
        const cost=(input,output)=>(input*Number(form.get('input'))+output*Number(form.get('output')))/1000000;
        host.querySelector('#dash-calc-output').textContent=models.map(([model,input,output])=>`${model} ${dollars(cost(input,output))}`).join(' · ');
      }
      if(e.target.id==='dash-ask'){
        e.preventDefault();
        const output=host.querySelector('#dash-answer');
        const question=String(new FormData(e.target).get('question')||'');
        const terms=[...new Set(d.fold(question).match(/[a-z0-9]+/g)||[])].filter(word=>word.length>2&&!['que','como','cual','donde','sobre','para','del','las','los','noticias','sabes'].includes(word));
        if(!terms.length){output.textContent='Escribe un tema, una entidad o un país.';return;}
        output.textContent='Buscando en el archivo…';
        const all=await d.allItems();
        const matches=all.map(item=>{
          const title=d.fold(item.t); const body=d.fold((item.s||'')+' '+(item.f||'')+' '+(item.region==='PE'?'Perú':''));
          return [item,terms.reduce((score,word)=>score+(title.includes(word)?3:body.includes(word)?1:0),0)];
        }).filter(([,score])=>score>0).sort((a,b)=>b[1]-a[1]).slice(0,8);
        output.innerHTML=matches.length?`<ul class="dash-lines">${matches.map(([item])=>`<li><a href="${d.esc(d.storyLink(item))}">${d.esc(item.t)}</a><p>${d.esc(item.s||'La fuente no ofrece un extracto.')}</p><p><a href="${d.esc(item.u)}" target="_blank" rel="noopener">${d.esc(item.f)} ↗</a></p></li>`).join('')}</ul>`:'No encontré publicaciones para esa consulta.';
      }
    });
    host.addEventListener('click',async e=>{
      if(e.target.id==='dash-pref-export')d.exportPrefs();
      if(e.target.id==='dash-pref-import')host.querySelector('#dash-pref-file').click();
      const translate=e.target.closest('[data-dash-translate]');
      if(translate){
        const card=translate.closest('article');
        const output=card.querySelector('.dash-translation');
        const extract=translate.dataset.original;
        translate.disabled=true;
        output.hidden=false;
        output.textContent='Preparando traducción…';
        let translator;
        try {
          translator=await window.Translator.create({sourceLanguage:'en',targetLanguage:'es'});
          output.textContent=await translator.translate(card.querySelector('h2').textContent+'\n\n'+extract);
        } catch {
          output.textContent='El navegador no pudo traducir la nota. Puedes consultar el texto original en la fuente.';
        } finally {
          translator?.destroy();
          translate.disabled=false;
        }
      }
    });
    host.addEventListener('change',async e=>{
      if(e.target.id!=='dash-pref-file'||!e.target.files[0])return;
      const output=host.querySelector('#dash-pref-state');
      try{if(e.target.files[0].size>5_000_000)throw Error('Archivo demasiado grande.');
        d.importPrefs(JSON.parse(await e.target.files[0].text()));output.textContent='Preferencias y favoritos importados.';
      }catch{output.textContent='El archivo no tiene un formato válido del Observatorio.';}
      e.target.value='';
    });
  }

  window.ObservatorioDashboard = {mount,render,bind,readingBody,editionCoverage,icon};
})();/* Dashboard del Observatorio de IA */
(function dashboardModule() {
  'use strict';
  const groups = [
    ['Seguimiento diario', [['hoy','Inicio','grid'],['noticias-clave','Noticias clave','news'],['radar','Radar global','chart'],['herramientas','Herramientas','tool'],['ia-aplicada','IA aplicada','case'],['regulacion','Regulación','legal']]],
    ['Investigar y decidir', [['libros','El libro de la semana','book'],['podcasts','Podcasts y YouTube','news'],['lecturas','Fuentes y lecturas','book'],['ideas','Mis ideas','archive'],['estudios','Investigación','book'],['archivo','Archivo','archive'],['comparador','Comparador','chart'],['informe','Informes','archive']]],
    ['Aplicación', [['caene','CAENE','case'],['automatizacion','Automatización','grid'],['beneficios','Beneficios','case'],['preferencias','Personalización','tool'],['boletin','Boletín','news'],['mas','Más secciones','grid']]]
  ];
  const paths = {
    grid:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
    news:'M5 4h15v16H5zM8 8h9M8 12h9M8 16h5M2 7v13h3',
    tool:'M3 8 6 4h12l3 4-3 4H6zM4 16h16M6 20h12',
    legal:'M12 3v18M8 21h8M4 7h16M4 7l-3 7h6zM20 7l-3 7h6z',
    chart:'M3 21V3m0 18h18M7 17v-4m5 4V9m5 8V5',
    trend:'m2 18 7-7 4 4 8-9m-6 0h6v6',
    book:'M12 6c-3-3-7-3-10-2v15c4-1 7-1 10 1 3-2 6-2 10-1V4c-3-1-7-1-10 2v14',
    case:'M3 7h18v13H3zM8 7V4h8v3M3 12h18',
    archive:'M3 4h18v5H3zM5 9v11h14V9m-10 4h6'
  };
  const captions = {
    empresas:['Empresas','#/noticias?axis=empresas'],regulacion:['Regulación','#/noticias?axis=regulacion'],
    herramientas:['Herramientas','#/noticias?axis=herramientas'],gobierno:['Gobierno y riesgo','#/noticias?axis=gobierno'],
    latam:['Latinoamérica','#/noticias?axis=latam']
  };
  const seriesColors = {
    empresas:'var(--intel-cyan)', regulacion:'var(--intel-violet)', herramientas:'var(--intel-mint)',
    gobierno:'var(--intel-amber)', latam:'var(--intel-blue)'
  };
  const catalog = [
    ['ChatGPT','Asistentes','Consultas y borradores','Gratis · Plus USD 20/mes','https://help.openai.com/es-419/articles/6950777-what-is-chatgpt-plus'],
    ['Claude','Asistentes','Lectura y redacción','Plan gratuito · planes pagos','https://claude.com/pricing'],
    ['Gemini','Asistentes','Conversación y productividad','Plan gratuito · precios por país','https://one.google.com/about/google-ai-plans/'],
    ['Microsoft Copilot','Productividad','Consultas y asistencia en Microsoft 365','Copilot gratuito · planes corporativos pagos','https://www.microsoft.com/en-us/copilot'],
    ['NotebookLM','Investigación','Consultas basadas en documentos','Modalidad gratuita con límites','https://notebooklm.google/plans'],
    ['Hugging Face','Investigación','Modelos, conjuntos de datos y demos','Acceso público · cómputo según plan','https://huggingface.co/pricing']
  ];
  const models = [
    ['GPT-5 mini',0.25,2,'https://developers.openai.com/api/docs/models/gpt-5-mini','https://artificialanalysis.ai/models/comparisons/gpt-5-mini-minimal-vs-gemini-2-5-flash-reasoning'],
    ['Gemini 2.5 Flash',0.30,2.50,'https://ai.google.dev/gemini-api/docs/pricing?hl=es','https://artificialanalysis.ai/models/comparisons/gpt-5-mini-minimal-vs-gemini-2-5-flash-reasoning'],
    ['Claude Haiku 4.5',1,5,'https://platform.claude.com/docs/en/about-claude/pricing','https://artificialanalysis.ai/models/comparisons/claude-4-5-haiku-reasoning-vs-gpt-5-mini-minimal']
  ];
  const benefits = [
    ['GitHub Student Developer Pack','Estudiantes elegibles con condición verificable. Las ofertas dependen del proveedor.','https://education.github.com/pack'],
    ['Microsoft 365 Educación','Acceso según la elegibilidad de la institución y el correo educativo.','https://www.microsoft.com/en/education/students'],
    ['Canva para Educación','Beneficio sujeto al tipo de institución y perfil educativo. Consulta las condiciones antes de solicitarlo.','https://www.canva.com/education/']
  ];
  const workflows = [
    ['Legal','Seguimiento de cambios normativos',['Registrar el enlace oficial y la fecha.','Clasificar el alcance y responsable.','Revisar el texto con Legal antes de comunicar una obligación.'],'Matriz de norma, área, responsable y fecha.'],
    ['Finanzas','Revisión de comprobantes',['Tomar comprobantes de una carpeta autorizada.','Extraer importe, moneda, fecha y proveedor a una hoja de revisión.','Validar discrepancias antes de registrar el comprobante.'],'Listado con observaciones y enlace al original.'],
    ['Administración','Seguimiento de compromisos de reunión',['Usar las notas aprobadas de la reunión.','Convertir cada acuerdo en una tarea con fecha y responsable.','Confirmar responsables y vencimientos antes de compartir.'],'Lista de tareas lista para revisión.'],
    ['Tecnología','Inventario de herramientas de IA',['Registrar sistemas, responsables y uso previsto.','Documentar permisos, datos tratados y proveedor.','Priorizar la revisión de los sistemas con acceso a datos sensibles.'],'Inventario revisable y lista de controles.']
  ];
  const opportunities = [
    ['CAENE Data','Seguir los estudios verificables sobre adopción de IA y preparar una lectura semanal para jóvenes y empresas.','investigación'],
    ['Red Universitaria CAENE','Cruzar los beneficios educativos publicados con los perfiles elegibles de cada universidad.','educación'],
    ['FRAD y ELE','Identificar casos empresariales y tendencias que puedan convertirse en preguntas para paneles.','empresas']
  ];
  const dollars = n=>new Intl.NumberFormat('en-US',{style:'currency',currency:'USD',maximumFractionDigits:4}).format(n);
  const whole = n=>Number(n).toLocaleString('es-PE');
  const icon = name=>`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`;
  const heading = (title, note='', aside='')=>`<header class="dash-heading"><div class="dash-lead"><h1>${title}</h1>${note?`<p>${note}</p>`:''}</div>${aside?`<span class="dash-stamp">${aside}</span>`:''}</header>`;
  const source = (url,label='Fuente oficial')=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`;

  function mount(host) {
    host.innerHTML = `<details${matchMedia('(min-width:901px)').matches?' open':''}><summary>Menú del Observatorio</summary><div class="nav-groups">${groups.map(([title,entries])=>`<section><h2>${title}</h2>${entries.map(([id,label,icon])=>`<a href="#/${id}" data-dash-route="${id}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[icon]}"/></svg>${label}</a>`).join('')}</section>`).join('')}</div></details>`;
    host.addEventListener('click', event => {
      if (event.target.closest('a') && matchMedia('(max-width:900px)').matches) host.querySelector('details').open = false;
    });
    const viewport = matchMedia('(min-width:901px)');
    viewport.addEventListener('change', event => { host.querySelector('details').open = event.matches; });
  }

  function editorialReading(item, d) {
    const curated = d.editorial?.[item.id];
    if (curated) return curated;
    const extract = (item.s || '').trim();
    const first = extract.split(/(?<=[.!?])\s+/u)[0];
    const spanish = extract && /\b(de|del|las|los|una|para|según|que)\b/iu.test(extract) && !d.isEnglish(extract);
    const passage = extract ? extract.split(/\s+/).slice(0,18).join(' ') : '';
    const direct = item.u && !/^https?:\/\/news\.google\.com\//i.test(item.u);
    return {
      title: item.t,
      summary: spanish && first.length <= 280 ? first : '',
      impact: d.guide(item)[0] || '',
      evidence: [{label:item.f,url:item.u,passage:direct?passage:'',direct}],
      fallback: true
    };
  }

  function evidenceList(reading, esc) {
    return `<ul class="brief-evidence">${reading.evidence.map(entry=>{
      if(!/^https?:\/\//i.test(entry.url||'')) return '';
      const url = entry.passage ? entry.url.split('#')[0]+'#:~:text='+encodeURIComponent(entry.passage).replace(/-/g,'%2D') : entry.url;
      const label=entry.passage?`Ver pasaje en ${entry.label}`:`Abrir publicación en ${entry.label}`;
      return `<li><a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(label)} ↗</a></li>`;
    }).join('')}</ul>`;
  }

  function readingBody(item,d) {
    const {esc}=d;
    const reading=editorialReading(item,d);
    return `<div class="brief-reading">
      <div><h3>${reading.fallback?'Extracto en español':'Síntesis en español'}</h3>
        <p class="brief-extract">${reading.summary?esc(reading.summary):'La ficha aún no cuenta con una síntesis en español verificada.'}</p></div>
      ${reading.impact?`<div><h3>${reading.fallback?'Qué revisar en Perú · guía por tema':'Impacto para empresas en Perú'}</h3><p>${esc(reading.impact)}</p></div>`:''}
      <div><h3>Evidencia</h3>${evidenceList(reading,esc)}</div>
    </div>`;
  }

  function selectBrief(items, editionDay, d) {
    const dayItems = items.filter(item=>item.d && d.dayKey(item.d)===editionDay &&
      !/\b(navidad|regal[oa]s?|romantic[oa]s?|pareja|p[aá]nico por la ia)\b/iu.test(item.t));
    const peruvianRule = item=>Number(item.region==='PE' && item.type==='norma');
    return dayItems.sort((a,b)=>peruvianRule(b)-peruvianRule(a)||Number(d.isMine(b))-Number(d.isMine(a))||(b.score||0)-(a.score||0)||Date.parse(b.d)-Date.parse(a.d)).slice(0,10);
  }

  function coveragePanel(counts,total) {
    if (!total) return '<p>La cobertura se mostrará con la primera edición.</p>';
    let start = 0;
    const colors = counts.filter(([,n])=>n>0).map(([key,n])=>{
      const end=start+n/total*100;
      const stop=`${seriesColors[key]} ${start}% ${end}%`;
      start=end;
      return stop;
    });
    const ring = `<div class="dash-ring" aria-hidden="true" style="--ring-palette:conic-gradient(${colors.join(',')})"><div><strong>${whole(total)}</strong><span>notas</span></div></div>`;
    const list = `<ul class="dash-bars">${counts.map(([key,n])=>{
      const percent=n/total*100;
      return `<li><a href="${captions[key][1]}" style="--series-color:${seriesColors[key]}"><span class="dash-row"><span><i aria-hidden="true"></i>${captions[key][0]}</span><b>${percent.toLocaleString('es-PE',{maximumFractionDigits:1})}%</b></span></a></li>`;
    }).join('')}</ul>`;
    return `<div class="dash-coverage">${ring}${list}</div>`;
  }

  function activityPanel(d) {
    const trend=d.trends;
    const weeks=(trend?.semanas||[]).map((day,index)=>({day,count:trend.total?.[index]}))
      .filter(w=>Number.isFinite(w.count)).slice(-5);
    while(weeks.length && weeks[0].count===0 && weeks[0].day<trend.desde) weeks.shift();
    const max=Math.max(1,...weeks.map(w=>w.count));
    return `<section class="dash-card dash-activity"><h2>${icon('trend')} Pulso de cobertura</h2><p class="dash-sub">Notas registradas por semana · la semana actual puede estar en curso.</p>
      ${weeks.length?`<ol class="dash-week">${weeks.map(w=>`<li><span class="dash-week__number">${whole(w.count)}</span><span class="dash-week__track" aria-hidden="true"><i style="--bar-fill:${100*w.count/max}%"></i></span><time datetime="${w.day}">${d.esc(d.fmtDay(w.day,{day:'numeric',month:'short'}))}</time></li>`).join('')}</ol>`:'<p>El pulso aparecerá cuando se publique el historial.</p>'}
      <a class="card__link" href="#/tendencias">Explorar tendencias →</a></section>`;
  }

  function editionCoverage(d) {
    const coverage = Object.fromEntries(Object.keys(captions).map(key=>[key,0]));
    for (const item of d.state.latest.items || []) {
      const category = item.axes?.[0];
      if (category in coverage) coverage[category] += 1;
    }
    const total = Object.values(coverage).reduce((a,b)=>a+b,0);
    const counts = Object.entries(coverage).sort((a,b)=>b[1]-a[1]);
    return {total, distribution:coveragePanel(counts,total), activity:activityPanel(d)};
  }

  function overview(d) {
    const {items, state, defs, deadlines, esc} = d;
    const {total,distribution,activity}=editionCoverage(d);
    const status = state.status || {};
    const pending = deadlines.filter(item=>item.jur==='Perú'&&item.fecha>=d.today()).sort((a,b)=>a.fecha.localeCompare(b.fecha))[0];
    const editionDay = state.latest.updated ? d.dayKey(state.latest.updated) : d.today();
    const brief = selectBrief(items, editionDay, d);
    const kpis = [
      ['Fuentes activas',status.sources_total != null ? `${status.sources_ok}/${status.sources_total}` : '—','archive','cyan'],
      ['Actualizaciones programadas','6/día','trend','mint'],
      ['Temas',defs.temas?.length??'—','grid','violet'],
      ['Entidades',defs.entidades?.length??'—','case','amber']
    ];
    const stamp = state.latest.updated ? `${esc(d.fmtDay(editionDay))} · ${esc(d.fmtTime(state.latest.updated))}` : 'Primera edición en preparación';
    return heading('Panorama ejecutivo','',stamp)+
      `<div class="dash-quick" aria-label="Accesos rápidos"><a class="btn dash-primary" href="#/briefing">Leer briefing</a><a class="btn btn--ghost" href="#/regulacion?tab=fechas">Ver plazos en Perú</a><a class="btn btn--ghost" href="#/ideas">Mis ideas</a></div>`+
      `<section class="dash-kpis" aria-label="Indicadores de la última edición">${kpis.map(([label,val,glyph,color])=>`<div class="dash-kpi" style="--kpi-color:var(--intel-${color})"><span class="dash-kpi__icon">${icon(glyph)}</span><span>${label}</span><b>${val}</b></div>`).join('')}</section>
      <div class="dash-grid">
      <div class="dash-column">
        <section class="dash-card dash-brief"><h2>${icon('news')} Briefing ejecutivo</h2><p class="dash-sub">Noticias prioritarias de la edición · ${brief.length} seleccionadas</p>
          ${brief.length?`<ul class="dash-lines">${brief.slice(0,3).map(item=>{const reading=editorialReading(item,d);return `<li><a href="${esc(d.storyLink(item))}">${esc(reading.title)}</a><p>${esc(reading.summary||item.f)}</p></li>`;}).join('')}</ul>`:'<p>Aún no hay notas para esta edición.</p>'}
          <a class="card__link" href="#/briefing">Abrir briefing →</a></section>
        <div class="dash-side"><section class="dash-card"><h2>${icon('legal')} Próximo plazo en Perú</h2>${pending?`<p class="dash-tag">${esc(d.fmtDay(pending.fecha))}</p><p><a href="#/regulacion?tab=fechas&amp;plazo=${encodeURIComponent(d.eventKey(pending))}">${esc(pending.titulo)}</a></p><p>${esc(pending.revision||pending.detalle)}</p>`:'<p>Consulta el calendario regulatorio.</p>'}<a class="card__link" href="#/regulacion?tab=fechas">Ver fechas clave →</a></section>
        <section class="dash-card"><h2>${icon('book')} Preparar contenido</h2><ul class="dash-actions"><li><a href="#/estudios">Estudios para el jueves</a></li><li><a href="#/semana">Comentario del viernes</a></li><li><a href="#/ideas">Banco de ideas</a></li></ul><a class="card__link" href="#/edicion">Ver la edición completa →</a></section></div>
      </div>
      <div class="dash-column">
        <section class="dash-card dash-coverage-panel"><h2>${icon('chart')} Distribución de cobertura</h2><p class="dash-sub">${whole(total)} notas clasificadas por eje principal.</p>
          ${distribution}</section>
        ${activity}
      </div>
      </div>`;
  }

  function briefing(d, bulletin=false) {
    const {esc, state}=d;
    const day=state.latest.updated?d.dayKey(state.latest.updated):d.today();
    const items=selectBrief(d.items,day,d);
    const list=items.map(item=>{const reading=editorialReading(item,d);return `<li><article class="dash-card"><header><span>${esc(item.f)}</span><time datetime="${esc(item.d)}">${esc(d.fmtTime(item.d))}</time>${!reading.fallback?'<span class="brief-reviewed">Revisada</span>':''}</header><h2><a href="${esc(d.storyLink(item))}">${esc(reading.title)}</a></h2>
      ${readingBody(item,d)}
      ${reading.fallback && window.Translator && d.isEnglish(item.t+' '+(item.s||'')) ? `<button type="button" class="btn btn--ghost btn--sm" data-dash-translate data-original="${esc(item.s||'')}">Traducir texto de la fuente</button><p class="dash-translation" role="status" hidden></p>` : ''}
      </article></li>`;}).join('');
    return heading(bulletin?'Boletín diario':'Briefing ejecutivo',`${esc(d.fmtDay(day))} · ${items.length} ${items.length===1?'noticia prioritaria':'noticias prioritarias'}`)+
      (bulletin?'<div class="module-tools"><a class="btn" href="boletin.xml" target="_blank" rel="noopener">Suscribirse por RSS</a><a class="btn btn--ghost" href="feed.xml" target="_blank" rel="noopener">RSS de todas las noticias</a></div>':'')+
      (list?`<ol class="brief-items">${list}</ol>`:'<div class="empty">La edición aún no tiene noticias seleccionadas.</div>');
  }

  function tools() {
    const tasks=[...new Set(catalog.map(([,type])=>type))];
    return heading('Herramientas','Busca por tarea y revisa los planes en la fuente oficial.')+
      `<div class="module-tools"><input class="input" type="search" id="dash-tools-q" aria-label="Buscar herramientas" placeholder="Buscar herramientas"><label>Categoría <select id="dash-tools-type"><option value="">Todas</option>${tasks.map(type=>`<option>${type}</option>`).join('')}</select></label><a class="btn btn--ghost" href="#/lecturas?grupo=directorios">Explorar más directorios</a></div>
      <div class="module-grid" id="dash-tools-list">${catalog.map(([name,type,use,price,url])=>`<article class="dash-card tool-directory-card" data-type="${type}"><span class="dash-tag">${type}</span><h2>${name}</h2><p>${use}</p><p><b>${price}</b></p><p>${source(url,'Ver planes')}</p></article>`).join('')}</div><p class="count">Revisado el 29 de noviembre de 2026. Impuestos, disponibilidad y límites pueden variar según el país.</p><p id="dash-tools-empty" hidden>Sin resultados.</p>`;
  }

  function comparison() {
    return heading('Comparador de modelos','Tarifa en USD por millón de tokens de texto. El rendimiento depende de la tarea y de la configuración del modelo.')+
      `<section class="dash-card"><div class="dash-table-wrap"><table class="dash-table"><thead><tr><th>Modelo</th><th>Entrada</th><th>Salida</th><th>Rendimiento</th></tr></thead><tbody>${models.map(([name,input,output,price,metrics])=>`<tr><th scope="row">${source(price,name)}</th><td>${dollars(input)}</td><td>${dollars(output)}</td><td>${source(metrics,'Velocidad y pruebas')}</td></tr>`).join('')}</tbody></table></div>
      <p class="count">Tarifas estándar sin caché, verificadas el 29 de noviembre de 2026.</p><p>${source('https://artificialanalysis.ai/methodology/','Metodología de Artificial Analysis')}</p>
      <form id="dash-calc" class="dash-form"><h2>Calcular costo de uso</h2><div class="module-tools"><label>Tokens de entrada <input name="input" type="number" min="0" max="100000000000" value="1000000" required></label><label>Tokens de salida <input name="output" type="number" min="0" max="100000000000" value="100000" required></label><button class="btn">Calcular</button></div><output id="dash-calc-output" aria-live="polite"></output></form></section>`;
  }

  function market(d) {
    const {esc,items}=d;
    const types = [['Inversión',/\b(inversion|inversiones|investment|funding|financiamiento|financiacion|raises|fundraising|ronda)\b/],['Adquisiciones',/\b(adquisicion|adquisiciones|compra|fusion|acquisition|acquires|acquired|merger)\b/],['Startups',/\b(startup|startups|unicornio|unicorns|emprendimiento)\b/]];
    const columns = types.map(([name,pattern])=>{const list=items.filter(item=>pattern.test(d.fold(item.t))).slice(0,8);
      return `<section class="dash-card"><h2>${name}</h2>${list.length?`<ul class="dash-lines">${list.map(item=>`<li><a href="${esc(d.storyLink(item))}">${esc(item.t)}</a><p>${esc(item.f)} · ${esc(d.fmtDay(d.dayKey(item.d)))}</p></li>`).join('')}</ul>`:'<p>Sin coincidencias en la edición.</p>'}</section>`;});
    return heading('Mercado','Inversiones, adquisiciones y startups en las noticias. Cada ficha enlaza a la publicación original.')+`<div class="module-grid">${columns.join('')}</div>`;
  }

  function assistant() {
    return heading('Consultar el archivo','Busca por asunto, entidad o país. Los resultados muestran el extracto y la fuente original.')+
      `<form id="dash-ask" class="dash-form"><label for="dash-question">¿Qué quieres encontrar?</label><div class="module-tools"><input class="input" id="dash-question" type="search" name="question" placeholder="Ej. regulación de IA en Perú" required minlength="3" maxlength="250"><button class="btn">Buscar</button></div></form><div id="dash-answer" class="dash-form-output" aria-live="polite"></div>`;
  }

  function preferences() {
    return heading('Personalización','Elige los temas prioritarios o transfiere tus intereses, lecturas y notas guardadas a otro dispositivo.')+
      `<div class="module-grid"><section class="dash-card"><h2>Temas y entidades</h2><p>Los temas que sigues te ayudan a encontrar lo que importa en Actualidad.</p><a class="card__link" href="#/temas">Gestionar intereses →</a><p><a href="#/ideas">Ver las notas que guardaste</a></p></section>
      <section class="dash-card"><h2>Transferir entre dispositivos</h2><p>Exporta tus preferencias y favoritos como archivo JSON e impórtalo desde el otro dispositivo.</p><div class="module-tools"><button class="btn" id="dash-pref-export">Exportar</button><button class="btn btn--ghost" id="dash-pref-import">Importar</button><input type="file" accept=".json,application/json" id="dash-pref-file" hidden></div><p id="dash-pref-state" role="status"></p></section></div>`;
  }

  function render(route,d) {
    switch(route){
      case 'hoy': return overview(d);
      case 'briefing': return briefing(d);
      case 'boletin': return briefing(d,true);
      case 'herramientas': return tools();
      case 'comparador': return comparison();
      case 'mercado': return market(d);
      case 'asistente': return assistant();
      case 'preferencias': return preferences();
      case 'automatizacion': return heading('Automatización','Flujos de trabajo para aplicar con las herramientas de tu empresa.')+`<div class="module-grid">${workflows.map(([area,title,steps,out])=>`<article class="dash-card dash-flow"><span class="dash-tag">${area}</span><h2>${title}</h2><ol>${steps.map(step=>`<li>${step}</li>`).join('')}</ol><p><b>Entregable</b> ${out}</p></article>`).join('')}</div>`;
      case 'beneficios': return heading('Beneficios educativos','Licencias y programas que puedes consultar con tu institución.')+`<div class="module-grid">${benefits.map(([name,detail,url])=>`<article class="dash-card"><h2>${name}</h2><p>${detail}</p><p>${source(url,'Ver requisitos')}</p></article>`).join('')}</div>`;
      case 'caene': return heading('CAENE Intelligence','Ideas de aplicación y preguntas de trabajo para CAENE a partir de fuentes públicas.')+`<div class="module-grid">${opportunities.map(([name,detail,subject])=>`<article class="dash-card"><h2>${name}</h2><p>${detail}</p><p><a href="#/archivo?q=${encodeURIComponent(subject)}">Consultar el archivo →</a></p></article>`).join('')}</div>`;
      default: return '';
    }
  }

  function bind(host,d) {
    host.addEventListener('input',e=>{
      if(!['dash-tools-q','dash-tools-type'].includes(e.target.id))return;
      const q=d.fold(host.querySelector('#dash-tools-q').value.trim());
      const type=host.querySelector('#dash-tools-type').value;
      const entries=[...host.querySelectorAll('#dash-tools-list article')];
      entries.forEach(entry=>{entry.hidden=(type && entry.dataset.type!==type) || !d.fold(entry.textContent).includes(q);});
      host.querySelector('#dash-tools-empty').hidden=entries.some(entry=>!entry.hidden);
    });
    host.addEventListener('submit',async e=>{
      if(e.target.id==='dash-calc'){
        e.preventDefault();
        const form=new FormData(e.target);
        const cost=(input,output)=>(input*Number(form.get('input'))+output*Number(form.get('output')))/1000000;
        host.querySelector('#dash-calc-output').textContent=models.map(([model,input,output])=>`${model} ${dollars(cost(input,output))}`).join(' · ');
      }
      if(e.target.id==='dash-ask'){
        e.preventDefault();
        const output=host.querySelector('#dash-answer');
        const question=String(new FormData(e.target).get('question')||'');
        const terms=[...new Set(d.fold(question).match(/[a-z0-9]+/g)||[])].filter(word=>word.length>2&&!['que','como','cual','donde','sobre','para','del','las','los','noticias','sabes'].includes(word));
        if(!terms.length){output.textContent='Escribe un tema, una entidad o un país.';return;}
        output.textContent='Buscando en el archivo…';
        const all=await d.allItems();
        const matches=all.map(item=>{
          const title=d.fold(item.t); const body=d.fold((item.s||'')+' '+(item.f||'')+' '+(item.region==='PE'?'Perú':''));
          return [item,terms.reduce((score,word)=>score+(title.includes(word)?3:body.includes(word)?1:0),0)];
        }).filter(([,score])=>score>0).sort((a,b)=>b[1]-a[1]).slice(0,8);
        output.innerHTML=matches.length?`<ul class="dash-lines">${matches.map(([item])=>`<li><a href="${d.esc(d.storyLink(item))}">${d.esc(item.t)}</a><p>${d.esc(item.s||'La fuente no ofrece un extracto.')}</p><p><a href="${d.esc(item.u)}" target="_blank" rel="noopener">${d.esc(item.f)} ↗</a></p></li>`).join('')}</ul>`:'No encontré publicaciones para esa consulta.';
      }
    });
    host.addEventListener('click',async e=>{
      if(e.target.id==='dash-pref-export')d.exportPrefs();
      if(e.target.id==='dash-pref-import')host.querySelector('#dash-pref-file').click();
      const translate=e.target.closest('[data-dash-translate]');
      if(translate){
        const card=translate.closest('article');
        const output=card.querySelector('.dash-translation');
        const extract=translate.dataset.original;
        translate.disabled=true;
        output.hidden=false;
        output.textContent='Preparando traducción…';
        let translator;
        try {
          translator=await window.Translator.create({sourceLanguage:'en',targetLanguage:'es'});
          output.textContent=await translator.translate(card.querySelector('h2').textContent+'\n\n'+extract);
        } catch {
          output.textContent='El navegador no pudo traducir la nota. Puedes consultar el texto original en la fuente.';
        } finally {
          translator?.destroy();
          translate.disabled=false;
        }
      }
    });
    host.addEventListener('change',async e=>{
      if(e.target.id!=='dash-pref-file'||!e.target.files[0])return;
      const output=host.querySelector('#dash-pref-state');
      try{if(e.target.files[0].size>5_000_000)throw Error('Archivo demasiado grande.');
        d.importPrefs(JSON.parse(await e.target.files[0].text()));output.textContent='Preferencias y favoritos importados.';
      }catch{output.textContent='El archivo no tiene un formato válido del Observatorio.';}
      e.target.value='';
    });
  }

  window.ObservatorioDashboard = {mount,render,bind,readingBody,editionCoverage,icon};
})();
