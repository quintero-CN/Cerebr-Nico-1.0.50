import {esCreacionArchivoR11} from './guardiaTrabajoR11';
/** Petición interrogativa explícita de entrega en editor. No cambia el clasificador
 * general de preguntas ni concede permisos externos, shell o publicación. */
export function esPedidoEntregaEditorR14(texto:string):boolean {
 if(esCreacionArchivoR11(texto))return true;
 const t=texto.trim();
 if(!/^(?:¿\s*)?(?:puedes|podés|podes|podrías|podrias|puede usted)\s+(?:por favor\s+)?(?:crear|escribir|generar|hacer)\b/iu.test(t))return false;
 if(!/\b(?:en|dentro de)\s+(?:el\s+)?editor(?:\s+interno)?\s*\??$/iu.test(t))return false;
 if(/\b(?:no|nunca|sin|evita|evitá|evitar|ejecutar|ejecuta|borrar|eliminar|publicar|guardar|disco|puente|terminal)\b|[;&|`\r\n]/iu.test(t))return false;
 return esCreacionArchivoR11(t.replace(/^¿\s*/u,'').replace(/\?$/u,''));
}
