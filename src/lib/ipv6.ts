import { miles, type Paso } from './tipos';
import { aNumero } from './ipv4';

const hex4 = (g: number) => g.toString(16).padStart(4, '0');

export function leerPrefijo6(texto: string): number {
  const t = texto.trim().replace(/^\//, '');
  if (!/^\d{1,3}$/.test(t) || Number(t) > 128) throw new Error('El prefijo IPv6 va de 0 a 128.');
  return Number(t);
}

/** Devuelve los 8 grupos de 16 bits. */
export function grupos(texto: string): number[] {
  let t = texto.trim().toLowerCase();
  if (!t) throw new Error('Escribe una dirección IPv6.');
  if (t.includes('%')) throw new Error('Quita la zona (lo que va después de «%»).');
  const v4 = t.match(/^(.*:)(\d+\.\d+\.\d+\.\d+)$/);
  if (v4) {
    const n = aNumero(v4[2]);
    t = v4[1] + Math.floor(n / 65536).toString(16) + ':' + (n % 65536).toString(16);
  }
  const mitades = t.split('::');
  if (mitades.length > 2) throw new Error('«::» solo puede aparecer una vez.');
  const partir = (s: string) => (s ? s.split(':') : []);
  const izq = partir(mitades[0]);
  const der = mitades.length === 2 ? partir(mitades[1]) : [];
  if ([...izq, ...der].some((g) => !/^[0-9a-f]{1,4}$/.test(g)))
    throw new Error('Cada grupo tiene de 1 a 4 dígitos hexadecimales.');
  const faltan = 8 - izq.length - der.length;
  if (mitades.length === 2 ? faltan < 1 : faltan !== 0) throw new Error('La dirección debe completar exactamente 8 grupos.');
  return [...izq, ...Array(mitades.length === 2 ? faltan : 0).fill('0'), ...der].map((g) => parseInt(g, 16));
}

/** Forma comprimida según RFC 5952. */
export function comprimir(g: number[]): string {
  if (g.slice(0, 5).every((x) => x === 0) && g[5] === 0xffff)
    return `::ffff:${g[6] >> 8}.${g[6] & 255}.${g[7] >> 8}.${g[7] & 255}`;
  let mejor = -1, largo = 1;
  for (let i = 0; i < 8; i++) {
    let j = i;
    while (j < 8 && g[j] === 0) j++;
    if (j - i > largo) { mejor = i; largo = j - i; }
  }
  const h = g.map((x) => x.toString(16));
  if (mejor < 0) return h.join(':');
  return `${h.slice(0, mejor).join(':')}::${h.slice(mejor + largo).join(':')}`;
}

export const completa = (g: number[]) => g.map(hex4).join(':');

export function aplicarPrefijo(g: number[], p: number) {
  const mascaras = g.map((_, i) => {
    const bits = Math.max(0, Math.min(16, p - i * 16));
    return (0xffff << (16 - bits)) & 0xffff;
  });
  return {
    mascaras,
    red: g.map((x, i) => x & mascaras[i]),
    ultima: g.map((x, i) => (x & mascaras[i]) | (~mascaras[i] & 0xffff)),
  };
}

function tipo(g: number[]): string {
  const ceros = (n: number) => g.slice(0, n).every((x) => x === 0);
  if (ceros(8)) return 'Sin especificar';
  if (ceros(7) && g[7] === 1) return 'Loopback (el propio equipo)';
  if (ceros(5) && g[5] === 0xffff) return 'IPv4 mapeada';
  if ((g[0] & 0xffc0) === 0xfe80) return 'Enlace local';
  if ((g[0] & 0xfe00) === 0xfc00) return 'Local única (privada)';
  if ((g[0] & 0xff00) === 0xff00) return 'Multicast';
  if ((g[0] === 0x2001 && g[1] === 0x0db8) || (g[0] === 0x3fff && (g[1] & 0xf000) === 0)) return 'Reservada para documentación';
  if ((g[0] & 0xe000) === 0x2000) return 'Unicast global';
  return 'Otra o reservada';
}

export function analizarIPv6(entrada: string, entradaPrefijo: string) {
  const [dir, sufijo, sobra] = entrada.trim().split('/');
  if (sobra !== undefined) throw new Error('Solo puede haber una barra «/».');
  const g = grupos(dir);
  if (sufijo !== undefined && entradaPrefijo.trim() && leerPrefijo6(sufijo) !== leerPrefijo6(entradaPrefijo))
    throw new Error('El prefijo de la dirección y el campo prefijo no coinciden.');
  const textoPrefijo = sufijo ?? (entradaPrefijo.trim() || undefined);
  const prefijo = textoPrefijo === undefined ? null : leerPrefijo6(textoPrefijo);
  const rango = prefijo === null ? null : aplicarPrefijo(g, prefijo);
  const entero = g.reduce((a, x) => (a << 16n) | BigInt(x), 0n);

  return {
    prefijo,
    completa: completa(g),
    comprimida: comprimir(g),
    tipo: tipo(g),
    red: rango ? comprimir(rango.red) : null,
    ultima: rango ? comprimir(rango.ultima) : null,
    total: prefijo === null ? null : miles(1n << BigInt(128 - prefijo)),
    binario: g.map((x) => x.toString(2).padStart(16, '0')).join(' '),
    decimal: miles(entero),
    pasos: pasos(g, prefijo),
  };
}

const bin16 = (x: number) => x.toString(2).padStart(16, '0');

function pasos(g: number[], prefijo: number | null): Paso[] {
  const lista: Paso[] = [
    {
      titulo: 'Los 8 grupos, completos',
      explicacion: '«::» reemplaza uno o más grupos de ceros. Cada grupo se rellena con ceros a la izquierda hasta tener 4 dígitos, que equivalen a 16 bits.',
      columnas: ['Grupo', 'Completo', 'Sin ceros a la izquierda', 'Binario'],
      filas: g.map((x, i) => [String(i + 1), hex4(x), x.toString(16), bin16(x)]),
      resultado: completa(g),
    },
    {
      titulo: 'Cómo se comprime',
      explicacion: 'Según RFC 5952: se quitan los ceros iniciales de cada grupo, se usan minúsculas y la racha más larga de dos o más grupos en cero se cambia por «::» (si hay empate, la primera).',
      columnas: ['Regla', 'Resultado'],
      filas: [
        ['Sin ceros a la izquierda', g.map((x) => x.toString(16)).join(':')],
        ['Con «::» cuando corresponde', comprimir(g)],
      ],
    },
  ];
  if (prefijo !== null) {
    const { mascaras, red, ultima } = aplicarPrefijo(g, prefijo);
    lista.push({
      titulo: `Prefijo /${prefijo}: primera y última dirección`,
      explicacion: `Los primeros ${prefijo} bits se conservan. Los ${128 - prefijo} restantes van en 0 para la primera dirección y en 1 para la última.`,
      columnas: ['Grupo', 'Bits del prefijo', 'Dirección', 'Máscara', 'Primera', 'Última'],
      filas: g.map((x, i) => [String(i + 1), String(Math.max(0, Math.min(16, prefijo - i * 16))), hex4(x), hex4(mascaras[i]), hex4(red[i]), hex4(ultima[i])]),
      resultado: `${comprimir(red)}/${prefijo}`,
    });
  }
  return lista;
}
