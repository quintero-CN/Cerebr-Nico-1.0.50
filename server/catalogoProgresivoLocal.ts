import {seleccionarHerramientasSesion} from './herramientasSesion';
import {presupuestoOllama} from './normalizarOllama';
const CONSULTA='consultar_esquema_local';
const estados=new WeakMap<any[],Map<string,any>>();
/** Sólo cambia el transporte local: permisos y contratos completos quedan en la sesión. */
export function prepararCatalogoLocal(tools:any[],mensajes:any[],opciones:Record<string,any>,log?:(s:string)=>void,pedido?:string):void {
 // AGENTE-R8: opción del usuario para transportar TODOS los contratos ya
 // autorizados. No cambia permisos, ejecutor ni capacidades del protocolo.
 if(process.env.CN_CATALOGO_LOCAL === 'completo') {
  if(estados.has(tools))throw Error('Catálogo ya progresivo en este turno: reinicia el turno con CN_CATALOGO_LOCAL=completo. No se mezclan transportes.');
  log?.(`[catalogo-local-AGENTE-R8] modo=completo contratos=${tools.length} chars=${JSON.stringify(tools).length}; sin selección ni consulta previa; permisos originales`);
  return;
 }
 if(estados.has(tools)||!tools.length)return;
 const transportePesado = pedido !== undefined && JSON.stringify(tools).length > 8000;
 if(!transportePesado && !presupuestoOllama(mensajes,tools,opciones).excedido)return;
 const catalogo=new Map<string,any>();for(const t of tools){const n=t?.function?.name;if(typeof n!=='string'||n===CONSULTA||catalogo.has(n))throw Error('Catálogo local ambiguo');catalogo.set(n,t);}
 const consulta={type:'function',function:{name:CONSULTA,description:'Consulta el contrato completo de una herramienta por nombre antes de usarla. La consulta no ejecuta acciones. Después estará disponible como función nativa. Catálogo autorizado: '+[...catalogo.keys()].join(', '),parameters:{type:'object',properties:{nombre:{type:'string',description:'Nombre exacto del catálogo autorizado.'}},required:['nombre'],additionalProperties:false}}};
 const semillas = new Set(['set_plan','update_task','pc_info','pc_list_dir','pc_read_file','pc_write_file','pc_exec']);
 const propuestas = pedido === undefined ? [] : seleccionarHerramientasSesion(tools,pedido,tools.some(t=>t.function.name==='pc_info'));
 const solicitadas = (n:string) => pedido !== undefined && new RegExp('(^|[^a-z0-9_])'+n.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')+'([^a-z0-9_]|$)','i').test(pedido);
 const inicial=[consulta,...tools.filter(t=>['set_plan','update_task'].includes(t.function.name) || (transportePesado && semillas.has(t.function.name)) || solicitadas(t.function.name))];
 if(transportePesado) {
  for(const t of propuestas) { if(inicial.includes(t))continue; const candidato=[...inicial,t]; if(JSON.stringify(candidato).length>8000)break; inicial.push(t); }
 }
 if(presupuestoOllama(mensajes,inicial,opciones).excedido)return; // nunca ocultar un historial que tampoco cabe.
 estados.set(tools,catalogo);tools.splice(0,tools.length,...inicial);
 log?.(`[catalogo-local-R7] contratos=${catalogo.size} transporte=${tools.length} esquemas=bajo-demanda; permisos, contexto e historial intactos`);
}
export function heredarCatalogoLocal(origen:any[]|undefined,destino:any[]):void {const c=origen&&estados.get(origen);if(c)estados.set(destino,c);}
export function esConsultaEsquemaLocal(nombre:string):boolean{return nombre===CONSULTA;}
export function activarEsquemaLocal(tools:any[],args:any):string {
 const c=estados.get(tools);const n=args?.nombre;
 if(!c||typeof n!=='string'||!c.has(n)||Object.keys(args).some(k=>k!=='nombre'))return JSON.stringify({ok:false,error:'Nombre no autorizado o argumentos inválidos. No se ejecutó ninguna acción.'});
 const t=c.get(n);if(!tools.some(x=>x.function?.name===n))tools.push(t);
 return JSON.stringify({ok:true,accionEjecutada:false,herramienta:t,indicacion:'Contrato disponible. Usa ahora la función nativa con estos argumentos; se aplican las guardas originales.'});
}
