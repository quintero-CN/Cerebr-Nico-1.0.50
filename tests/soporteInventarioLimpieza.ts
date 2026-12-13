/** Inventario de entrega, independiente del estilo de salto de línea y de caché regenerable. */
export function revisarInventarioLimpieza(texto:string,existe:(ruta:string)=>boolean){
 const filas=[...texto.replace(/\r\n?/g,'\n').matchAll(/^\| `([^`]+)` \| (\d+) \| `([a-f0-9]{64})` \|$/gm)];
 const reintroducidos=filas.filter(m=>!/(^|\/)__pycache__\/[^/]+\.py[co]$/.test(m[1])&&existe(m[1])).map(m=>m[1]);
 return {cantidad:filas.length,unicos:new Set(filas.map(m=>m[1])).size,reintroducidos};
}
