(() => {
  'use strict';
  const etapa = window.ObservatorioEtapa;
  if (!etapa) return;

  const references = [
    ['diarias','Newsletters diarias',[
      ['AI News (Smol)','https://news.smol.ai/','Selección técnica de noticias y conversaciones de la comunidad.','smol-ai'],
      ['IA en Español','https://iaenespanol.club/','Noticias y herramientas explicadas en español.','ia-en-espanol']
    ]],
    ['estrategia','Análisis y negocios',[
      ['IAltanto','https://www.ialtanto.com/','Boletín semanal en español con noticias, recursos y guías.','ialtanto'],
      ['Import AI','https://importai.substack.com/','Jack Clark explica investigaciones y sus implicancias.','import-ai'],
      ['The Algorithm','https://www.technologyreview.com/newsletters/the-algorithm/','Boletín de MIT Technology Review sobre IA y sus efectos.'],
      ['Monos Estocásticos','https://www.monosestocasticos.com/','Debates y evolución de las grandes plataformas de IA en español.','monos-estocasticos'],
      ['Mentes Artificiales','https://useo.es/mentes-artificiales/','Recursos y aplicaciones de IA en español.'],
      ['Contxto','https://contxto.substack.com/newsletters','Boletines sobre startups e IA en América Latina.','contxto']
    ]],
    ['iberoamerica','Divulgación en Iberoamérica',[
      ['El Comercio · Perú','https://elcomercio.pe/tecnologia/inteligencia-artificial/','Cobertura peruana sobre inteligencia artificial.','elcomercio-tec'],
      ['Inteligencia Artificial · Perú','https://inteligencia-artificial.com.pe/','Comunidad peruana de divulgación.'],
      ['Xataka · España','https://www.xataka.com/tag/inteligencia-artificial','Cobertura tecnológica en español.','xataka-ia'],
      ['El País · España','https://elpais.com/noticias/inteligencia-artificial/','Noticias, entrevistas y opinión sobre IA.','elpais-tec'],
      ['WIRED en Español · México','https://es.wired.com/tag/inteligencia-artificial','Reportajes y guías en español.','wired-es'],
      ['CENIA · Chile','https://cenia.cl/','Investigación y trabajo sobre el ecosistema regional.','cenia'],
      ['Impacto TIC · Colombia','https://impactotic.co/','Tecnología y transformación digital.','impactotic'],
      ['iProUP · Argentina','https://www.iproup.com/','Tecnología, economía digital y empresas.','iproup'],
      ['StartSe · Brasil','https://www.startse.com/','Negocios e innovación en portugués.','startse'],
      ['Cuti · Uruguay','https://cuti.org.uy/','Ecosistema empresarial y tecnológico uruguayo.','cuti'],
      ['Primicias · Ecuador','https://www.primicias.ec/','Prensa ecuatoriana y cobertura de innovación.','primicias'],
      ['La República · Costa Rica','https://www.larepublica.net/','Negocios, empleo y tecnología en Costa Rica.','larepublica-cr'],
      ['Revista Mercado · República Dominicana','https://revistamercado.do/','Negocios y tendencias de la región.','revista-mercado'],
      ['Economy · Bolivia','https://economy.com.bo/','Empresas y economía boliviana.','economy-bo'],
      ['5Días · Paraguay','https://www.5dias.com.py/','Economía y negocios en Paraguay.','5dias-py']
    ]],
    ['benchmarks','Benchmarks, papers y automatización',[
      ['Arena','https://arena.ai/leaderboard','Preferencias comparativas en evaluaciones humanas. Consulta la tarea y metodología.'],
      ['Artificial Analysis','https://artificialanalysis.ai/','Desempeño y costo por modelo. Revisa los criterios de cada comparación.','artificial-analysis'],
      ['Hugging Face Daily Papers','https://huggingface.co/papers','Trabajos recientes. Comprueba si tienen revisión por pares.'],
      ['AlphaSignal','https://alphasignal.ai/','Selección de avances y recursos técnicos.'],
      ['n8n Blog','https://blog.n8n.io/','Guías de automatización y agentes del proveedor.','n8n-blog'],
      ['LangChain Blog','https://blog.langchain.com/','Ingeniería de agentes, evaluación y flujos del proveedor.','langchain-blog'],
      ['Simon Willison','https://simonwillison.net/','Pruebas y observaciones de un desarrollador independiente.','simon-willison'],
      ['No Priors','https://www.nopriors.com/','Conversaciones sobre investigación, inversión y empresas de IA.']
    ]],
    ['tecnicas','Fuentes directas y técnicas',[
      ['The Verge · IA','https://www.theverge.com/ai-artificial-intelligence','Prensa tecnológica y cobertura de productos.','theverge-ai'],
      ['TechCrunch · IA','https://techcrunch.com/category/artificial-intelligence/','Capital, empresas emergentes y lanzamientos.','techcrunch-ai'],
      ['Hacker News','https://news.ycombinator.com/','Comunidad para descubrir enlaces y discusión técnica.'],
      ['Reddit LocalLLaMA','https://www.reddit.com/r/LocalLLaMA/','Comunidad de modelos locales y abiertos. Contrasta los reportes con su fuente primaria.']
    ]],
    ['latam','Centros y regulación · Latinoamérica y España',[
      ['Índice Latinoamericano de IA','https://indicelatam.cl/','Preparación, desarrollo y gobernanza en la región.'],
      ['Atlas de IA · PNUD','https://www.undp.org/es/latin-america/publicaciones/atlas-de-inteligencia-artificial-para-america-latina-y-el-caribe','IA y desarrollo humano en América Latina y el Caribe.'],
      ['fAIr LAC · BID','https://fairlac.iadb.org/','Iniciativa regional sobre adopción responsable de IA.'],
      ['OdiseIA','https://odiseia.org/','Ética y gobernanza de la inteligencia artificial.'],
      ['ONTSI','https://www.ontsi.es/','Estudios sobre digitalización y sociedad en España.'],
      ['Fundación Telefónica','https://www.fundaciontelefonica.com/cultura-digital/publicaciones/','Publicaciones sobre tecnología y sociedad.']
    ]],
    ['norteamerica','Centros · Norteamérica',[
      ['Stanford HAI · AI Index','https://hai.stanford.edu/ai-index','Informe de referencia sobre investigación, adopción y políticas.','stanford-hai'],
      ['MIT News · IA','https://news.mit.edu/topic/artificial-intelligence2','Noticias de investigación del MIT.','mit-news-ai'],
      ['Mila · Canadá','https://mila.quebec/en','Investigación y proyectos en aprendizaje automático.','mila-ai']
    ]],
    ['europa','Centros y regulación · Europa',[
      ['Sifted','https://sifted.eu/','Startups europeas y tecnologías avanzadas.','sifted'],
      ['Exponential View','https://www.exponentialview.co/','Análisis de tecnología, economía y adopción.'],
      ['European AI Office','https://digital-strategy.ec.europa.eu/en/policies/ai-office','Información oficial sobre el marco europeo de IA.','eu-digital'],
      ['ETH AI Center','https://ai.ethz.ch/','Investigación en IA de ETH Zúrich.','eth-ai'],
      ['The Alan Turing Institute','https://www.turing.ac.uk/','Investigación y aplicación de la ciencia de datos y la IA.','turing-ai']
    ]],
    ['asia','Centros y medios · Asia',[
      ['Synced Review','https://syncedreview.com/','Cobertura de investigación y empresas de IA.'],
      ['ChinAI Newsletter','https://chinai.substack.com/','Jeffrey Ding traduce y contextualiza debates sobre IA en China.','chinai'],
      ['South China Morning Post · Tech','https://www.scmp.com/tech','Cobertura de tecnología y empresas de Asia.','scmp-ai'],
      ['Nikkei Asia · Tech','https://asia.nikkei.com/Business/Tech','Negocios, tecnología y cadenas de suministro en Asia.','nikkei-ai'],
      ['AI Singapore','https://aisingapore.org/','Programas de investigación y adopción de IA.','ai-singapore'],
      ['BAAI','https://www.baai.ac.cn/','Instituto de investigación de Beijing.'],
      ['RIKEN AIP','https://www.riken.jp/en/research/labs/aip/','Centro japonés de investigación en IA.','riken-aip']
    ]],
    ['africa','Centros y medios · África',[
      ['TechCabal','https://techcabal.com/','Tecnología y negocios en África.','techcabal-ai'],
      ['Techpoint Africa','https://techpoint.africa/','Startups y economía digital africana.','techpoint-ai'],
      ['Disrupt Africa','https://disruptafrica.com/','Noticias del ecosistema de startups.','disrupt-africa-ai'],
      ['AI4D Africa','https://ai4d.ai/','Programas de inteligencia artificial para el desarrollo.'],
      ['Masakhane','https://www.masakhane.io/','Investigación abierta sobre lenguas africanas.']
    ]],
    ['oceania','Centros y medios · Oceanía',[
      ['Startup Daily','https://www.startupdaily.net/','Cobertura de startups y tecnología en Oceanía.','startup-daily-ai'],
      ['CSIRO Data61','https://www.csiro.au/en/about/people/business-units/data61','Investigación australiana sobre datos, IA y sistemas digitales.','csiro-data61'],
      ['Australian Financial Review · Tech','https://www.afr.com/technology','Tecnología y empresas australianas.','afr-ai'],
      ['Australian AI Institute · UTS','https://www.uts.edu.au/research/australian-artificial-intelligence-institute','Investigación aplicada de la Universidad de Tecnología de Sídney.']
    ]]
  ];

  const sourceLibrary = etapa.routes.lecturas;
  etapa.routes.lecturas = d => {
    const groups = new Map((d.stage.references || []).map(([id,label,rows]) => [id,[id,label,[...rows]]]));
    for (const [id,label,rows] of references) {
      if (groups.has(id)) groups.get(id)[2].push(...rows);
      else groups.set(id,[id,label,rows]);
    }
    return sourceLibrary({...d,stage:{...d.stage,references:[...groups.values()]}});
  };

  function editionDate(today) {
    const day = new Date(today + 'T12:00:00Z');
    day.setUTCDate(day.getUTCDate() - (day.getUTCDay() + 6) % 7);
    return day.toISOString().slice(0,10);
  }
  etapa.edition = d => {
    const data = d.pulso || {};
    const today = d.today();
    const week = editionDate(today);
    const approved = Object.values(data.approved || {}).filter(entry =>
      entry.week <= week && d.dayKey(entry.date) <= today).sort((a,b) => b.week.localeCompare(a.week));
    const live = data.version === 1 && data.week === week &&
      d.dayKey(data.generatedAt) <= today ? data : null;
    return {week, live, current:approved.find(entry => entry.week === week), past:approved.find(entry => entry.week < week), approved};
  };

  etapa.routes['pulso-semanal'] = d => {
    const {esc,fmtDay,dayKey} = d;
    const {week,live,current,past,approved} = etapa.edition(d);
    const requested = d.query.edicion;
    const selected = requested ? approved.find(entry => entry.week === requested) : current;
    const pastLink = past && !requested ?
      '<p><a class="card__link" href="#/pulso-semanal?edicion=' + encodeURIComponent(past.week) +
      '">Última edición aprobada · ' + esc(fmtDay(past.week)) + '</a></p>' : '';
    const report = selected ? '<p class="stage-meta">' + (selected.week === week ? 'Edición aprobada' : 'Edición aprobada · Archivo') +
      ' · Aprobada el ' + esc(fmtDay(dayKey(selected.date))) + '</p><div class="module-grid">' +
      selected.items.map(row => '<article class="dash-card"><p class="stage-meta">' + esc(row.area) +
        '</p><h2>' + esc(row.title) + '</h2><p><strong>Qué revisar</strong> ' + esc(row.review) +
        '</p><p><strong>Acción propuesta</strong> ' + esc(row.action) +
        '</p><p><a href="' + esc(row.url) + '" target="_blank" rel="noopener noreferrer">' + esc(row.source) +
        '</a> · ' + esc(fmtDay(dayKey(row.date))) + '</p></article>').join('') + '</div>' : '';
    const auto = '<h2 class="block-title">Selección automática</h2>' +
      (live ? '<p class="stage-meta">Corte del ' + esc(fmtDay(live.windowFrom)) + ' al ' + esc(fmtDay(live.windowTo)) +
        ' · Actualizado a las ' + esc(d.fmtTime(live.generatedAt)) + ' (Lima)</p>' : '') +
      (live?.selection?.length ? '<ol class="dash-lines">' + live.selection.map(row =>
        '<li><a href="' + esc(row.url) + '" target="_blank" rel="noopener noreferrer">' + esc(row.title) +
        '</a><p>' + esc(row.source) + ' · ' + esc(fmtDay(dayKey(row.date))) + '</p></li>').join('') +
        '</ol>' : '<p class="empty">La selección de esta edición se está preparando.</p>');
    return '<header class="dash-heading"><div><h1>Pulso semanal</h1><p>Edición del ' +
      esc(fmtDay(selected?.week || week)) + '</p></div></header>' + report +
      (requested && selected ? '<p><a href="#/pulso-semanal">Volver a la edición vigente</a></p>' : pastLink + auto);
  };

})();

