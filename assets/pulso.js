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

  const featured = [
    ['Legal','El fraude con IA exige revisar cómo se conserva evidencia','La discusión peruana sobre la Ley 32314 pone el foco en la trazabilidad de los incidentes. Para gestionar el riesgo conviene documentar el proceso interno de respuesta.','Pedir a Legal y Tecnología un protocolo breve para preservar registros y derivar casos de suplantación o fraude.','Análisis de Enfoque Derecho','https://enfoquederecho.com/esta-realmente-preparada-la-legislacion-penal-peruana-para-combatir-la-estafa-mediante-inteligencia-artificial-analisis-de-la-ley-n-o-32314/'],
    ['Finanzas','Pedir evidencia de retorno antes de ampliar el gasto','Las notas sobre retorno de la IA recogen expectativas de mercado. Para la empresa, la decisión depende de métricas propias y de los costos de revisión y operación.','Separar costo recurrente, ahorro observado y costo de supervisión. Fijar un umbral de éxito antes de ampliar cualquier piloto.','Cobertura de Bloomberg Línea','https://bloomberglinea-bloomberglinea-prod.cdn.arcpublishing.com/mercados/por-que-hay-dudas-sobre-la-ia-en-los-mercadosesto-ve-un-gigante-de-la-gestion-de-fondos/'],
    ['Administración','Hacer visible qué IA se usa en el trabajo','El uso de asistentes para redactar, analizar documentos y automatizar procesos puede extenderse antes de que la organización tenga reglas claras.','Levantar un inventario de herramientas, responsables, tareas y tipos de datos. Elegir un proceso repetitivo y medir tiempo y errores.','Guía de Business Empresarial','https://www.businessempresarial.com.pe/tu-empresa-sabe-que-herramientas-de-ia-utilizan-sus-trabajadores-cinco-medidas-para-evitar-riesgos/'],
    ['Tecnología','Probar permisos antes de conectar agentes a pagos','La posibilidad de iniciar pagos mediante agentes hace que el control de autorizaciones y la trazabilidad formen parte del diseño del piloto.','Si se prueba un agente, empezar en un entorno de prueba, con datos ficticios, permisos mínimos, topes y aprobación humana antes de un pago.','Cobertura de Mercado Negro','https://www.mercadonegro.pe/economia/pagos-compras-ia/']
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

  etapa.routes['pulso-semanal'] = ({esc}) =>
    '<header class="dash-heading"><div><h1>Pulso semanal</h1><p>Edición del 23 al 29 de noviembre de 2026</p></div></header>' +
    '<p class="stage-meta">Lectura editorial · Perú primero</p>' +
    '<p>Prioriza pilotos que puedan medirse y supervisarse. Esta semana, la evidencia sobre retorno, el uso interno de asistentes y los posibles pagos con agentes apuntan a una misma decisión: acordar los controles antes de escalar.</p>' +
    '<div class="module-grid">' + featured.map(([area,title,conclusion,action,label,url]) =>
      '<article class="dash-card"><p class="stage-meta">' + esc(area) + '</p><h2>' + esc(title) + '</h2><p>' + esc(conclusion) + '</p><p><strong>Acción propuesta</strong> ' + esc(action) + '</p><p><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + ' ↗</a></p></article>').join('') +
    '</div><p><a class="btn btn--ghost" href="#/noticias-clave?vista=semana&amp;formato=rapido">Ver las noticias recientes</a> <a class="btn btn--ghost" href="#/ideas">Abrir mis ideas</a></p>';

})();(() => {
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

  const featured = [
    ['Legal','El fraude con IA exige revisar cómo se conserva evidencia','La discusión peruana sobre la Ley 32314 pone el foco en la trazabilidad de los incidentes. Para gestionar el riesgo conviene documentar el proceso interno de respuesta.','Pedir a Legal y Tecnología un protocolo breve para preservar registros y derivar casos de suplantación o fraude.','Análisis de Enfoque Derecho','https://enfoquederecho.com/esta-realmente-preparada-la-legislacion-penal-peruana-para-combatir-la-estafa-mediante-inteligencia-artificial-analisis-de-la-ley-n-o-32314/'],
    ['Finanzas','Pedir evidencia de retorno antes de ampliar el gasto','Las notas sobre retorno de la IA recogen expectativas de mercado. Para la empresa, la decisión depende de métricas propias y de los costos de revisión y operación.','Separar costo recurrente, ahorro observado y costo de supervisión. Fijar un umbral de éxito antes de ampliar cualquier piloto.','Cobertura de Bloomberg Línea','https://bloomberglinea-bloomberglinea-prod.cdn.arcpublishing.com/mercados/por-que-hay-dudas-sobre-la-ia-en-los-mercadosesto-ve-un-gigante-de-la-gestion-de-fondos/'],
    ['Administración','Hacer visible qué IA se usa en el trabajo','El uso de asistentes para redactar, analizar documentos y automatizar procesos puede extenderse antes de que la organización tenga reglas claras.','Levantar un inventario de herramientas, responsables, tareas y tipos de datos. Elegir un proceso repetitivo y medir tiempo y errores.','Guía de Business Empresarial','https://www.businessempresarial.com.pe/tu-empresa-sabe-que-herramientas-de-ia-utilizan-sus-trabajadores-cinco-medidas-para-evitar-riesgos/'],
    ['Tecnología','Probar permisos antes de conectar agentes a pagos','La posibilidad de iniciar pagos mediante agentes hace que el control de autorizaciones y la trazabilidad formen parte del diseño del piloto.','Si se prueba un agente, empezar en un entorno de prueba, con datos ficticios, permisos mínimos, topes y aprobación humana antes de un pago.','Cobertura de Mercado Negro','https://www.mercadonegro.pe/economia/pagos-compras-ia/']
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

  etapa.routes['pulso-semanal'] = ({esc}) =>
    '<header class="dash-heading"><div><h1>Pulso semanal</h1><p>Edición del 23 al 29 de noviembre de 2026</p></div></header>' +
    '<p class="stage-meta">Lectura editorial · Perú primero</p>' +
    '<p>Prioriza pilotos que puedan medirse y supervisarse. Esta semana, la evidencia sobre retorno, el uso interno de asistentes y los posibles pagos con agentes apuntan a una misma decisión: acordar los controles antes de escalar.</p>' +
    '<div class="module-grid">' + featured.map(([area,title,conclusion,action,label,url]) =>
      '<article class="dash-card"><p class="stage-meta">' + esc(area) + '</p><h2>' + esc(title) + '</h2><p>' + esc(conclusion) + '</p><p><strong>Acción propuesta</strong> ' + esc(action) + '</p><p><a href="' + esc(url) + '" target="_blank" rel="noopener noreferrer">' + esc(label) + ' ↗</a></p></article>').join('') +
    '</div><p><a class="btn btn--ghost" href="#/noticias-clave?vista=semana&amp;formato=rapido">Ver las noticias recientes</a> <a class="btn btn--ghost" href="#/ideas">Abrir mis ideas</a></p>';

  const home = etapa.home;
  etapa.home = (...args) => home(...args).replace('Radar global</a></div></header>', 'Radar global</a><a class="btn btn--ghost" href="#/pulso-semanal">Pulso semanal</a></div></header>');
  const more = etapa.routes.mas;
  etapa.routes.mas = d => more(d).replace('<li><a href="#/lecturas">', '<li><a href="#/pulso-semanal">Pulso semanal</a></li><li><a href="#/lecturas">');
})();
