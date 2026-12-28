import { miles, type Paso } from './tipos';

export type Base = 2 | 8 | 10 | 16;
export const NOMBRES: Record<Base, string> = { 2: 'binario', 8: 'octal', 10: 'decimal', 16: 'hexadecimal' };

const MAXIMO = 2n ** 128n - 1n;
const DIGITOS = '0123456789ABCDEF';
const VALIDOS: Record<Base, RegExp> = { 2: /^[01]+$/, 8: /^[0-7]+$/, 10: /^\d+$/, 16: /^[0-9A-F]+$/ };

/** Quita separadores sin cambiar el valor. En decimal y octal solo se admiten grupos de tres bien puestos. */
function limpiar(texto: string, base: Base): string {
  const t = texto.trim().toUpperCase();
  if (base === 2) return t.replace(/\s+/g, '');
  if (base === 16) return t.replace(/\s+/g, '').replace(/^0X/, '');
  if (/^\d{1,3}([. ]\d{3})+$/.test(t)) return t.replace(/[. ]/g, '');
  return t;
}

export function leer(texto: string, base: Base): bigint {
  const t = limpiar(texto, base);
  if (!t) throw new Error('Escribe un número.');
  if (!VALIDOS[base].test(t)) {
    const permitido = { 2: 'los dígitos 0 y 1', 8: 'dígitos del 0 al 7', 10: 'números enteros sin signo ni decimales', 16: 'dígitos del 0 al 9 y letras de la A a la F' }[base];
    throw new Error(`En ${NOMBRES[base]} solo se admiten ${permitido}.`);
  }
  let n = 0n;
  for (const d of t) {
    n = n * BigInt(base) + BigInt(DIGITOS.indexOf(d));
    if (n > MAXIMO) throw new Error('El máximo es de 128 bits, el tamaño de una dirección IPv6.');
  }
  return n;
}

const crudo = (n: bigint, base: Base) => n.toString(base).toUpperCase();

export function formatear(n: bigint, base: Base): string {
  const s = crudo(n, base);
  if (base === 16) return s;
  if (base === 2) return s.replace(/\B(?=(.{4})+$)/g, ' ');
  return miles(s as unknown as bigint);
}

function divisiones(n: bigint, base: Base): Paso {
  const b = BigInt(base);
  const filas: string[][] = [];
  let q = n;
  do {
    const r = q % b;
    filas.push([`${miles(q)} ÷ ${base}`, miles(q / b), r > 9n ? `${r} = ${DIGITOS[Number(r)]}` : `${r}`]);
    q /= b;
  } while (q > 0n);
  return {
    titulo: `Decimal a ${NOMBRES[base]}: divisiones sucesivas entre ${base}`,
    explicacion: `Divide entre ${base} y anota el resto. Repite con el cociente hasta llegar a 0. Los restos, leídos de abajo hacia arriba, forman el número.`,
    columnas: ['División', 'Cociente', 'Resto'],
    filas,
    resultado: formatear(n, base),
  };
}

function posicional(digitos: string, base: Base): Paso {
  const filas = [...digitos].map((d, i) => {
    const exp = digitos.length - 1 - i;
    const valor = DIGITOS.indexOf(d);
    const peso = BigInt(base) ** BigInt(exp);
    return [d, `${base}^${exp} = ${miles(peso)}`, `${valor} × ${miles(peso)} = ${miles(BigInt(valor) * peso)}`];
  });
  return {
    titulo: `${NOMBRES[base][0].toUpperCase()}${NOMBRES[base].slice(1)} a decimal: suma por posiciones`,
    explicacion: `Cada dígito vale su número multiplicado por ${base} elevado a su posición, contando desde 0 por la derecha. La suma de la última columna es el valor decimal.`,
    columnas: ['Dígito', 'Peso', 'Aporta'],
    filas,
    resultado: miles(leer(digitos, base)),
  };
}

function agrupar(n: bigint, destino: 8 | 16): Paso {
  const ancho = destino === 16 ? 4 : 3;
  const bits = crudo(n, 2);
  const rellenos = bits.padStart(Math.ceil(bits.length / ancho) * ancho, '0');
  const filas = rellenos.match(new RegExp(`.{${ancho}}`, 'g'))!.map((g) => [g, DIGITOS[parseInt(g, 2)]]);
  return {
    titulo: `Binario a ${NOMBRES[destino]}: grupos de ${ancho} bits`,
    explicacion: `Separa el binario en grupos de ${ancho} desde la derecha (se completan ceros a la izquierda) y convierte cada grupo en un dígito.`,
    columnas: [`Grupo de ${ancho} bits`, 'Dígito'],
    filas,
    resultado: formatear(n, destino),
  };
}

function expandir(digitos: string, origen: 8 | 16): Paso {
  const ancho = origen === 16 ? 4 : 3;
  return {
    titulo: `${origen === 16 ? 'Hexadecimal' : 'Octal'} a binario: cada dígito son ${ancho} bits`,
    explicacion: `Reemplaza cada dígito por sus ${ancho} bits y júntalos en el mismo orden. Los ceros del principio se pueden quitar.`,
    columnas: ['Dígito', `${ancho} bits`],
    filas: [...digitos].map((d) => [d, DIGITOS.indexOf(d).toString(2).padStart(ancho, '0')]),
    resultado: formatear(leer(digitos, origen), 2),
  };
}

/** Pasos para pasar desde la base que escribió la persona a las otras tres. */
export function pasosBases(n: bigint, origen: Base, texto?: string): Paso[] {
  const digitos = texto ? limpiar(texto, origen) : crudo(n, origen);
  if (origen === 10) return [divisiones(n, 2), divisiones(n, 8), divisiones(n, 16)];
  if (origen === 2) return [posicional(digitos, 2), agrupar(n, 8), agrupar(n, 16)];
  const bin = expandir(digitos, origen);
  return [posicional(digitos, origen), bin, agrupar(n, origen === 16 ? 8 : 16)];
}
