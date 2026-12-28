import type { Paso } from '../lib/tipos';

export const $ = <T extends HTMLElement = HTMLInputElement>(id: string) => document.getElementById(id) as T;

function crear(etiqueta: string, clase: string, texto?: string) {
  const el = document.createElement(etiqueta);
  el.className = clase;
  if (texto !== undefined) el.textContent = texto;
  return el;
}

export function mostrarPasos(pasos: Paso[]) {
  $('logica').hidden = pasos.length === 0;
  $('pasos').replaceChildren(
    ...pasos.map((p) => {
      const caja = crear('article', 'min-w-0');
      caja.append(crear('h3', 'font-semibold text-lima', p.titulo), crear('p', 'mt-1 mb-3 max-w-prose text-sm text-suave', p.explicacion));
      const marco = crear('div', 'overflow-x-auto rounded-md border border-borde');
      marco.tabIndex = 0;
      const tabla = crear('table', 'w-full text-left font-mono text-xs');
      const cabecera = crear('tr', 'bg-campo font-sans text-suave');
      cabecera.append(...p.columnas.map((c) => crear('th', 'px-3 py-2 font-medium whitespace-nowrap', c)));
      tabla.append(cabecera, ...p.filas.map((f) => {
        const tr = crear('tr', 'border-t border-borde');
        tr.append(...f.map((c) => crear('td', 'px-3 py-1.5 whitespace-nowrap', c)));
        return tr;
      }));
      marco.append(tabla);
      caja.append(marco);
      if (p.resultado) caja.append(crear('p', 'mt-2 font-mono text-sm break-all', `Resultado: ${p.resultado}`));
      return caja;
    }),
  );
}

export function mostrarError(id: string, mensaje: string, campo?: string) {
  $<HTMLElement>(id).textContent = mensaje;
  if (campo) $(campo).setAttribute('aria-invalid', String(Boolean(mensaje)));
}
