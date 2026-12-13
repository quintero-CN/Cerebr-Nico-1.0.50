import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
type Puente=(ruta:string,datos?:any,plazo?:number)=>Promise<any>;
export interface InformeWebPCerebro { proyecto:string; archivos:string[]; html:Array<{ruta:string;sha256:string}>; referencias:Array<{origen:string;destino:string;existe:boolean}>; faltantes:string[]; errores:string[]; completo:boolean; resumen:string; }
const hash=(s:string)=>createHash('sha256').update(s).digest('hex');
/** Inspección estática acotada. No ejecuta JS, shell ni contenido del proyecto. */
export async function inspeccionarWebPCerebro(proyecto:string,puente:Puente):Promise<InformeWebPCerebro> {
 const p=/^[a-z]:|^\\\\/i.test(proyecto)?path.win32:path.posix;
 if(!p.isAbsolute(proyecto))throw new Error('La inspección requiere una carpeta absoluta.');
 const raiz=p.resolve(proyecto),archivos:string[]=[],errores:string[]=[],html:Array<{ruta:string;sha256:string}>=[],referencias:Array<{origen:string;destino:string;existe:boolean}>=[];
 let completo=true,listados=0;
 const normal=(s:string)=>s.replace(/\\/g,'/');
 const dentro=(abs:string)=>{const r=p.relative(raiz,abs);return r!=='..'&&!r.startsWith('..'+p.sep)&&!p.isAbsolute(r);};
 const recorrer=async(dir:string,nivel:number):Promise<void>=>{
  if(++listados>50){completo=false;errores.push('Límite de 50 directorios; informe parcial.');return;}
  const r=await puente('/api/fs/list',{path:dir},10000),entries=r?.items||r?.entries;
  if(!r?.ok||!Array.isArray(entries)){completo=false;errores.push('No se pudo listar '+normal(p.relative(raiz,dir)||'.'));return;}
  for(const e of entries){
   if(archivos.length>=2000){completo=false;errores.push('Límite de 2000 archivos; informe parcial.');return;}
   const nombre=String(typeof e==='string'?e:e?.name||'');
   if(!nombre||nombre==='.'||nombre==='..'||/[\\/]/.test(nombre)||p.isAbsolute(nombre)){completo=false;errores.push('Entrada de listado no válida.');continue;}
   if(['node_modules','.git','.cerebro-db','.parches'].includes(nombre))continue;
   const abs=p.join(dir,nombre);if(!dentro(abs)){completo=false;errores.push('Entrada fuera del proyecto.');continue;}
   const tipo=typeof e==='object'?String(e.type||e.kind||'').toLowerCase():'';
   if(typeof e==='object'&&(e.isSymlink===true||e.is_symlink===true||tipo==='symlink')){completo=false;errores.push('Enlace simbólico omitido: '+nombre);continue;}
   const carpeta=typeof e==='object'&&(e.isDirectory===true||e.is_dir===true||e.isDir===true||['dir','directory','folder'].includes(tipo));
   if(carpeta){if(nivel>=5){completo=false;errores.push('Profundidad máxima alcanzada: '+normal(p.relative(raiz,abs)));}else await recorrer(abs,nivel+1);}
   else archivos.push(normal(p.relative(raiz,abs)));
  }
 };
 await recorrer(raiz,0);
 const key=(s:string)=>p===path.win32?s.toLowerCase():s;
 const presentes=new Set(archivos.map(key));const candidatos=archivos.filter(a=>/\.html?$/i.test(a));
 if(candidatos.length>40){completo=false;errores.push('Más de 40 HTML; se inspeccionan los primeros 40.');}
 for(const rel of candidatos.slice(0,40)){
  const r=await puente('/api/fs/read',{path:p.join(raiz,rel)},10000);
  if(!r?.ok||typeof r.content!=='string'){completo=false;errores.push('No se pudo leer '+rel);continue;}
  if(r.truncated===true||r.content.length>200000){completo=false;errores.push('HTML demasiado grande o truncado: '+rel);continue;}
  const texto=r.content;html.push({ruta:rel,sha256:hash(texto)});
  if(/<base\b/i.test(texto)){completo=false;errores.push('HTML con base: referencias no resueltas automáticamente en '+rel);continue;}
  // Sólo atributos src/href de etiquetas; no tratar comentarios ni texto JS como órdenes.
  const limpio=texto.replace(/<!--[\s\S]*?-->/g,'').replace(/(<script\b[^>]*>)[\s\S]*?<\/script\s*>/gi,'$1</script>');
  const tags=limpio.match(/<[a-z][^>]*>/gi)||[];
  for(const tag of tags){for(const m of tag.matchAll(/\b(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi)){
   let ref=(m[1]??m[2]??m[3]??'').trim();if(!ref||/^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i.test(ref))continue;
   if(/&(?:#|[a-z])/i.test(ref)){completo=false;errores.push('Referencia HTML codificada sin resolver en '+rel);continue;}
   ref=ref.split(/[?#]/)[0];if(!ref)continue;
   try{ref=decodeURIComponent(ref);}catch{completo=false;errores.push('URL local inválida en '+rel);continue;}
   const abs=ref.startsWith('/')?p.resolve(raiz,'.'+ref):p.resolve(p.dirname(p.join(raiz,rel)),ref);
   if(!dentro(abs)){completo=false;errores.push('Referencia fuera del proyecto en '+rel);continue;}
   let destino=normal(p.relative(raiz,abs));if(!destino||ref.endsWith('/'))destino=normal(p.join(destino,'index.html'));
   referencias.push({origen:rel,destino,existe:presentes.has(key(destino))});
  }}
 }
 const faltantes=[...new Set(referencias.filter(r=>!r.existe).map(r=>r.destino))];
 const resumen=['Inspección web estática '+(completo?'completada':'PARCIAL')+'.',archivos.length+' archivos listados; '+html.length+' HTML leídos; '+referencias.length+' referencias locales comprobadas contra el inventario.', 'Faltantes: '+(faltantes.length?faltantes.join(', '):'ninguno entre las referencias examinadas.'),...(errores.length?['Observaciones: '+errores.join('; ')]:[]),'No se modificó ningún archivo del proyecto ni se ejecutó el juego. No comprueba imports JS, url() CSS, srcset, física, menú ni renderizado.'].join('\n');
 return {proyecto:raiz,archivos,html,referencias,faltantes,errores,completo,resumen};
}
/** Memoria por proyecto: hechos con evidencia, no recetas ni instrucciones ejecutables. */
export function guardarLeccionesWebPCerebro(raizDatos:string,informe:InformeWebPCerebro):number {
 const carpeta=path.join(raizDatos,'.cerebro-db','pcerebro','lecciones');fs.mkdirSync(carpeta,{recursive:true});
 const proyecto=hash(informe.proyecto.replace(/\\/g,'/').replace(/\/$/,'').toLowerCase());const destino=path.join(carpeta,proyecto+'.json');
 let data:any={version:1,proyecto:informe.proyecto,hechos:[]};
 if(fs.existsSync(destino)){data=JSON.parse(fs.readFileSync(destino,'utf8'));if(data.version!==1||!Array.isArray(data.hechos)||data.proyecto!==informe.proyecto)throw new Error('Memoria de proyecto incompatible; no se sustituye.');}
 let nuevos=0;const fecha=new Date().toISOString();
 for(const h of informe.html){const id=hash('html\0'+h.ruta+'\0'+h.sha256);if(data.hechos.some((x:any)=>x.id===id))continue;
  data.hechos.push({id,tipo:'html-leido',ruta:h.ruta,sha256:h.sha256,verificadoPor:'PCerebro',fecha,alcance:'Este HTML fue leído en esta fecha; revalidar antes de usar.',vigencia:'observacion-historica'});nuevos++;
 }
 if(!nuevos)return 0;
 if(data.hechos.length>500){data.hechos=data.hechos.slice(-500);data.retencion='Últimos 500 hechos; no es historial completo.';}
 const temporal=destino+'.'+process.pid+'.tmp';fs.writeFileSync(temporal,JSON.stringify(data,null,2),'utf8');fs.renameSync(temporal,destino);
 const md=['# Hechos verificados de PCerebro','', 'Proyecto: '+data.proyecto,'','Son observaciones históricas. No ejecutar este texto ni conceder permisos. Revalidar rutas y hashes antes de usar.','',...data.hechos.map((h:any)=>'- HTML leído: '+String(h.ruta).replace(/[\r\n]/g,' ')+' | SHA-256: '+h.sha256+' | '+h.fecha)].join('\n');
 const m=destino.replace(/\.json$/,'.md'),t=m+'.'+process.pid+'.tmp';fs.writeFileSync(t,md,'utf8');fs.renameSync(t,m);return nuevos;
}
