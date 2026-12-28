import { miles, type Paso } from './tipos';

const PESOS = [128, 64, 32, 16, 8, 4, 2, 1];

export function aNumero(ip: string): number {
  const partes = ip.trim().split('.');
  if (partes.length !== 4) throw new Error('Una IPv4 tiene cuatro números separados por puntos.');
  return partes.reduce((acc, p) => {
    if (!/^(0|[1-9]\d{0,2})$/.test(p) || Number(p) > 255)
      throw new Error('Cada número de la IPv4 va de 0 a 255, sin ceros a la izquierda.');
    return acc * 256 + Number(p);
  }, 0);
}

export const octetos = (n: number) => [24, 16, 8, 0].map((d) => Math.floor(n / 2 ** d) % 256);
export const aTexto = (n: number) => octetos(n).join('.');
const bin8 = (o: number) => o.toString(2).padStart(8, '0');
const binario = (n: number) => octetos(n).map(bin8).join('.');
const mascaraDe = (p: number) => (p === 0 ? 0 : 2 ** 32 - 2 ** (32 - p));

export function leerPrefijo(texto: string): number {
  const t = texto.trim().replace(/^\//, '');
  if (!t) throw new Error('Falta la máscara o el prefijo.');
  if (/^\d{1,2}$/.test(t)) {
    if (Number(t) > 32) throw new Error('El prefijo IPv4 va de 0 a 32.');
    return Number(t);
  }
  const m = aNumero(t);
  for (let p = 0; p <= 32; p++) if (mascaraDe(p) === m) return p;
  throw new Error('Máscara no válida: en binario debe tener primero todos los unos y después todos los ceros.');
}

const RANGOS: [string, number, string][] = [
  ['255.255.255.255', 32, 'Broadcast limitado'],
  ['0.0.0.0', 8, 'Reservada («esta red»)'],
  ['10.0.0.0', 8, 'Privada'],
  ['100.64.0.0', 10, 'Compartida para CGNAT'],
  ['127.0.0.0', 8, 'Loopback (el propio equipo)'],
  ['169.254.0.0', 16, 'Enlace local (autoasignada)'],
  ['172.16.0.0', 12, 'Privada'],
  ['192.0.0.0', 24, 'Reservada para protocolos de la IETF'],
  ['192.0.2.0', 24, 'Reservada para documentación'],
  ['192.168.0.0', 16, 'Privada'],
  ['198.18.0.0', 15, 'Reservada para pruebas de rendimiento'],
  ['198.51.100.0', 24, 'Reservada para documentación'],
  ['203.0.113.0', 24, 'Reservada para documentación'],
  ['224.0.0.0', 4, 'Multicast'],
  ['240.0.0.0', 4, 'Reservada'],
];

export function analizarIPv4(entradaIp: string, entradaMascara: string) {
  const [ipTexto, sufijo, sobra] = entradaIp.trim().split('/');
  if (sobra !== undefined) throw new Error('Solo puede haber una barra «/».');
  const ip = aNumero(ipTexto);
  if (sufijo !== undefined && entradaMascara.trim() && leerPrefijo(sufijo) !== leerPrefijo(entradaMascara))
    throw new Error('El prefijo de la IP y el campo máscara no coinciden.');
  const prefijo = leerPrefijo(sufijo ?? entradaMascara);
  const mascara = mascaraDe(prefijo);
  const wildcard = 2 ** 32 - 1 - mascara;
  const tamano = 2 ** (32 - prefijo);
  const red = ip - (ip % tamano);
  const ultimaDir = red + tamano - 1;
  const clasica = prefijo <= 30;
  const primer = octetos(ip)[0];
  const tipo = RANGOS.find(([base, p]) => ip - (ip % 2 ** (32 - p)) === aNumero(base))?.[2] ?? 'Pública';

  return {
    ip: aTexto(ip),
    prefijo,
    mascara: aTexto(mascara),
    wildcard: aTexto(wildcard),
    red: aTexto(red),
    broadcast: clasica ? aTexto(ultimaDir) : null,
    primero: aTexto(clasica ? red + 1 : red),
    ultimo: aTexto(clasica ? ultimaDir - 1 : ultimaDir),
    hosts: clasica ? tamano - 2 : tamano,
    total: tamano,
    clase: primer < 128 ? 'A' : primer < 192 ? 'B' : primer < 224 ? 'C' : primer < 240 ? 'D' : 'E',
    tipo,
    ipBinario: binario(ip),
    mascaraBinario: binario(mascara),
    ipHex: octetos(ip).map((o) => o.toString(16).padStart(2, '0').toUpperCase()).join('.'),
    ipOctal: octetos(ip).map((o) => o.toString(8).padStart(3, '0')).join('.'),
    ipDecimal: miles(ip),
    pasos: pasos(ip, prefijo),
  };
}

function pasos(ip: number, prefijo: number): Paso[] {
  const mascara = mascaraDe(prefijo);
  const tamano = 2 ** (32 - prefijo);
  const red = ip - (ip % tamano);
  const ult = red + tamano - 1;
  const oIp = octetos(ip), oM = octetos(mascara), oR = octetos(red), oB = octetos(ult);
  const nombres = ['1.º', '2.º', '3.º', '4.º'];

  const lista: Paso[] = [
    {
      titulo: 'Cada número de la IP en binario',
      explicacion: 'Un octeto son 8 bits con pesos fijos. Pon un 1 en los pesos que, sumados, dan el número.',
      columnas: ['Octeto', 'Valor', ...PESOS.map(String), 'Suma'],
      filas: oIp.map((v, i) => [nombres[i], String(v), ...bin8(v).split(''), PESOS.filter((_, j) => bin8(v)[j] === '1').join(' + ') || '0']),
      resultado: binario(ip),
    },
    {
      titulo: `Máscara de /${prefijo}`,
      explicacion: `El prefijo indica cuántos bits de red hay: ${prefijo} unos seguidos y ${32 - prefijo} ceros.`,
      columnas: ['Octeto', 'Bits', 'Decimal'],
      filas: oM.map((v, i) => [nombres[i], bin8(v), String(v)]),
      resultado: aTexto(mascara),
    },
    {
      titulo: 'Dirección de red: IP AND máscara',
      explicacion: 'Compara bit a bit. El resultado es 1 solo si el bit de la IP y el de la máscara son 1.',
      columnas: ['Octeto', 'IP', 'Máscara', 'Red', 'Decimal'],
      filas: oIp.map((v, i) => [nombres[i], bin8(v), bin8(oM[i]), bin8(oR[i]), String(oR[i])]),
      resultado: aTexto(red),
    },
  ];

  if (prefijo <= 30) {
    lista.push(
      {
        titulo: 'Broadcast: red OR wildcard',
        explicacion: 'La wildcard es la máscara invertida. Al sumarla a la red, todos los bits de host quedan en 1.',
        columnas: ['Octeto', 'Red', 'Wildcard', 'Broadcast', 'Decimal'],
        filas: oR.map((v, i) => [nombres[i], bin8(v), bin8(255 - oM[i]), bin8(oB[i]), String(oB[i])]),
        resultado: aTexto(ult),
      },
      {
        titulo: 'Rango y cantidad de hosts',
        explicacion: 'La primera dirección identifica la red y la última es el broadcast, por eso no se asignan a equipos.',
        columnas: ['Dato', 'Operación', 'Resultado'],
        filas: [
          ['Bits de host', `32 − ${prefijo}`, String(32 - prefijo)],
          ['Direcciones totales', `2^${32 - prefijo}`, miles(tamano)],
          ['Hosts utilizables', `${miles(tamano)} − 2`, miles(tamano - 2)],
          ['Primer host', 'red + 1', aTexto(red + 1)],
          ['Último host', 'broadcast − 1', aTexto(ult - 1)],
        ],
      },
    );
  } else {
    lista.push({
      titulo: `Caso especial /${prefijo}`,
      explicacion: prefijo === 31
        ? 'En un enlace punto a punto (RFC 3021) se usan las dos direcciones y no hay broadcast.'
        : 'Un /32 identifica un único equipo: no hay rango ni broadcast.',
      columnas: ['Dato', 'Resultado'],
      filas: prefijo === 31
        ? [['Primera dirección', aTexto(red)], ['Segunda dirección', aTexto(ult)]]
        : [['Única dirección', aTexto(red)]],
    });
  }
  return lista;
}
