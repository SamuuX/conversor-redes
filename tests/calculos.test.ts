import { describe, it, expect } from 'vitest';
import { leer, formatear, pasosBases } from '../src/lib/bases';
import { analizarIPv4 } from '../src/lib/ipv4';
import { analizarIPv6 } from '../src/lib/ipv6';
import { analizarMAC } from '../src/lib/eui64';
import { comandos } from '../src/lib/comandos';

describe('bases', () => {
  it('FFFFFF como en la imagen', () => {
    const n = leer('FFFFFF', 16);
    expect(formatear(n, 10)).toBe('16.777.215');
    expect(formatear(n, 2)).toBe('1111 1111 1111 1111 1111 1111');
    expect(formatear(n, 8)).toBe('77.777.777');
    expect(formatear(n, 16)).toBe('FFFFFF');
  });
  it('255 y cero', () => {
    expect(formatear(leer('255', 10), 2)).toBe('1111 1111');
    expect(formatear(leer('255', 10), 8)).toBe('377');
    expect(formatear(leer('0', 10), 2)).toBe('0');
  });
  it('acepta su propia salida', () => {
    expect(leer('16.777.215', 10)).toBe(16777215n);
    expect(leer('77.777.777', 8)).toBe(16777215n);
  });
  it('rechaza entradas inválidas o ambiguas', () => {
    for (const [t, b] of [['1.5', 10], ['1,5', 10], ['12', 2], ['8', 8], ['G', 16], ['-1', 10], ['', 10]] as const)
      expect(() => leer(t, b), `${t} base ${b}`).toThrow();
    expect(() => leer((2n ** 128n).toString(), 10)).toThrow();
  });
  it('no salta filas: una división por cada bit', () => {
    const s = pasosBases(leer('255', 10), 10);
    expect(s[0].filas.length).toBe(8);
    expect(pasosBases(2n ** 128n - 1n, 10)[0].filas.length).toBe(128);
  });
  it('la suma posicional tiene una fila por dígito', () => {
    expect(pasosBases(leer('00FF', 16), 16, '00FF')[0].filas.length).toBe(4);
  });
});

describe('IPv4', () => {
  it('/26', () => {
    const r = analizarIPv4('192.168.10.77', '/26');
    expect(r.mascara).toBe('255.255.255.192');
    expect(r.red).toBe('192.168.10.64');
    expect(r.broadcast).toBe('192.168.10.127');
    expect(r.primero).toBe('192.168.10.65');
    expect(r.ultimo).toBe('192.168.10.126');
    expect(r.hosts).toBe(62);
    expect(r.wildcard).toBe('0.0.0.63');
  });
  it('máscara decimal y IP/prefijo', () => {
    expect(analizarIPv4('192.168.1.10', '255.255.255.0').prefijo).toBe(24);
    expect(analizarIPv4('192.168.1.10/24', '').red).toBe('192.168.1.0');
  });
  it('/31, /32 y /0', () => {
    expect(analizarIPv4('10.0.0.1', '31')).toMatchObject({ hosts: 2, broadcast: null, primero: '10.0.0.0' });
    expect(analizarIPv4('10.0.0.1', '32')).toMatchObject({ hosts: 1, primero: '10.0.0.1' });
    expect(analizarIPv4('10.0.0.1', '0')).toMatchObject({ mascara: '0.0.0.0', hosts: 4294967294 });
  });
  it('rechaza errores', () => {
    for (const [ip, m] of [['256.1.1.1', '24'], ['1.2.3', '24'], ['01.2.3.4', '24'], ['1.2.3.4', '33'], ['1.2.3.4', '255.0.255.0'], ['1.2.3.4', ''], ['1.2.3.4/24', '25']])
      expect(() => analizarIPv4(ip, m), `${ip} ${m}`).toThrow();
  });
});

describe('IPv6', () => {
  it('comprime y expande', () => {
    const r = analizarIPv6('2001:0db8:0000:0000:0000:0000:0000:0001', '');
    expect(r.comprimida).toBe('2001:db8::1');
    expect(r.completa).toBe('2001:0db8:0000:0000:0000:0000:0000:0001');
    expect(r.red).toBeNull();
  });
  it('reglas RFC 5952', () => {
    expect(analizarIPv6('2001:db8:0:1:1:1:1:1', '').comprimida).toBe('2001:db8:0:1:1:1:1:1');
    expect(analizarIPv6('2001:0:0:1:0:0:0:1', '').comprimida).toBe('2001:0:0:1::1');
    expect(analizarIPv6('2001:db8:0:0:1:0:0:1', '').comprimida).toBe('2001:db8::1:0:0:1');
    expect(analizarIPv6('::', '').comprimida).toBe('::');
    expect(analizarIPv6('::ffff:192.0.2.1', '').comprimida).toBe('::ffff:192.0.2.1');
  });
  it('prefijo', () => {
    const r = analizarIPv6('2001:db8:abcd:12::1/64', '');
    expect(r.red).toBe('2001:db8:abcd:12::');
    expect(r.ultima).toBe('2001:db8:abcd:12:ffff:ffff:ffff:ffff');
    expect(r.total).toBe('18.446.744.073.709.551.616');
  });
  it('rechaza errores', () => {
    for (const t of ['1::2::3', '12345::', '1:2:3:4:5:6:7', '1:2:3:4:5:6:7:8::', 'fe80::1%eth0', 'g::1', '::/129', ':1:2:3:4:5:6:7'])
      expect(() => analizarIPv6(t, ''), t).toThrow();
  });
});

describe('EUI-64', () => {
  it('invierte el bit 7 e inserta fffe', () => {
    for (const mac of ['00:1A:2B:3C:4D:5E', '00-1a-2b-3c-4d-5e', '001A.2B3C.4D5E']) {
      const r = analizarMAC(mac, '');
      expect(r.id).toBe('021a:2bff:fe3c:4d5e');
      expect(r.enlaceLocal).toBe('fe80::21a:2bff:fe3c:4d5e');
    }
    expect(analizarMAC('00:1A:2B:3C:4D:5E', '2001:db8:1:2::/64').global).toBe('2001:db8:1:2:21a:2bff:fe3c:4d5e');
  });
  it('rechaza errores', () => {
    expect(() => analizarMAC('00:1A:2B:3C:4D', '')).toThrow();
    expect(() => analizarMAC('00:1A-2B:3C:4D:5E', '')).toThrow();
    expect(() => analizarMAC('00:1A:2B:3C:4D:5E', '2001:db8::/48')).toThrow();
  });
});

describe('comandos de interfaz', () => {
  const base = { ipv4: '192.168.1.10', mascara: '24', ipv6: '2001:db8::1', prefijo6: '64' };
  it('Cisco IOS', () => {
    const c = comandos('cisco', { ...base, nombre: 'GigabitEthernet0/1' }).join('\n');
    expect(c).toContain('ip address 192.168.1.10 255.255.255.0');
    expect(c).toContain('ipv6 address 2001:db8::1/64');
  });
  it('Linux y Windows', () => {
    expect(comandos('linux', { ...base, nombre: 'eth0' })).toContain('sudo ip address add 192.168.1.10/24 dev eth0');
    expect(comandos('windows', { ...base, nombre: 'Ethernet 2' })).toContain('New-NetIPAddress -InterfaceAlias "Ethernet 2" -IPAddress "192.168.1.10" -PrefixLength 24');
  });
  it('rechaza nombre peligroso, red, broadcast y vacío', () => {
    expect(() => comandos('linux', { ...base, nombre: 'eth0; rm -rf /' })).toThrow();
    expect(() => comandos('windows', { ...base, nombre: 'a"; calc; "' })).toThrow();
    expect(() => comandos('linux', { ...base, nombre: 'eth0', ipv4: '192.168.1.0' })).toThrow();
    expect(() => comandos('linux', { ...base, nombre: 'eth0', ipv4: '192.168.1.255' })).toThrow();
    expect(() => comandos('linux', { nombre: 'eth0', ipv4: '', mascara: '', ipv6: '', prefijo6: '' })).toThrow();
  });
});
