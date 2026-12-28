import type { Paso } from './tipos';
import { grupos, comprimir, completa, leerPrefijo6, aplicarPrefijo } from './ipv6';

const FORMATOS = [/^([0-9a-f]{2}:){5}[0-9a-f]{2}$/, /^([0-9a-f]{2}-){5}[0-9a-f]{2}$/, /^([0-9a-f]{4}\.){2}[0-9a-f]{4}$/, /^[0-9a-f]{12}$/];
const hex2 = (b: number) => b.toString(16).padStart(2, '0');
const bin8 = (b: number) => b.toString(2).padStart(8, '0');

export function analizarMAC(entradaMac: string, entradaPrefijo: string) {
  const t = entradaMac.trim().toLowerCase();
  if (!FORMATOS.some((f) => f.test(t))) throw new Error('Una MAC tiene 12 dígitos hexadecimales, separados siempre igual (con «:», «-» o el formato de Cisco).');
  const bytes = t.replace(/[^0-9a-f]/g, '').match(/../g)!.map((h) => parseInt(h, 16));
  const eui = [...bytes.slice(0, 3), 0xff, 0xfe, ...bytes.slice(3)];
  eui[0] ^= 0x02;
  const cuatro = [0, 2, 4, 6].map((i) => eui[i] * 256 + eui[i + 1]);
  const id = cuatro.map((x) => x.toString(16).padStart(4, '0')).join(':');
  const enlaceLocal = comprimir([0xfe80, 0, 0, 0, ...cuatro]);

  let global: string | null = null;
  if (entradaPrefijo.trim()) {
    const [dir, sufijo, sobra] = entradaPrefijo.trim().split('/');
    if (sufijo === undefined || sobra !== undefined || leerPrefijo6(sufijo) !== 64)
      throw new Error('EUI-64 necesita un prefijo /64, escrito como dirección/64.');
    global = comprimir([...aplicarPrefijo(grupos(dir), 64).red.slice(0, 4), ...cuatro]);
  }

  const mac = bytes.map(hex2).join(':');
  const pasos: Paso[] = [
    {
      titulo: 'Partir la MAC e insertar ff:fe',
      explicacion: 'La MAC tiene 48 bits. Se divide en dos mitades de 24 y se intercalan los 16 bits ff:fe para llegar a 64.',
      columnas: ['Parte', 'Valor'],
      filas: [
        ['Primera mitad', bytes.slice(0, 3).map(hex2).join(':')],
        ['Se inserta', 'ff:fe'],
        ['Segunda mitad', bytes.slice(3).map(hex2).join(':')],
      ],
    },
    {
      titulo: 'Invertir el séptimo bit del primer byte',
      explicacion: 'Es el bit universal/local. Se cuenta de izquierda a derecha: si es 0 pasa a 1, y si es 1 pasa a 0.',
      columnas: ['Momento', 'Hexadecimal', 'Binario'],
      filas: [['Antes', hex2(bytes[0]), bin8(bytes[0])], ['Después', hex2(eui[0]), bin8(eui[0])]],
      resultado: id,
    },
    {
      titulo: 'Formar las direcciones',
      explicacion: 'El identificador ocupa los últimos 64 bits. Delante va fe80:: para el enlace local, o tu prefijo /64.',
      columnas: ['Dirección', 'Completa', 'Comprimida'],
      filas: [
        ['Enlace local', completa([0xfe80, 0, 0, 0, ...cuatro]), enlaceLocal],
        ...(global ? [['Con tu prefijo', completa(grupos(global)), global]] : []),
      ],
    },
  ];
  return { mac, id, enlaceLocal, global, pasos };
}
