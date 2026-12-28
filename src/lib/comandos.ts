import { analizarIPv4 } from './ipv4';
import { grupos, comprimir, leerPrefijo6 } from './ipv6';

export type Sistema = 'cisco' | 'linux' | 'windows';

export interface Datos {
  nombre: string;
  ipv4: string;
  mascara: string;
  ipv6: string;
  prefijo6: string;
}

// Lista blanca: el nombre termina dentro de un comando que la persona va a copiar y ejecutar.
const NOMBRE: Record<Sistema, [RegExp, string]> = {
  cisco: [/^[A-Za-z][A-Za-z-]* ?\d+([/.:]\d+)*$/, 'En Cisco el nombre es el tipo de interfaz seguido de su número.'],
  linux: [/^[A-Za-z0-9_.:@-]{1,15}$/, 'En Linux el nombre tiene hasta 15 caracteres y no lleva espacios. Míralo con «ip link».'],
  windows: [/^[\p{L}\p{N} _.()#-]+$/u, 'Usa el nombre que muestra «Get-NetAdapter», sin comillas ni símbolos especiales.'],
};

export function comandos(sistema: Sistema, d: Datos): string[] {
  const nombre = d.nombre.trim();
  if (!nombre) throw new Error('Escribe el nombre de la interfaz.');
  const [patron, ayuda] = NOMBRE[sistema];
  if (!patron.test(nombre)) throw new Error(ayuda);

  let v4: { ip: string; mascara: string; prefijo: number } | null = null;
  if (d.ipv4.trim()) {
    const r = analizarIPv4(d.ipv4, d.mascara);
    if (r.broadcast && r.ip === r.red) throw new Error(`${r.ip} es la dirección de red: no se puede asignar a una interfaz.`);
    if (r.ip === r.broadcast) throw new Error(`${r.ip} es el broadcast: no se puede asignar a una interfaz.`);
    if (['Multicast', 'Broadcast limitado', 'Reservada', 'Reservada («esta red»)'].includes(r.tipo))
      throw new Error(`${r.ip} no se puede asignar a una interfaz (${r.tipo.toLowerCase()}).`);
    v4 = r;
  }

  let v6: { ip: string; prefijo: number } | null = null;
  if (d.ipv6.trim()) {
    const [dir, sufijo] = d.ipv6.trim().split('/');
    const texto = sufijo ?? d.prefijo6;
    if (!texto.trim()) throw new Error('Falta el prefijo IPv6.');
    if (sufijo !== undefined && d.prefijo6.trim() && leerPrefijo6(sufijo) !== leerPrefijo6(d.prefijo6))
      throw new Error('Los dos prefijos IPv6 no coinciden.');
    const g = grupos(dir);
    if (g.every((x) => x === 0) || (g[0] & 0xff00) === 0xff00) throw new Error('Esa IPv6 no se puede asignar a una interfaz.');
    v6 = { ip: comprimir(g), prefijo: leerPrefijo6(texto) };
  }
  if (!v4 && !v6) throw new Error('Escribe al menos una dirección IPv4 o IPv6.');

  if (sistema === 'cisco') {
    const linkLocal = v6 && (grupos(v6.ip)[0] & 0xffc0) === 0xfe80;
    return [
      'enable',
      'configure terminal',
      `interface ${nombre}`,
      ...(v4 ? [` ip address ${v4.ip} ${v4.mascara}`] : []),
      ...(v6 ? [linkLocal ? ` ipv6 address ${v6.ip} link-local` : ` ipv6 address ${v6.ip}/${v6.prefijo}`] : []),
      ' no shutdown',
      'end',
      ...(v4 ? ['show ip interface brief'] : []),
      ...(v6 ? ['show ipv6 interface brief'] : []),
    ];
  }
  if (sistema === 'linux') {
    return [
      ...(v4 ? [`sudo ip address add ${v4.ip}/${v4.prefijo} dev ${nombre}`] : []),
      ...(v6 ? [`sudo ip -6 address add ${v6.ip}/${v6.prefijo} dev ${nombre}`] : []),
      `sudo ip link set dev ${nombre} up`,
      `ip address show dev ${nombre}`,
    ];
  }
  const nueva = (ip: string, p: number) => `New-NetIPAddress -InterfaceAlias "${nombre}" -IPAddress "${ip}" -PrefixLength ${p}`;
  return [
    ...(v4 ? [nueva(v4.ip, v4.prefijo)] : []),
    ...(v6 ? [nueva(v6.ip, v6.prefijo)] : []),
    `Enable-NetAdapter -Name "${nombre}"`,
    `Get-NetIPAddress -InterfaceAlias "${nombre}"`,
  ];
}
