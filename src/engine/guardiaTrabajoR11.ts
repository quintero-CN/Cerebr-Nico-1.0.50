/** Creación explícita de archivo interno; no convierte lecturas, preguntas o PC explícito en creación. */
export function esCreacionArchivoR11(texto:string):boolean {
 const t=texto.trim();
 if(/\?|\b(no|nunca|sin|evita)\s+(?:\w+\s+){0,2}(?:crea|crear|escribe|escribir|genera|generar)\b/iu.test(t))return false;
 if(/\b(escritorio|desktop|downloads|descargas|documents|documentos)\b|[a-z]:[\\/]|\\\\/iu.test(t))return false;
 return /\b(crea|creá|crear|escribe|escribí|escribir|genera|generá|generar|haz|hacé)\b/iu.test(t) && /\b(html|css|javascript|typescript|archivo|página|pagina|web|script|documento)\b/iu.test(t);
}
const lecturas=new Set(['read_file','read_file_range','list_files','pc_read_file','pc_list_dir','fs_read','fs_list']);
const progreso=new Set(['read_file','read_file_range','pc_read_file','fs_read','write_file','edit_file','append_file','pc_write_file','fs_write','fs_write_b64']);
/** Fallos rotados HTML/TXT y read_file/pc_read_file comparten presupuesto por turno.
 * pc_info, set_plan y listados no resetean el contador. Una lectura de archivo
 * o escritura exitosa sí: no confundir corregir una ruta con un bucle. */
export class GuardLecturasFallidasR11 {
 private fallos=0;
 resultado(nombre:string,error:boolean,salida:string):string|null {
  if(!error){if(progreso.has(nombre))this.fallos=0;return null;}
  if(!lecturas.has(nombre))return null;
  if(/No hay raíz confirmada|No hay proyecto abierto/iu.test(salida))return 'Detenido: falta una raíz de trabajo confirmada. No se busca una carpeta alternativa por el puente PC.';
  this.fallos++;
  if(this.fallos>=2)return 'Detenido: dos lecturas de archivos o carpetas fallaron sin avance. No se repiten rutas inexistentes ni variantes HTML/TXT; el trabajo queda pendiente.';
  return null;
 }
}
