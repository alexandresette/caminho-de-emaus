// h('p.suave', { title: 'x' }, 'texto', filho): cria elementos sem innerHTML, então nada do que
// as pessoas digitam vira HTML.
export function h(seletor, ...resto) {
  const [tag, ...classes] = seletor.split('.');
  const el = document.createElement(tag || 'div');
  if (classes.length) el.className = classes.join(' ');
  for (const x of resto.flat()) {
    if (x == null || x === false) continue;
    if (typeof x === 'object' && !(x instanceof Node)) {
      for (const [k, v] of Object.entries(x)) {
        if (k === 'cor') el.style.setProperty('--c', v);
        else if (k in el) el[k] = v;
        else el.setAttribute(k, v);
      }
    } else el.append(x);
  }
  return el;
}
export const ponto = cor => h('span.ponto', { cor });
