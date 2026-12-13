/** R39: declaración por nombre exacto, compartida por navegador y servidor.
 * Valores nominales del catálogo, NO mediciones de la clave/endpoint.
 * Agregar un modelo exige declarar su ventana; no se infiere 500K del nombre.
 */
export interface DeclaracionContextoCloud {
  modelo: string;
  contextoTokens: number;
  entradaTokens?: number;
  salidaTokens?: number;
  fuente: string;
}
export const PERFILES_CONTEXTO_CLOUD: DeclaracionContextoCloud[] = [
  {modelo:'glm-4.5-flash',contextoTokens:128_000,fuente:'Catálogo familia GLM-4.5; endpoint por verificar'},
  {modelo:'glm-4.5-air',contextoTokens:128_000,fuente:'Catálogo familia GLM-4.5'},
  {modelo:'glm-4.5',contextoTokens:128_000,fuente:'Catálogo familia GLM-4.5'},
  {modelo:'gemini-2.5-flash',contextoTokens:1_000_000,fuente:'Catálogo nominal compatible; consultar metadata del endpoint'},
  {modelo:'gemini-2.5-pro',contextoTokens:1_000_000,fuente:'Catálogo nominal compatible; consultar metadata del endpoint'},
  // Ejemplo de declaración MANUAL, activar sólo tras verificar el endpoint:
  // {modelo:'mi-modelo:cloud',contextoTokens:500_000,fuente:'Metadata de mi proveedor'},
];
export function nombreContextoCloud(nombre:string):string {
  return String(nombre||'').trim().toLowerCase();
}
export function perfilContextoCloudDeclarado(nombre:string, registros:readonly DeclaracionContextoCloud[]=PERFILES_CONTEXTO_CLOUD):DeclaracionContextoCloud|null {
  const key=nombreContextoCloud(nombre);
  const encontrados=registros.filter(p=>nombreContextoCloud(p.modelo)===key);
  if(encontrados.length>1)throw new Error('R39: perfil cloud duplicado para '+key);
  const p=encontrados[0];if(!p)return null;
  for(const v of [p.contextoTokens,p.entradaTokens,p.salidaTokens]) {
    if(v!==undefined && (!Number.isSafeInteger(v)||v<1||v>10_000_000))throw new Error('R39: límites cloud inválidos para '+key);
  }
  if((p.entradaTokens??1)>p.contextoTokens || (p.salidaTokens??1)>p.contextoTokens)throw new Error('R39: entrada/salida supera contexto declarado para '+key);
  if(!p.fuente?.trim())throw new Error('R39: falta fuente del perfil '+key);
  return {...p};
}
/** Presupuesto de selección de texto, NO contador real de tokens del payload.
 * Mantiene la política de 128K y escala su antiguo tope según la ventana.
 * No amplía por encima de la fracción nominal ni de un límite de entrada dado.
 */
export function presupuestoTextoCloud(contextoTokens:number,rapida:boolean,entradaTokens?:number):number {
  if(!Number.isSafeInteger(contextoTokens)||contextoTokens<1||contextoTokens>10_000_000)throw new Error('R39: ventana cloud inválida');
  if(entradaTokens!==undefined && (!Number.isSafeInteger(entradaTokens)||entradaTokens<1||entradaTokens>contextoTokens))throw new Error('R39: límite de entrada inválido');
  const fraccion=rapida?0.65:0.72;
  const crudo=Math.floor(Math.min(contextoTokens*fraccion,entradaTokens??Infinity)*3.5);
  const topeAnterior=rapida?220_000:400_000;
  const sueloAnterior=rapida?48_000:128_000;
  const topeEscalado=Math.floor(topeAnterior*Math.max(1,contextoTokens/128_000));
  // Un suelo de compatibilidad nunca gana a una ventana pequeña declarada.
  return Math.min(crudo,Math.max(sueloAnterior,Math.min(topeEscalado,crudo)));
}
