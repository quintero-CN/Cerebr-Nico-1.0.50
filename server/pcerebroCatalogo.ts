export interface RecetaPCerebro {
  id: string; revision: number; titulo: string; ejemplos: string[];
  parametros: { nombre: string; obligatorio: boolean; privado: boolean }[];
  permisos: string[]; pasos: { accion: string; verificar: string; plazoMs: number }[];
  validacion: 'pruebas-simuladas' | 'pendiente-windows'; activa: boolean;
  maxPasos: number; maxReintentos: number; pausa: string[];
}
export const CATALOGO_PCEREBRO: RecetaPCerebro[] = [
  {id:'crear-archivo',revision:1,titulo:'Crear archivo de texto, incluso vacío',ejemplos:['crea un archivo de texto vacío en el escritorio llamado prueba','crea un archivo con contenido'],parametros:[{nombre:'path',obligatorio:true,privado:false},{nombre:'content',obligatorio:true,privado:false}],permisos:['pc.write'],pasos:[{accion:'fs_write',verificar:'read_file y comparación literal; cero bytes permitido si se solicitó',plazoMs:12000}],validacion:'pruebas-simuladas',activa:true,maxPasos:5,maxReintentos:0,pausa:['destino ambiguo','sobrescritura']},
  {id:'crear-carpeta',revision:1,titulo:'Crear carpeta vacía',ejemplos:['crea una carpeta vacía en el escritorio llamada prueba','crea un directorio'],parametros:[{nombre:'path',obligatorio:true,privado:false}],permisos:['pc.write'],pasos:[{accion:'fs_mkdir',verificar:'fs_list confirma directorio vacío',plazoMs:12000}],validacion:'pruebas-simuladas',activa:true,maxPasos:5,maxReintentos:0,pausa:['destino ambiguo','directorio existente']},
  {id:'leer-listar',revision:1,titulo:'Leer archivo o listar directorio',ejemplos:['lee el archivo del escritorio','lista los archivos del escritorio'],parametros:[{nombre:'path',obligatorio:true,privado:false}],permisos:['pc.read'],pasos:[{accion:'fs_read o fs_list',verificar:'respuesta del puente válida',plazoMs:12000}],validacion:'pruebas-simuladas',activa:true,maxPasos:2,maxReintentos:0,pausa:['ruta incompleta']},
  {id:'instalar-programa',revision:1,titulo:'Instalar programa mediante paquete oficial',ejemplos:['instala Git','pon Python en esta PC'],parametros:[{nombre:'packageId',obligatorio:true,privado:false},{nombre:'credencial',obligatorio:false,privado:true}],permisos:['pc.install','confirmacion-paquete'],pasos:[{accion:'detectar gestor y resolver paquete exacto',verificar:'identidad y fuente oficial',plazoMs:15000},{accion:'instalador autorizado',verificar:'versión instalada y código de salida',plazoMs:600000}],validacion:'pendiente-windows',activa:false,maxPasos:4,maxReintentos:1,pausa:['UAC','licencia','credencial','fuente no confirmada']},
  {id:'validar-compilar',revision:1,titulo:'Validar y compilar proyecto',ejemplos:['valida y compila el proyecto'],parametros:[{nombre:'cwd',obligatorio:true,privado:false}],permisos:['pc.exec','confirmacion-scripts'],pasos:[{accion:'npm run validar',verificar:'salida cero y suites ejecutadas',plazoMs:600000},{accion:'npm run build',verificar:'salida cero y artefactos',plazoMs:600000}],validacion:'pendiente-windows',activa:false,maxPasos:4,maxReintentos:0,pausa:['scripts no revisados','validación roja']}
];
export function cosenoPCerebro(a:number[],b:number[]):number {
  if (!a.length || a.length !== b.length || [...a,...b].some(x=>!Number.isFinite(x))) return 0;
  let s=0,aa=0,bb=0; for(let i=0;i<a.length;i++){s+=a[i]*b[i];aa+=a[i]*a[i];bb+=b[i]*b[i];}
  return aa && bb ? s/Math.sqrt(aa*bb) : 0;
}
/** Solo catálogo estático autorizado; jamás indexa conversaciones, archivos ni secretos. */
export async function buscarRecetasPCerebro(consulta:string,embed:(textos:string[])=>Promise<Array<number[]|null>>) {
  if (consulta.length > 400 || /(?:api[_ -]?key|contrase[nñ]a|password|token\s*[:=]|sk-[a-z0-9])/i.test(consulta)) return [];
  // No se persisten vectores: un cambio de embedder nunca reutiliza un índice incompatible.
  const vectores=await embed([consulta,...CATALOGO_PCEREBRO.map(r=>r.titulo+'; '+r.ejemplos.join('; '))]);
  const q=vectores[0]; if(!q)return [];
  return CATALOGO_PCEREBRO.map((r,i)=>({id:r.id,titulo:r.titulo,activa:r.activa,similitud:vectores[i+1]?cosenoPCerebro(q,vectores[i+1]!):0})).sort((a,b)=>b.similitud-a.similitud).slice(0,3);
}
