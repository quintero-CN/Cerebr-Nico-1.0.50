/** R46 · tipos compartidos de esqueletos. Puros: el compositor y las pruebas los usan igual. */
export interface ArchivoEsqueleto { ruta: string; contenido: string; }
export interface Esqueleto {
  id: string;
  tipo: 'base' | 'juego' | 'app';
  titulo: string;
  version: string;
  /** Ids de otros esqueletos que deben viajar juntos (se resuelven en cascada). */
  requiere: string[];
  archivos: ArchivoEsqueleto[];
  /** Contratos que este módulo ofrece o consume, con nombres explícitos. */
  contratos: string[];
  /** Lo que el modelo SÍ puede cambiar sin romper el esqueleto. */
  config: string[];
  /** Marcadores {{ASI}} que el modelo debe completar según el pedido. */
  marcadores: string[];
  /** Comprobaciones mínimas antes de declararlo terminado. */
  pruebas: string[];
}
