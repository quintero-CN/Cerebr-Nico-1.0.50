import {HERRAMIENTAS_INTERNAS_DIRECTAS} from './pcerebroControl';
import {esCreacionArchivoR11} from '../src/engine/guardiaTrabajoR11';
export const NOMBRES_EDITOR_R12 = new Set(HERRAMIENTAS_INTERNAS_DIRECTAS);
const REQUERIDAS = ['set_plan','update_task','write_file','read_file'];
export function permisoPCR12(turno:any,solicitado:unknown):boolean {return turno ? turno.estado?.pc === true : solicitado === true;}
export function esCarrilEditorR12(turno:any,perfil:unknown,pedido:unknown):boolean {
 return turno?.toolsNativas !== true && turno?.localVerificado === true && perfil === 'chat' && typeof pedido === 'string' && esCreacionArchivoR11(pedido);
}
/** Contratos existentes: selección por tarea, no permiso automático ni catálogo externo oculto. */
export function seleccionarEditorR12(tools:any[]):any[] {
 const seleccion=tools.filter(t=>NOMBRES_EDITOR_R12.has(t?.function?.name));
 for(const n of REQUERIDAS)if(!seleccion.some(t=>t.function.name===n))throw Error('Contrato interno requerido ausente: '+n);
 return seleccion;
}
export const PROTOCOLO_EDITOR_R12 = '\nEDITOR INTERNO: puedes organizar la tarea con set_plan (opcional); abrir_proyecto abre o crea tu trabajo sin pedir PC ON, write_file con ruta relativa dentro de la raíz confirmada, read_file para verificar y update_task para actualizar su estado. No busques Desktop ni uses puente PC, shell, red o herramientas no incluidas. No declares creado un archivo sin escritura y lectura correctas.';
