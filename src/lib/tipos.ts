export interface Paso {
  titulo: string;
  explicacion: string;
  columnas: string[];
  filas: string[][];
  resultado?: string;
}

export const miles = (n: bigint | number) => n.toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');
