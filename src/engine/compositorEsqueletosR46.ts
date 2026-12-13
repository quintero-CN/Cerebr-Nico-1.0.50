import {CATALOGO_ESQUELETOS,RESUMEN_CATALOGO} from './catalogoEsqueletosR46';
import {ESTILOS} from './huesosMotorR46';
import type {ArchivoEsqueleto} from './esqueletosTipos';
export function inferirEsqueletos(pedido:string):string[]{
 const p=String(pedido||'').toLowerCase();
 const modos:Array<[string,string]>=[['plataforma','plataformas'],['carrera|auto|vehicul','carreras'],['runner|corredor','runner'],['serpiente|snake','serpiente'],['ladrillo|breakout|arkanoid','ladrillos'],['pong','pong'],['laberinto|maze','laberinto'],['puzzle|rompecabezas','puzzle'],['memoria|pareja','memoria'],['asteroide','asteroides'],['dispar|shooter|nave','disparos'],['defensa|torre|tower','defensa'],['turno|batalla|combate','batalla'],['ritmo|musica|rhythm','ritmo'],['recolect|coleccion|explor','recoleccion']];
 if(/\b(juego|juegos|videojuego|game)\b/.test(p)){const m=modos.find(([r])=>new RegExp(r).test(p));return ['juego-'+(m?m[1]:'recoleccion')];}
 const apps:Array<[string,string]>=[['inventario|stock|existencia','inventario'],['tarea|pendiente|to-?do','tareas'],['agenda|calendario|evento','agenda'],['catalogo|producto|tienda','catalogo'],['contacto|directorio|clientes','contactos'],['finanza|gasto|ingreso|balance','finanzas'],['presupuesto|partida','presupuesto'],['reserva','reservas'],['kanban|tablero','kanban'],['incidencia|ticket|soporte','incidencias'],['nota|apunte','notas'],['habito|racha','habitos'],['lectura|libro|biblioteca','lecturas'],['asistencia|presente|ausente','asistencia'],['encuesta|valoracion|formulario','encuesta'],['pedido|entrega|orden de compra','pedidos'],['panel|indicador|dashboard|metrica','panel']];
 const a=apps.find(([r])=>new RegExp(r).test(p));return ['app-'+(a?a[1]:'crud')];
}
export function resolverDependencias(ids:string[],catalogo=CATALOGO_ESQUELETOS){
 const mapa=new Map(catalogo.map(e=>[e.id,e])),orden:string[]=[],visitando=new Set<string>(),listos=new Set<string>();
 const visitar=(id:string)=>{const e=mapa.get(id);if(!e)throw new Error('Plantilla desconocida: '+id);if(visitando.has(id))throw new Error('Dependencia circular: '+id);if(listos.has(id))return;visitando.add(id);e.requiere.forEach(visitar);visitando.delete(id);listos.add(id);orden.push(id);};
 ids.forEach(visitar);return orden;
}
export function resolverImport(ruta:string,rel:string){
 const partes=ruta.split('/');partes.pop();for(const p of rel.split('/')){if(p==='.'||!p)continue;if(p==='..'){if(!partes.length)throw new Error('Import fuera de la obra');partes.pop();}else partes.push(p);}return partes.join('/');
}
export function revisarReferencias(archivos:ArchivoEsqueleto[]){
 const nombres=new Set(archivos.map(a=>a.ruta)),errores:string[]=[];
 for(const a of archivos)for(const m of a.contenido.matchAll(/(?:from\s+|import\s*)['"](\.[^'"]+)['"]/g)){const dest=resolverImport(a.ruta,m[1]);if(!nombres.has(dest))errores.push(a.ruta+' → '+dest);}
 return errores;
}
export function componerEsqueleto(o:{ids?:string[];pedido?:string;titulo?:string;clave?:string}) {
 const pedido=String(o.pedido||'');const ids=o.ids?.length?o.ids:inferirEsqueletos(pedido);
 try{
  const orden=resolverDependencias(ids),seleccion=orden.map(id=>CATALOGO_ESQUELETOS.find(e=>e.id===id)!);
  const raices=seleccion.filter(e=>e.tipo!=='base');if(raices.length>1)throw new Error('Dos aplicaciones no comparten main.js ni config.js. Compón una raíz por vez y reutiliza los módulos base.');
  const archivos:ArchivoEsqueleto[]=[],mapa=new Map<string,string>();
  for(const e of seleccion)for(const a of e.archivos){const previo=mapa.get(a.ruta);if(previo!==undefined){if(previo!==a.contenido)throw new Error('Conflicto en '+a.ruta);continue;}mapa.set(a.ruta,a.contenido);archivos.push({...a});}
  for(const a of archivos)if(a.ruta==='src/config.js'){
   const cfg=JSON.parse(a.contenido.slice('export const CONFIG = '.length).replace(/;\s*$/,''));
   if(o.titulo)cfg.titulo=o.titulo;if(o.clave)cfg.clave=o.clave;a.contenido='export const CONFIG = '+JSON.stringify(cfg,null,2)+';\n';
  }
  archivos.push({ruta:'src/base/estilos.css',contenido:ESTILOS});
  const pendientes=archivos.flatMap(a=>[...a.contenido.matchAll(/\{\{([A-Z0-9_]+)\}\}/g)].map(m=>({ruta:a.ruta,marcador:m[1]})));
  const errores=revisarReferencias(archivos);if(errores.length)throw new Error('Referencias rotas: '+errores.join(', '));
  const manifiesto={version:'R46',plantillas:ids,dependencias:orden,entrada:raices.length?'src/main.js':null,contratos:seleccion.flatMap(e=>e.contratos),pruebas:seleccion.flatMap(e=>e.pruebas),archivos:archivos.map(a=>a.ruta),pendientes};
  archivos.push({ruta:'esqueleto.manifest.json',contenido:JSON.stringify(manifiesto,null,2)});
  const integracion='Integración de la obra\n1. Copia todos los archivos con sus rutas.\n2. Declara src/main.js como entrada en tu host o framework. Exporta iniciar(root); llámalo con el contenedor real y guarda destruir() para cerrar. La hoja de estilos es src/base/estilos.css. No se genera aquí una página HTML ejecutable.\n3. Completa TITULO y CLAVE; clave única por proyecto. No sobrescribas archivos existentes sin leerlos.\n4. Rearma config.js, reglas y componentes según el pedido; conserva contratos. Agrega módulos y actualiza el manifiesto si hace falta.\n5. Si pides 3D, servidor multiusuario, pagos o autenticación, esta base 2D/local no los implementa: integra el motor adecuado y comprueba su contrato.\n6. Ejecuta pruebas, declara entrada, valida recursos y revisa la pantalla. No confundir esqueleto con producto terminado.\n';
  archivos.push({ruta:'INTEGRACION-ESQUELETO.txt',contenido:integracion});
  return {ok:true,ids,orden,archivos,manifiesto,pendientes,requiereAdaptacion:true,guia:integracion};
 }catch(e:any){return {ok:false,error:e.message,catalogo:RESUMEN_CATALOGO()};}
}
export function contextoEsqueletosR46(pedido:string){
 if(/\b(3d|tridimensional)\b/i.test(pedido))return "\n[R46: pedido 3D] El catálogo R46 es 2D/local; no compongas un juego 2D como sustituto. Consulta manual-calidad-3d y movimiento-3d y construye con motor 3D y assets reales.\n";
 if(!/\b(juego|juegos|videojuego|app|apps|aplicaci[oó]n|aplicaciones|crud|inventario|agenda|kanban|presupuesto|reservas?|encuesta|tareas?|dashboard|panel)\b/i.test(pedido))return '';
 return '\n[ESQUELETOS R46 — ESTRUCTURA REUTILIZABLE]\nConsulta obtener_plantilla_motor con id catalogo-esqueletos. Luego usa componer_esqueleto con pedido, titulo y clave. La sugerencia inicial es '+inferirEsqueletos(pedido)[0]+'. Devuelve módulos, contratos y manifiesto. Esta base no obliga a copiar una app sin cambios: rearmá campos, reglas, interfaz y módulos según el pedido, preservando imports y contratos. No reinvente controles, bucle, guardado ni validación. Declara la entrada real en el host, conecta iniciar(root), completa marcadores y ejecuta pruebas antes de mostrar. Dos raíces se componen por separado. No sustituyas un pedido 3D/multiusuario por 2D/local sin avisar.\n';
}
