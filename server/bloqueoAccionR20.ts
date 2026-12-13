/** R21: un fallo de herramienta vuelve al modelo. Sólo la cancelación corta inmediatamente. */
export function bloqueoAccionR20(salida:string):string|null{
 let d:any;try{d=JSON.parse(salida);}catch{return null;}
 return d?.ok===false && typeof d.error==='string' && /^Turno cancelado:/iu.test(d.error.trim()) ? d.error : null;
}
export function errorBloqueoAccionR20(nombre:string,motivo:string):Error{return new Error('PCerebro: acción detenida en '+nombre+': '+motivo);}
