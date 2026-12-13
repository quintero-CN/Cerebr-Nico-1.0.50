import { createHash } from 'node:crypto';
export class VerificacionPCerebro {
  private epoca=0; private obras=new Set<string>(); private inicio=Date.now(); private pasos=0; private resultados=new Map<string,{firma:string;veces:number}>(); private textos=new Map<string,number>();
  constructor(private maxPasos=96,private plazoMs=30*60*1000){}
  comprobar():void {if(this.pasos>=this.maxPasos)throw new Error('PCerebro: límite absoluto de pasos alcanzado; tarea incompleta.');if(Date.now()-this.inicio>this.plazoMs)throw new Error('PCerebro: plazo absoluto agotado; tarea incompleta.');}
  paso():void{this.comprobar();this.pasos++;}
  resultado(herramienta:string,args:any,salida:string):{epoca:number;repeticiones:number;progreso:boolean}{
    const ordenar=(x:any):any=>Array.isArray(x)?x.map(ordenar):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,ordenar(x[k])])):x;
    // R41: una revisión puede devolver el mismo veredicto después de NUEVA obra.
    // No se cuenta como estancamiento entre épocas de escritura confirmada.
    // Lecturas, comandos, planes, tokens y latidos NO reinician la protección.
    let progreso=false;
    let d:any=null; try{d=JSON.parse(salida);}catch{}
    if (/^(write_file|edit_file|append_file|create_file|crear_archivo|pc_write_file|fs_write|fs_write_b64)$/i.test(herramienta)
      && d?.ok===true && !d.error && !d.revertido && d.changed!==false && !d.unchanged && !d.sinCambios) {
      const ruta=String(args?.path ?? args?.ruta ?? d.path ?? '').replace(/\\/g,'/').replace(/^\.\//,'').trim();
      const contenido=JSON.stringify(ordenar({contenido:args?.content ?? args?.contenido ?? args?.data,find:args?.find,replace:args?.replace}));
      const firmaObra=createHash('sha256').update(contenido).digest('hex');
      const tieneMateria=typeof (args?.content ?? args?.contenido ?? args?.data)==='string' || (typeof args?.find==='string' && typeof args?.replace==='string');
      if(ruta && tieneMateria && !(typeof args?.find==='string' && args.find===args.replace) && !this.obras.has(ruta+'\u0000'+firmaObra)){
        this.obras.add(ruta+'\u0000'+firmaObra);this.epoca++;progreso=true;
        this.resultados.clear();this.textos.clear();
      }
    }
    const key=JSON.stringify([herramienta,ordenar(args)]);
    const firma=createHash('sha256').update(salida).digest('hex');const prev=this.resultados.get(key);
    const veces=prev?.firma===firma?prev.veces+1:1;this.resultados.set(key,{firma,veces});
    if(veces>=3)throw new Error(`PCerebro: ${herramienta} repitió tres veces el mismo resultado sin cambio; tarea detenida, no completada.`);
    return {epoca:this.epoca,repeticiones:veces,progreso};
  }
  texto(texto:string):void{const s=texto.trim().replace(/\s+/g,' ');if(s.length<60)return;const firma=createHash('sha256').update(s).digest('hex');const n=(this.textos.get(firma)||0)+1;this.textos.set(firma,n);if(n>=3)throw new Error('PCerebro: respuesta repetida tres veces; no se continúa empujando el mismo fallo.');}
}
export function esRechazoLongitudPCerebro(s:string):boolean{return /Prompt exceeds max length|context_length_exceeded|maximum context length|\b1261\b|PCEREBRO_PRESUPUESTO/i.test(s);}
/** Bytes UTF-8 son telemetría, NO tokens ni un límite declarado por el proveedor.
 * Un límite de transporte opcional se expresa explícitamente en bytes. Nunca
 * mezcla max_tokens con bytes; nunca recorta mensajes o herramientas.
 */
export function comprobarPresupuestoPCerebro(cuerpo:any,maxBytesTexto?:number):{bytesTexto:number;reservaTokens:number;imagenesNoMedidas:boolean}{
  let bytes=0;let imagen=false;
  const contar=(x:any):void=>{if(typeof x==='string')bytes+=Buffer.byteLength(x,'utf8');else if(Array.isArray(x))x.forEach(contar);else if(x&&typeof x==='object'){if(x.type==='image_url'){imagen=true;return;}Object.values(x).forEach(contar);}};
  contar(cuerpo.messages);contar(cuerpo.tools);
  const explicita=cuerpo.max_tokens ?? cuerpo.max_completion_tokens;
  const salida=explicita === undefined ? 0 : Number(explicita);
  if(explicita !== undefined && (!Number.isSafeInteger(salida)||salida<=0))throw new Error('PCEREBRO_PRESUPUESTO: reserva de salida inválida; envío no realizado.');
  if(maxBytesTexto!==undefined){
    if(!Number.isFinite(maxBytesTexto)||maxBytesTexto<=0)throw new Error('PCEREBRO_PRESUPUESTO: límite de bytes inválido.');
    if(bytes>maxBytesTexto)throw new Error(`PCEREBRO_PRESUPUESTO: texto (${bytes} bytes UTF-8) excede el límite de transporte explícito (${maxBytesTexto} bytes). Bloqueo local antes de HTTP, no rechazo del proveedor. No se recortó ni reenvió.`);
  }
  return {bytesTexto:bytes,reservaTokens:salida,imagenesNoMedidas:imagen};
}
