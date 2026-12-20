/** Evidencia real de la misma hoja: escritura y comprobación pueden ser acciones distintas. */
export type AccionEvidenciaR12={id?:string;revision?:number;tool:string;detail:string;ok:boolean;taskId?:string};
const esEscritura=(a:AccionEvidenciaR12)=>/write|edit|append|crear|forjar|generar_|convertir|desplegar|promover|fs_copy/i.test(a.tool);
const esPrueba=(a:AccionEvidenciaR12)=>/exec|command|test|audit|revisar/i.test(a.tool);
const esLectura=(a:AccionEvidenciaR12)=>esPrueba(a)||/read|leer|search|buscar|list|info/i.test(a.tool);
const normal=(s:string)=>s.toLowerCase().replace(/\\/g,'/').replace(/\s+/g,' ').trim();
function cita(a:AccionEvidenciaR12,texto:string):boolean {const s=normal(texto);return s.includes(normal(a.tool))||(a.detail.trim().length>2&&s.includes(normal(a.detail)));}
export function evaluarEvidenciaR12(t:{id:string;description:string},args:any,acciones:AccionEvidenciaR12[],revision:number):{ok:boolean;error?:string;ids:string[]} {
 const texto=String(args?.evidencia??'').trim();
 const refs=args?.acciones_evidencia;
 if(refs!==undefined&&(!Array.isArray(refs)||!refs.length||refs.length>32||refs.some((id:any)=>typeof id!=='string'||!id))){return {ok:false,error:'acciones_evidencia debe contener 1..32 IDs reales de evidencia_accion de esta hoja.',ids:[]};}
 const elegidas=refs===undefined?acciones.filter(a=>a.taskId===t.id&&a.ok&&cita(a,texto)):refs.map((id:string)=>acciones.find(a=>a.id===id)).filter(Boolean) as AccionEvidenciaR12[];
 if(refs!==undefined&&(elegidas.length!==refs.length||elegidas.some(a=>!a.ok||(a.taskId!==t.id&&a.revision!==revision))))return {ok:false,error:'Algún ID de evidencia no existe, falló o pertenece a una revisión anterior de otra tarea. No se reutiliza evidencia ajena al requisito vigente.',ids:[]};
 const escritura=/crear|escrib|implemen|correg|repar|modific|actualiz|integr/i.test(t.description);
 const prueba=/prueba|\btest\b|sintaxis|ejecut.*funciona|compil/i.test(t.description);
 const verificacion=/verific|validar/i.test(t.description)||prueba;
 const faltan:string[]=[];
 if(!texto)faltan.push('explicación de evidencia');
 if(!elegidas.length)faltan.push('acción correcta citada');
 if(escritura&&!elegidas.some(esEscritura))faltan.push('escritura/generación correcta registrada');
 if(verificacion&&!elegidas.some(prueba?esPrueba:esLectura))faltan.push(prueba?'prueba/ejecución correcta registrada':'lectura/búsqueda/comprobación correcta registrada');
 if(!faltan.length)return {ok:true,ids:elegidas.map(a=>a.id!).filter(Boolean)};
 const candidatas=acciones.filter(a=>a.ok&&(a.taskId===t.id||a.revision===revision)).slice(-12);
 return {ok:false,ids:[],error:'No se completa: falta '+faltan.join('; ')+'. Una promesa no es evidencia. Podés citar acciones distintas para escritura y verificación. Si se asociaron automáticamente a otra tarea, usa acciones_evidencia con los IDs reales de esta misma hoja/revisión. Candidatas: '+candidatas.map(a=>`${a.id} ${a.tool} ${a.detail} [tarea ${a.taskId||'sin asignar'}]`).join(' | ')};
}
