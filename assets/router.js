// Compatibilidad con los enlaces compartidos.
const aliases = {
  edicion: ['hoy', 'edicion'],
  'noticias-clave': ['noticias'],
  semana: ['pulso-semanal', 'preparar'],
  'ideas-original': ['ideas']
};

export function resolveRoute(hash) {
  const [path, query = ''] = hash.replace(/^#\//, '').split(/\?(.*)/s);
  const [requested, ...parts] = (path || 'hoy').split('/');
  const [route, view] = Object.hasOwn(aliases, requested) ? aliases[requested] : [requested];
  const params = new URLSearchParams(query);
  if (view && !params.has('vista')) params.set('vista', view);
  let arg;
  try { arg = parts.length ? decodeURIComponent(parts.join('/')) : undefined; }
  catch { arg = parts.join('/'); }
  const suffix = params.size ? '?' + params.toString() : '';
  return {route, arg, hash: '#/' + [route, ...parts].join('/') + suffix};
}

