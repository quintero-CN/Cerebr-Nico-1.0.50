import path from 'node:path';
/** R53: solo el grafo que arranca el HTML, no herramientas ni tests de Node. */
export function fuentesBrowser(html: string, leer: (ruta: string) => string | null): string[] {
 const pendientes: Array<{ruta:string;codigo?:string}> = [], vistos=new Set<string>(), compilar=new Set<string>();
 const limpio=html.replace(/<!--[\s\S]*?-->/g,'');
 let mapa:Record<string,string>={};
 for(const m of limpio.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
  if(/\btype\s*=\s*["']importmap["']/i.test(m[1])) {try {Object.assign(mapa,JSON.parse(m[2]).imports||{});}catch{}}
 }
 const agregar=(ref:string,desde:string)=>{
  if(/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref))return;
  const local=ref.startsWith('.')||ref.startsWith('/');
  if(!local){if(mapa[ref]||Object.keys(mapa).some(k=>k.endsWith('/')&&ref.startsWith(k)))return;compilar.add(desde||'index.html');return;}
  const ruta=path.posix.normalize(ref.startsWith('/')?ref.slice(1):path.posix.join(path.posix.dirname(desde||'index.html'),ref.split(/[?#]/)[0]));
  if(ruta==='..'||ruta.startsWith('../')||ruta.includes('\\'))return;
  if(/\.(?:ts|tsx|jsx)$/i.test(ruta)&&!ruta.endsWith('.d.ts'))compilar.add(ruta);
  if(/\.(?:[cm]?js|tsx?|jsx)$/i.test(ruta)&&!vistos.has(ruta))pendientes.push({ruta});
 };
 for(const m of limpio.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
  if(/\btype\s*=\s*["'](?:importmap|application\/[^"']+)["']/i.test(m[1]))continue;
  const src=/\bsrc\s*=\s*["']([^"']+)["']/i.exec(m[1]);
  if(src)agregar(src[1].startsWith('.')||src[1].startsWith('/')||/^[a-z]+:/i.test(src[1])?src[1]:'./'+src[1],'index.html');
  else if(m[2].trim())pendientes.push({ruta:'index.html',codigo:m[2]});
 }
 let total=0;
 while(pendientes.length&&total++<500){
  const {ruta,codigo}=pendientes.shift()!;if(codigo===undefined&&vistos.has(ruta))continue;vistos.add(ruta);
  const texto=codigo??leer(ruta);if(texto===null)continue;
  for(const m of texto.matchAll(/(?:\b(?:import|export)\s+(?:[^;\n]*?\s+from\s*)?["']([^"']+)["']|\bimport\s*\(\s*["']([^"']+)["']\s*\))/g))agregar(m[1]||m[2],ruta);
 }
 // Un grafo excesivo no se declara estático por un recorrido incompleto.
 if(pendientes.length)compilar.add('index.html');
 return [...compilar].sort();
}
