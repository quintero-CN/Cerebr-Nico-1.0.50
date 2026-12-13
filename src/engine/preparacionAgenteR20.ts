/** Consulta sin obra no concede escritura, raíz nueva ni permisos PC. */
export function decidirPreparacionObraR20(actual:any,crearNuevo:boolean,pedidoCreacion:boolean,permitirSinObra:boolean,hayTrabajoLocal:boolean,raizPendiente=false):'actual'|'crear'|'sin-obra'{
 if(actual?.hayObra && typeof actual.ruta==='string' && actual.ruta)return 'actual';
 if(crearNuevo && pedidoCreacion){if(hayTrabajoLocal)throw new Error('Hay buffers o una carpeta previa sin confirmar. Confirma el trabajo antes de crear otro; no se traslada ni vacía contenido.');return 'crear';}
 if(permitirSinObra)return 'sin-obra';
 throw new Error('No hay proyecto abierto. Abre el proyecto existente o pulsa Crear trabajo nuevo; no se inventa una raíz.');
}
